import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { buildApp } from './app.ts';
import { Store } from './store.ts';

const URL_ = process.env.TEST_DATABASE_URL ?? 'postgres://localhost/knowledge_archive_test';
const KEY = 'test-key';
let store: Store;
let app: ReturnType<typeof buildApp>;

const rec = (id: string, updated_at: string, revision: number, extra: Record<string, unknown> = {}) => ({
  kind: 'resources', id, data: { id, updated_at, revision, deleted_at: null, title: id, ...extra },
});
const sync = async (cursor: number, changes: unknown[] = [], key = KEY) => {
  const res = await app.inject({ method: 'POST', url: '/api/sync', headers: { authorization: `Bearer ${key}` }, payload: { cursor, changes } });
  return { status: res.statusCode, body: res.json() };
};

before(async () => {
  store = await Store.open(URL_);
  app = buildApp({ store, syncKey: KEY });
});
beforeEach(async () => {
  const c = new pg.Client({ connectionString: URL_ });
  await c.connect();
  await c.query('TRUNCATE records');
  await c.end();
});
after(async () => { await app.close(); await store.close(); });

describe('sync API', () => {
  it('rejects a wrong key', async () => {
    assert.equal((await sync(0, [], 'nope')).status, 401);
  });

  it('a change pushed by one device is pulled by another', async () => {
    const a = await sync(0, [rec('r1', '2026-01-01T00:00:00Z', 1)]);
    assert.equal(a.body.accepted, 1);
    const b = await sync(0);
    assert.deepEqual(b.body.changes.map((c: { id: string }) => c.id), ['r1']);
    // Nothing new after the cursor.
    assert.equal((await sync(b.body.cursor)).body.changes.length, 0);
  });

  it('last writer wins; an older edit is ignored', async () => {
    await sync(0, [rec('r1', '2026-01-02T00:00:00Z', 3, { title: 'newer' })]);
    const res = await sync(0, [rec('r1', '2026-01-01T00:00:00Z', 2, { title: 'older' })]);
    assert.equal(res.body.accepted, 0);
    assert.equal(res.body.changes[0].data.title, 'newer');
  });

  it('a newer edit moves the record to the end of the log', async () => {
    const first = await sync(0, [rec('r1', '2026-01-01T00:00:00Z', 1), rec('r2', '2026-01-01T00:00:00Z', 1)]);
    await sync(first.body.cursor, [rec('r1', '2026-01-03T00:00:00Z', 2, { deleted_at: '2026-01-03T00:00:00Z' })]);
    const later = await sync(first.body.cursor);
    assert.deepEqual(later.body.changes.map((c: { id: string }) => c.id), ['r1']);
    assert.equal(later.body.changes[0].data.deleted_at, '2026-01-03T00:00:00Z');
  });

  it('pages large pulls', async () => {
    const many = Array.from({ length: 700 }, (_, i) => rec(`r${i}`, '2026-01-01T00:00:00Z', 1));
    await sync(0, many);
    const p1 = await sync(0);
    assert.equal(p1.body.changes.length, 500);
    assert.equal(p1.body.more, true);
    const p2 = await sync(p1.body.cursor);
    assert.equal(p2.body.changes.length, 200);
    assert.equal(p2.body.more, false);
  });

  it('validates changes', async () => {
    assert.equal((await sync(0, [{ kind: 'secrets', id: 'x', data: {} }])).status, 400);
    assert.equal((await sync(0, [{ kind: 'resources', id: 'x', data: { id: 'y', updated_at: '2026-01-01', revision: 1 } }])).status, 400);
  });
});

describe('live events', () => {
  it('tells listening devices when another device pushes', async () => {
    const address = await app.listen({ port: 0, host: '127.0.0.1' });
    const ctrl = new AbortController();
    const res = await fetch(`${address}/api/events`, { headers: { authorization: `Bearer ${KEY}` }, signal: ctrl.signal });
    assert.equal(res.status, 200);
    const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
    let text = '';
    const got = (async () => { while (!text.includes('event: change')) text += (await reader.read()).value ?? ''; })();
    await sync(0, [rec('live1', '2026-01-01T00:00:00Z', 1)]);
    await Promise.race([got, new Promise((_, rej) => setTimeout(() => rej(new Error('no event')), 2000))]);
    ctrl.abort();
  });

  it('refuses the stream without the key', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/events' });
    assert.equal(res.statusCode, 401);
  });
});
