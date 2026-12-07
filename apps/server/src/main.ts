import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildApp } from './app.ts';
import { Store } from './store.ts';

const here = dirname(fileURLToPath(import.meta.url));
const dataDir = resolve(here, '../data');

const PORT = Number(process.env.PORT ?? 8787);
const HOST = process.env.HOST ?? '0.0.0.0';
const DATABASE_URL = process.env.DATABASE_URL ?? 'postgres://localhost/knowledge_archive';
const WEB_DIR = process.env.WEB_DIR ?? resolve(here, '../../web/dist');

/** SYNC_KEY from the environment, or one generated on first run and kept in data/.sync-key. */
function loadSyncKey(): string {
  if (process.env.SYNC_KEY) return process.env.SYNC_KEY;
  const file = join(dataDir, '.sync-key');
  if (existsSync(file)) return readFileSync(file, 'utf8').trim();
  mkdirSync(dataDir, { recursive: true });
  const key = randomBytes(18).toString('base64url');
  writeFileSync(file, key + '\n', { mode: 0o600 });
  return key;
}

const syncKey = loadSyncKey();
const store = await Store.open(DATABASE_URL);
const app = buildApp({ store, syncKey, webDir: WEB_DIR });
await app.listen({ port: PORT, host: HOST });

const lan = Object.values(networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i!.address);
console.log(`
knowledgeArchive sync server
  Records:     ${await store.count()}
  This Mac:    http://localhost:${PORT}
${lan.map((ip) => `  Same Wi-Fi:  http://${ip}:${PORT}`).join('\n')}
  Sync key:    ${syncKey}${process.env.SYNC_KEY ? '  (from SYNC_KEY)' : '  (saved in apps/server/data/.sync-key)'}
  Web app:     ${existsSync(WEB_DIR) ? 'served from ' + WEB_DIR : 'not built (run npm run build to serve it here)'}
`);

for (const sig of ['SIGINT', 'SIGTERM'] as const) {
  process.on(sig, async () => {
    await app.close();
    await store.close();
    process.exit(0);
  });
}
