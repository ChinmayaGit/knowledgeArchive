import type { Attachment, Category, EntityBase, Resource } from '@knowledge-archive/shared';
import { create } from 'zustand';
import { db, markRemote, setLocalChangeListener } from './db';
import { touch } from './entity';

/**
 * Sync with the knowledgeArchive server (apps/server).
 *
 * - Each device keeps working offline. Local edits are flagged `_dirty` by db hooks.
 * - A sync round pushes dirty rows, then pulls everything after the last cursor.
 * - Conflicts: last writer wins on (updated_at, revision), on the server and here.
 * - Deletes are soft (deleted_at), so they sync like any other edit.
 * - Categories with the same name under the same parent (e.g. both devices made
 *   "Cars") are merged into one, and items are moved across.
 */

export type Kind = keyof typeof db.synced;
const KINDS: Kind[] = ['categories', 'resources', 'connections', 'attachments'];
type Row = EntityBase & Record<string, unknown> & { _dirty?: number };
interface Change { kind: Kind; id: string; data: Row }

export interface SyncConfig { url: string; key: string; cursor: number; serverId: string | null }
const CONFIG_KEY = 'ka-sync';
const BATCH = 200;
/** Files bigger than this stay on the device that has them. */
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export function loadConfig(): SyncConfig | null {
  try { return JSON.parse(localStorage.getItem(CONFIG_KEY) ?? 'null'); } catch { return null; }
}
function saveConfig(c: SyncConfig | null) {
  if (c) localStorage.setItem(CONFIG_KEY, JSON.stringify(c)); else localStorage.removeItem(CONFIG_KEY);
}

// ── Status, for the header badge and Settings ───────────────────────────────

export type SyncStatus = 'off' | 'syncing' | 'synced' | 'offline' | 'error';
interface SyncState {
  status: SyncStatus;
  lastSyncedAt: string | null;
  error: string | null;
  pending: number;
  skippedFiles: number;
}
export const useSync = create<SyncState>(() => ({
  status: loadConfig() ? 'synced' : 'off', lastSyncedAt: null, error: null, pending: 0, skippedFiles: 0,
}));

export class SyncError extends Error {
  readonly kind: 'auth' | 'network' | 'server';
  constructor(kind: 'auth' | 'network' | 'server', message: string) {
    super(message);
    this.kind = kind;
  }
}

// ── Transport ───────────────────────────────────────────────────────────────

export const normalizeServerUrl = (url: string) => url.trim().replace(/\/+$/, '').replace(/\/api$/, '');

async function post(config: Pick<SyncConfig, 'url' | 'key'>, cursor: number, changes: Change[]) {
  let res: Response;
  try {
    res = await fetch(`${config.url}/api/sync`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${config.key}` },
      body: JSON.stringify({ cursor, changes }),
    });
  } catch {
    throw new SyncError('network', 'Could not reach the sync server.');
  }
  if (res.status === 401) throw new SyncError('auth', 'Wrong sync key.');
  if (!res.ok) {
    const msg = await res.json().then((b) => b.error).catch(() => res.statusText);
    throw new SyncError('server', `Server error: ${msg}`);
  }
  return res.json() as Promise<{ serverId: string; accepted: number; changes: Change[]; cursor: number; more: boolean }>;
}

/** Checks a server address and key without changing anything. */
export async function testConnection(url: string, key: string): Promise<string> {
  const res = await post({ url: normalizeServerUrl(url), key }, Number.MAX_SAFE_INTEGER, []);
  return res.serverId;
}

// ── Encoding (files travel as base64) ──────────────────────────────────────

async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function fromBase64(b64: string, type: string): Blob {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}

async function encode(kind: Kind, row: Row): Promise<Row> {
  const { _dirty: _, ...data } = row;
  if (kind !== 'attachments') return data as Row;
  const { blob, ...rest } = data as unknown as Attachment & Row;
  return { ...rest, blob_b64: blob instanceof Blob ? await toBase64(blob) : null } as unknown as Row;
}
function decode(kind: Kind, data: Row): Row {
  if (kind !== 'attachments') return data;
  const { blob_b64, ...rest } = data as Row & { blob_b64?: string | null; mime?: string };
  return { ...rest, blob: blob_b64 ? fromBase64(blob_b64, rest.mime ?? '') : new Blob() } as Row;
}

// ── Conflict rule ───────────────────────────────────────────────────────────

/** True if a is a later edit than b. */
export function isNewer(a: Pick<EntityBase, 'updated_at' | 'revision'>, b: Pick<EntityBase, 'updated_at' | 'revision'>): boolean {
  const ta = Date.parse(a.updated_at), tb = Date.parse(b.updated_at);
  return ta !== tb ? ta > tb : a.revision > b.revision;
}

// ── One sync round trip, repeated until both sides are up to date ───────────

async function collectDirty(limit: number): Promise<{ changes: Change[]; skipped: Change[] }> {
  const changes: Change[] = [];
  const skipped: Change[] = [];
  for (const kind of KINDS) {
    if (changes.length >= limit) break;
    const rows = (await db.synced[kind].where('_dirty').equals(1).limit(limit - changes.length).toArray()) as unknown as Row[];
    for (const row of rows) {
      if (kind === 'attachments' && (row as unknown as Attachment).size > MAX_FILE_BYTES) {
        skipped.push({ kind, id: row.id, data: row });
        continue;
      }
      changes.push({ kind, id: row.id, data: await encode(kind, row) });
    }
  }
  return { changes, skipped };
}

/** Clears `_dirty` on rows that were pushed and have not changed since. */
async function markClean(pushed: Change[]) {
  if (!pushed.length) return;
  await db.transaction('rw', Object.values(db.synced), async (tx) => {
    markRemote(tx);
    for (const { kind, id, data } of pushed) {
      const table = db.synced[kind];
      const now = (await table.get(id)) as unknown as Row | undefined;
      if (now && now.revision === data.revision && now.updated_at === data.updated_at) {
        await table.update(id, { _dirty: undefined } as never);
      }
    }
  });
}

/** Writes server rows locally, unless this device holds a later edit. */
async function applyRemote(changes: Change[]) {
  if (!changes.length) return;
  await db.transaction('rw', Object.values(db.synced), async (tx) => {
    markRemote(tx);
    for (const kind of KINDS) {
      const table = db.synced[kind];
      for (const c of changes) {
        if (c.kind !== kind) continue;
        const local = (await table.get(c.id)) as unknown as Row | undefined;
        if (local && isNewer(local, c.data)) {
          // Ours is later: keep it and make sure it gets pushed.
          if (!local._dirty) await table.update(c.id, { _dirty: 1 } as never);
          continue;
        }
        await table.put(decode(kind, c.data) as never);
      }
    }
  });
}

/**
 * Merges categories that have the same name under the same parent (e.g. created
 * on two devices before they synced). The one with the smaller id wins on every
 * device, so all devices make the same choice. Items and subcategories move to it.
 * Exported for tests.
 */
export async function mergeDuplicateCategories(): Promise<number> {
  let merged = 0;
  await db.transaction('rw', db.categories, db.resources, async () => {
    for (let round = 0; round < 10; round++) {
      const all = await db.categories.toArray();
      const live = all.filter((c) => !c.deleted_at);
      const groups = new Map<string, Category[]>();
      for (const c of live) {
        const key = `${c.parent_id ?? ''}\u0000${c.name.trim().toLowerCase()}`;
        groups.set(key, [...(groups.get(key) ?? []), c]);
      }
      const into = new Map<string, string>();
      for (const g of groups.values()) {
        if (g.length < 2) continue;
        const [winner, ...losers] = [...g].sort((a, b) => (a.id < b.id ? -1 : 1));
        for (const l of losers) into.set(l.id, winner.id);
      }
      // Also follow merges made on other devices (deleted rows that point elsewhere).
      for (const c of all) if (c.deleted_at && c.merged_into && !into.has(c.id)) into.set(c.id, c.merged_into);
      const target = (id: string) => { let t = id, n = 0; while (into.has(t) && n++ < 20) t = into.get(t)!; return t; };

      const now = new Date().toISOString();
      const catUpdates = live.flatMap((c) => {
        if (into.has(c.id)) return [touch<Category>(c, { deleted_at: now, merged_into: target(c.id) })];
        if (c.parent_id && into.has(c.parent_id)) return [touch<Category>(c, { parent_id: target(c.parent_id) })];
        return [];
      });
      const resources = (await db.resources.toArray()).filter((r) => !r.deleted_at && r.category_ids.some((id) => into.has(id)));
      const resUpdates = resources.map((r) => touch<Resource>(r, { category_ids: [...new Set(r.category_ids.map(target))] }));
      if (!catUpdates.length && !resUpdates.length) break;
      merged += catUpdates.filter((c) => c.deleted_at).length;
      await db.categories.bulkPut(catUpdates);
      await db.resources.bulkPut(resUpdates);
    }
  });
  return merged;
}

/** Flags every row for pushing: first connection, or a server that was reset. */
async function markAllDirty() {
  await db.transaction('rw', Object.values(db.synced), async () => {
    for (const table of Object.values(db.synced)) await (table as unknown as typeof db.resources).toCollection().modify({ _dirty: 1 } as never);
  });
}

async function countDirty(): Promise<number> {
  let n = 0;
  for (const t of Object.values(db.synced)) n += await t.where('_dirty').equals(1).count();
  return n;
}

/** Runs sync rounds until nothing is left to push or pull. */
export async function syncNow(): Promise<void> {
  let config = loadConfig();
  if (!config) return;
  let skippedFiles = 0;
  for (let round = 0; round < 100; round++) {
    const { changes, skipped } = await collectDirty(BATCH);
    skippedFiles = skipped.length;
    const res = await post(config, config.cursor, changes);
    if (config.serverId && res.serverId !== config.serverId) {
      // A different (or wiped) server: start over and give it everything we have.
      config = { ...config, cursor: 0, serverId: res.serverId };
      saveConfig(config);
      await markAllDirty();
      continue;
    }
    await markClean(changes);
    await applyRemote(res.changes);
    if (res.changes.some((c) => c.kind === 'categories' || c.kind === 'resources')) await mergeDuplicateCategories();
    config = { ...config, cursor: res.cursor, serverId: res.serverId };
    saveConfig(config);
    const left = await countDirty();
    if (!res.more && left <= skippedFiles) break;
  }
  useSync.setState({ pending: Math.max(0, (await countDirty()) - skippedFiles), skippedFiles });
}

// ── Scheduling ──────────────────────────────────────────────────────────────

let timer: ReturnType<typeof setTimeout> | undefined;
let started = false;
let running = false;
let again = false;

export function requestSync(delay = 1500) {
  if (!started || !loadConfig()) return;
  clearTimeout(timer);
  timer = setTimeout(run, delay);
}

async function run() {
  if (running) { again = true; return; }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    useSync.setState({ status: 'offline', error: null });
    return;
  }
  running = true;
  useSync.setState({ status: 'syncing' });
  try {
    await syncNow();
    if (loadConfig()) useSync.setState({ status: 'synced', lastSyncedAt: new Date().toISOString(), error: null });
  } catch (e) {
    const err = e instanceof SyncError ? e : new SyncError('server', (e as Error).message);
    useSync.setState({ status: err.kind === 'network' ? 'offline' : 'error', error: err.message, pending: await countDirty().catch(() => 0) });
  } finally {
    running = false;
    if (again) { again = false; requestSync(300); }
  }
}

// ── Live updates from the server ────────────────────────────────────────────

let live: AbortController | null = null;

/**
 * Keeps a stream open to the server; it says "something changed" the moment another
 * device pushes, and we sync right away. Reconnects with a growing delay if it drops.
 */
function listen() {
  live?.abort();
  const config = loadConfig();
  if (!config) return;
  const ctrl = new AbortController();
  live = ctrl;
  let delay = 2000;
  (async () => {
    while (!ctrl.signal.aborted) {
      try {
        const res = await fetch(`${config.url}/api/events`, { headers: { authorization: `Bearer ${config.key}` }, signal: ctrl.signal });
        if (!res.ok || !res.body) throw new Error(String(res.status));
        delay = 2000;
        const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
        let buf = '';
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += value;
          const events = buf.split('\n\n');
          buf = events.pop() ?? '';
          if (events.some((e) => e.startsWith('event: change'))) requestSync(150);
        }
      } catch {
        if (ctrl.signal.aborted) return;
      }
      await new Promise((r) => setTimeout(r, delay));
      delay = Math.min(delay * 2, 60_000);
    }
  })();
}

/** Starts background sync: on load, after local edits, on live server events, every 30 s, and when back online. */
export function startSync() {
  if (started) return;
  started = true;
  setLocalChangeListener(() => requestSync());
  listen();
  setInterval(() => requestSync(0), 30_000);
  window.addEventListener('online', () => { requestSync(0); listen(); });
  window.addEventListener('focus', () => requestSync(0));
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && requestSync(0));
  requestSync(0);
}

/** Connects this device. Everything already on it is sent to the server. */
export async function connect(url: string, key: string): Promise<void> {
  const clean = normalizeServerUrl(url);
  await testConnection(clean, key.trim());
  saveConfig({ url: clean, key: key.trim(), cursor: 0, serverId: null });
  await markAllDirty();
  useSync.setState({ status: 'syncing', error: null });
  requestSync(0);
  if (started) listen();
}

/** Stops syncing on this device. Its data stays here. */
export function disconnect() {
  saveConfig(null);
  clearTimeout(timer);
  live?.abort();
  live = null;
  useSync.setState({ status: 'off', error: null, pending: 0, lastSyncedAt: null, skippedFiles: 0 });
}
