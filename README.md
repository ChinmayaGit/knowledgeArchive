# knowledgeArchive

Personal knowledge platform: capture anything, organize it with your approval, and explore it as a connected map.

## Screenshots

### Home & Knowledge Map
![Home dashboard](docs/images/home-dashboard.png)

### Full-Screen Knowledge Map
![Full-screen knowledge map](docs/images/knowledge-map-full.png)

![Zoomed-in knowledge map branches](docs/images/knowledge-map-zoomed.png)

### Capture & Inbox
![Quick add to Inbox drawer](docs/images/quick-capture-drawer.png)

![Inbox view](docs/images/inbox.png)

### Explore by Tag & Categories
![Explore knowledge by tag](docs/images/explore-by-tag.png)

![Categories management](docs/images/categories.png)

### Settings & Sync
![Settings and device sync](docs/images/settings.png)

## Run
```bash
npm install
npm run dev        # web app at http://localhost:5173
npm test           # unit + server tests (server tests need a local Postgres)
npm run build      # typecheck + production build
```
Data lives in your browser's IndexedDB and works offline. The app starts empty: no sample items and no default categories. Settings can add a default category set, load or remove a sample library, or erase everything.

## Sync between devices
Your devices sync through a small server you run yourself (`apps/server`, Fastify + Postgres).

```bash
npm run server     # builds the web app, then starts the sync server on port 8787
```
On start it prints:
- the address for this computer and for other devices on the same Wi-Fi (e.g. `http://192.168.1.20:8787`), which serves the app too, so a phone can just open it;
- the **sync key** (saved in `apps/server/data/.sync-key`; keep it private).

On each device: **Settings → Sync between devices**, enter the server address and the sync key, then **Connect**. From then on, changes sync automatically whenever the device can reach the server, usually within a couple of seconds; offline edits are kept and sent later. The badge at the top shows the state.

Configuration (environment variables): `DATABASE_URL` (default `postgres://localhost/knowledge_archive`; the database is created if missing), `SYNC_KEY`, `PORT` (8787), `HOST` (0.0.0.0).

### Syncing over the internet (not only home Wi-Fi)
Run the same server somewhere public with HTTPS. Any Node host works. For example, on Render, Railway or Fly.io:
1. Create a free Postgres (e.g. Neon or the host's own) and copy its connection URL.
2. Deploy this repo with build command `npm install && npm run build` and start command `npm -w @knowledge-archive/server run start`.
3. Set `DATABASE_URL` and a long random `SYNC_KEY` in the host's environment settings.
4. Open the host's `https://…` address on each device and connect with that address and key.

Use HTTPS for anything outside your home network. The sync key is the only thing protecting your data.

See [docs/PRD.md](docs/PRD.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/DATABASE.md](docs/DATABASE.md) and [docs/ROADMAP.md](docs/ROADMAP.md).
