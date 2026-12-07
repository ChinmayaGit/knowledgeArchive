# Roadmap & implementation checklist

Legend: [x] done and verified · [ ] not started · [~] partial

## Phase 1: Foundation
- [x] Monorepo with npm workspaces (`apps/web`, `packages/shared`)
- [x] Design system: CSS-variable tokens, dark and light themes, Card/Button/Badge/EmptyState/Skeleton/Sheet
- [x] App shell: desktop icon sidebar, header with ⌘K search, right rail (xl+), mobile bottom nav, floating capture button, bottom sheets
- [x] Dashboard: stats, recently added, knowledge-map preview (XYFlow), categories overview, pending review, revisit forgotten
- [x] Local database (Dexie); starts empty. Optional sample library, "remove samples" (keeps user data) and erase-all in Settings
- [x] Delete categories and subcategories from the map or the Categories page; items saved only there are deleted too (no Uncategorized branch)
- [x] Map shows a category only once something is saved in it; default categories are always listed on the Categories page and in pickers (restorable from Settings)
- [x] Click a box to zoom to it (Auto zoom switch on the map)
- [x] Capture: URL (YouTube/GitHub/article/image/file detection, duplicate detection), note/idea, file upload stored locally
- [x] Inbox: edit title, description, tags, categories → approve or discard
- [x] Resource detail drawer: categories edit, tags, connections, notes, open/copy URL, delete
- [x] "Ask your knowledge": local keyword search only, no fabricated answers
- [x] Dashboard rebuilt around a Whimsical-style mind map: branches on both sides, category bar (search, chips, + add), expand/collapse, zoom/pinch, fit, fullscreen
- [x] Inbox tabs: **New** (blank entry form) and **History** (all saved items, search, filters, inline review)
- [x] Custom categories: + dialog with nested subcategories; searchable category picker with inline create; Categories page (search, add sub, rename, delete, show in map)
- [x] Source, tools and custom fields on every item; open, user-extendable types; link detection for Instagram, X, LinkedIn, TikTok, Reddit, Spotify, YouTube, GitHub, Medium
- [x] One properties editor (category, type, source, tools, tags, custom fields) shared by New form, review card and detail view
- [x] Map lenses: group by category / type / source / tool / tag, plus "then by" for a second level; hover highlights every copy of an item; toggle shows item-to-item links with labels
- [x] Local DB v2 migration for existing data
- [x] Unit tests: link detection, search (incl. tools/fields), seed, mind-map lenses, repository, migration, sample-data removal (45 tests)
- [ ] Fastify API, Postgres migrations, Docker Compose
- [ ] Authentication (register/login/logout/profile)

## Phase 2: Resources & categories
- [ ] Server metadata extraction (title, description, favicon, preview) with graceful failure
- [~] Category management: create/rename/nest/delete done; drag reorder not yet
- [ ] Collections, Timeline pages; reminders
- [ ] Connect-to-resource action in the detail view

## Phase 3: AI organization
- [ ] Provider abstraction (Gemini, OpenAI) and Zod-validated proposal schema
- [ ] Consent screen explaining what leaves the device
- [ ] Proposal UI in the Inbox: per-field accept/edit, connection selection, reject, save without AI

## Phase 4: Knowledge graph
- [~] Explore page: mind-map (tree) view with lazy expansion, minimap and search highlight done; graph (cross-links) and list views not yet
- [ ] Connections page

## Phase 5: Sync
- [x] Sync server (Fastify + Postgres, `apps/server`): push/pull with a cursor, last-writer-wins, sync key, live change events (SSE), serves the web app for phones on the same Wi-Fi
- [x] Client: dirty tracking via Dexie hooks, background sync (on edit, live events, 30 s, focus, online), duplicate-category merge, header status badge, Settings → Connect / Sync now / Disconnect
- [x] Tests: server API (8), two-device sync against real Postgres (4), Playwright laptop + phone end-to-end
- [ ] Per-user accounts, conflict review UI, end-to-end encryption

## Phase 6: Search & polish
- [ ] Search page with filters; pgvector semantic search
- [ ] E2E tests (Playwright), deployment
