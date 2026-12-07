import 'fake-indexeddb/auto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import pg from 'pg';
import type { Category, Resource } from '@knowledge-archive/shared';
import { buildApp } from '../../../server/src/app.ts';
import { Store } from '../../../server/src/store.ts';
import { db, markRemote } from './db';
import { createCategory, createEntry, deleteResource, updateResource, type NewEntry } from './repository';
import { addDefaultCategories } from './seed';
import { connect, mergeDuplicateCategories, syncNow } from './sync';

/**
 * Two "devices" share one in-process server (real Postgres). Each device is a
 * snapshot of IndexedDB + localStorage that we swap in and out.
 */
const DB_URL = process.env.TEST_DATABASE_URL ?? 'postgres://localhost/knowledge_archive_client_test';
const KEY = 'k';
let store: Store;
let app: ReturnType<typeof buildApp>;
let available = true;

const memory = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
  clear: () => memory.clear(),
  key: () => null,
  get length() { return memory.size; },
} as Storage;

type Device = { tables: Record<string, unknown[]>; storage: Map<string, string> };
const tables = () => Object.values(db.synced);
async function save(): Promise<Device> {
  const out: Record<string, unknown[]> = {};
  for (const t of tables()) out[t.name] = await t.toArray();
  return { tables: out, storage: new Map(memory) };
}
async function load(d: Device | null) {
  await db.transaction('rw', tables(), async (tx) => {
    markRemote(tx);
    for (const t of tables()) {
      await t.clear();
      if (d) await (t as typeof db.resources).bulkPut(d.tables[t.name] as Resource[]);
    }
  });
  memory.clear();
  if (d) for (const [k, v] of d.storage) memory.set(k, v);
}
const fresh = async () => { await load(null); await addDefaultCategories(); };
const live = async <T extends { deleted_at: string | null }>(t: { toArray(): Promise<T[]> }) => (await t.toArray()).filter((r) => !r.deleted_at);
const entry = (e: Partial<NewEntry>): NewEntry => ({ url: '', title: '', description: '', type: '', source: null, tools: [], tags: [], fields: [], category_ids: [], ...e });
const cat = async (name: string, parent: string | null = null) => (await live<Category>(db.categories)).find((c) => c.name === name && c.parent_id === parent)!;
const titles = async () => (await live<Resource>(db.resources)).map((r) => r.title).sort();

beforeAll(async () => {
  try { store = await Store.open(DB_URL); } catch { available = false; return; }
  app = buildApp({ store, syncKey: KEY });
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    const r = await app.inject({ method: init.method as 'POST', url: new URL(url).pathname, headers: init.headers as Record<string, string>, payload: init.body as string });
    return new Response(r.body, { status: r.statusCode, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
});
afterAll(async () => { await app?.close(); await store?.close(); });
beforeEach(async () => {
  if (!available) return;
  const c = new pg.Client({ connectionString: DB_URL });
  await c.connect(); await c.query('TRUNCATE records'); await c.end();
});

describe('sync between two devices', () => {
  it('an item saved on one device appears on the other, and a delete follows', async (t) => {
    if (!available) return t.skip();
    await fresh();
    const res = await createEntry(entry({ title: 'Hybrid SUV list', category_ids: [(await cat('Cars', 'default:lifestyle')).id] }));
    expect(res.ok).toBe(true);
    await connect('http://sync.test/', KEY);
    await syncNow();
    const A = await save();

    await fresh();
    await connect('http://sync.test', KEY);
    await syncNow();
    expect(await titles()).toEqual(['Hybrid SUV list']);
    // Defaults share ids, so there is still one "Lifestyle".
    expect((await live<Category>(db.categories)).filter((c) => c.name === 'Lifestyle')).toHaveLength(1);
    // Pulled rows are not pushed back.
    expect(await db.resources.where('_dirty').equals(1).count()).toBe(0);

    const item = (await live<Resource>(db.resources))[0];
    await deleteResource(item.id);
    await syncNow();

    await load(A);
    await syncNow();
    expect(await titles()).toEqual([]);
  });

  it('when both devices edit the same item, the later edit wins on both', async (t) => {
    if (!available) return t.skip();
    await fresh();
    await createEntry(entry({ title: 'Note', category_ids: [(await cat('Ideas', 'default:personal')).id] }));
    await connect('http://sync.test', KEY);
    await syncNow();
    const id = (await live<Resource>(db.resources))[0].id;
    let A = await save();

    await fresh();
    await connect('http://sync.test', KEY);
    await syncNow();
    const B0 = await save();

    // Offline edits: A first, B a moment later.
    await load(A);
    await updateResource(id, { notes: 'from A' });
    A = await save();
    await new Promise((r) => setTimeout(r, 5));
    await load(B0);
    await updateResource(id, { notes: 'from B' });
    const B = await save();

    // A syncs first, then B: B's later edit wins.
    await load(A); await syncNow(); A = await save();
    await load(B); await syncNow();
    expect((await db.resources.get(id))!.notes).toBe('from B');
    await load(A); await syncNow();
    expect((await db.resources.get(id))!.notes).toBe('from B');
  });

  it('a category both devices created offline becomes one, holding both items', async (t) => {
    if (!available) return t.skip();
    await fresh();
    await connect('http://sync.test', KEY);
    await syncNow();
    const base = await save();

    const make = async (title: string) => {
      const c = await createCategory({ name: 'Woodworking', parentId: null, color: 'amber' });
      if (!c.ok) throw new Error(c.message);
      await createEntry(entry({ title, category_ids: [c.category.id] }));
    };
    await make('Dovetail jig'); let A = await save();
    await load(base); await make('Workbench plans'); const B = await save();

    // Both sync (A, then B, then A again to pick up B's merge).
    await load(A); await syncNow(); A = await save();
    await load(B); await syncNow(); const B2 = await save();
    await load(A); await syncNow(); A = await save();

    for (const device of [A, B2]) {
      await load(device);
      await syncNow();
      const wood = (await live<Category>(db.categories)).filter((c) => c.name === 'Woodworking');
      expect(wood).toHaveLength(1);
      const items = (await live<Resource>(db.resources)).filter((r) => r.category_ids.includes(wood[0].id)).map((r) => r.title).sort();
      expect(items).toEqual(['Dovetail jig', 'Workbench plans']);
    }
  });

  it('merging duplicates is a no-op when there are none', async () => {
    await fresh();
    expect(await mergeDuplicateCategories()).toBe(0);
  });
});
