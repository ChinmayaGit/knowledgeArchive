import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import { createHash, timingSafeEqual } from 'node:crypto';
import { existsSync } from 'node:fs';
import { KINDS, type Kind, type Store, type SyncRecord } from './store.ts';

export interface AppOptions {
  store: Store;
  /** Shared secret every device must send. */
  syncKey: string;
  /** Built web app to serve (apps/web/dist), so phones on the same Wi-Fi can open it. */
  webDir?: string;
  logger?: boolean;
}

const PAGE = 500;
const MAX_CHANGES = 1000;

export function buildApp({ store, syncKey, webDir, logger = false }: AppOptions): FastifyInstance {
  // forceCloseConnections: open live-update streams must not keep shutdown waiting.
  const app = Fastify({ logger, bodyLimit: 50 * 1024 * 1024, forceCloseConnections: true });
  app.register(cors, { origin: true, methods: ['GET', 'POST'], allowedHeaders: ['authorization', 'content-type'] });

  const keyDigest = createHash('sha256').update(syncKey).digest();
  const authorized = (header: string | undefined) => {
    const given = header?.startsWith('Bearer ') ? header.slice(7) : '';
    return timingSafeEqual(createHash('sha256').update(given).digest(), keyDigest);
  };

  // One sync at a time: seq numbers then always become visible in order,
  // so a device can never skip a change by pulling past it.
  let queue: Promise<unknown> = Promise.resolve();
  const serial = <T>(fn: () => Promise<T>): Promise<T> => {
    const run = queue.then(fn, fn);
    queue = run.catch(() => {});
    return run;
  };

  app.get('/api/health', async () => ({ ok: true, serverId: store.serverId }));

  // Live updates: devices keep this stream open and sync as soon as another device
  // pushes something. Plain polling still works if a proxy cuts the stream.
  const listeners = new Set<(cursor: number) => void>();
  app.get('/api/events', (req, reply) => {
    if (!authorized(req.headers.authorization)) return reply.code(401).send({ error: 'Wrong sync key.' });
    reply.hijack();
    const origin = req.headers.origin;
    reply.raw.writeHead(200, {
      'content-type': 'text/event-stream',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
      ...(origin ? { 'access-control-allow-origin': origin, vary: 'Origin' } : {}),
    });
    reply.raw.write(': connected\n\n');
    const send = (cursor: number) => reply.raw.write(`event: change\ndata: ${cursor}\n\n`);
    const ping = setInterval(() => reply.raw.write(': ping\n\n'), 25_000);
    listeners.add(send);
    req.raw.on('close', () => { clearInterval(ping); listeners.delete(send); });
  });

  app.post('/api/sync', async (req, reply) => {
    if (!authorized(req.headers.authorization)) return reply.code(401).send({ error: 'Wrong sync key.' });
    const body = req.body as { cursor?: unknown; changes?: unknown };
    const cursor = Number(body?.cursor ?? 0);
    if (!Number.isSafeInteger(cursor) || cursor < 0) return reply.code(400).send({ error: 'Bad cursor.' });
    const changes = Array.isArray(body?.changes) ? body.changes : [];
    if (changes.length > MAX_CHANGES) return reply.code(413).send({ error: `At most ${MAX_CHANGES} changes per request.` });
    const valid: SyncRecord[] = [];
    for (const c of changes) {
      const problem = invalid(c);
      if (problem) return reply.code(400).send({ error: problem });
      valid.push(c as SyncRecord);
    }
    return serial(async () => {
      const accepted = await store.push(valid);
      const page = await store.pull(cursor, PAGE);
      if (accepted) for (const notify of listeners) notify(page.cursor);
      return { serverId: store.serverId, accepted, ...page };
    });
  });

  if (webDir && existsSync(webDir)) {
    app.register(fastifyStatic, { root: webDir, wildcard: false });
    // Single-page app: any other GET returns index.html.
    app.setNotFoundHandler((req, reply) =>
      req.method === 'GET' && !req.url.startsWith('/api/') ? reply.sendFile('index.html') : reply.code(404).send({ error: 'Not found' }),
    );
  }
  return app;
}

function invalid(c: unknown): string | null {
  if (!c || typeof c !== 'object') return 'Each change must be an object.';
  const { kind, id, data } = c as { kind?: unknown; id?: unknown; data?: Record<string, unknown> };
  if (!KINDS.includes(kind as Kind)) return `Unknown kind: ${String(kind)}`;
  if (typeof id !== 'string' || !id || id.length > 200) return 'Missing id.';
  if (!data || typeof data !== 'object' || data.id !== id) return `Change ${id}: data.id must match id.`;
  if (typeof data.updated_at !== 'string' || Number.isNaN(Date.parse(data.updated_at))) return `Change ${id}: bad updated_at.`;
  if (!Number.isInteger(data.revision)) return `Change ${id}: bad revision.`;
  return null;
}
