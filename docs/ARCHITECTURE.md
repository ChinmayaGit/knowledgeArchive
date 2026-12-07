# Architecture

## Monorepo
```
knowledge-archive/
  apps/web/            React + TS + Vite + Tailwind v4 (implemented, Phase 1)
  apps/server/         Fastify + PostgreSQL sync server; also serves the built web app (implemented, Phase 5)
  apps/extension/      Browser capture extension (later)
  packages/shared/     Domain types, capture parsing, keyword search (implemented)
  packages/database/   Migrations + query layer (Phase 1b)
  packages/ai-engine/  Provider abstraction, schemas, validators (Phase 3)
  packages/graph-engine/ Graph building, layout, lazy expansion (Phase 4)
  infrastructure/      docker-compose, migrations
  docs/
```
`packages/shared` is pure TypeScript with no DOM access, so the browser and the API run the same capture-detection and search logic.

## Frontend
- **State:** Dexie (IndexedDB) is the source of truth on the device. Components read through `useLiveQuery` (`src/lib/useKnowledge.ts`), so every write updates the UI reactively. Zustand (`src/lib/store.ts`) holds UI state only (view, theme, open sheet, selected resource). TanStack Query arrives with the API in Phase 1b for server calls.
- **Writes** go through `src/lib/repository.ts`. Each edit bumps `revision` and `updated_at`; deletes are soft (`deleted_at`) so they can sync.
- **Feature modules:** `src/features/<feature>/`.

### Component hierarchy
```
App
├─ Sidebar (desktop nav, theme toggle, settings)        features/shell
├─ Header: GlobalSearch (⌘K), sync status, assistant toggle (tablet/mobile)
├─ main → Page
│   ├─ Dashboard                                         features/dashboard
│   │   ├─ StatCards
│   │   ├─ RecentList ─ ResourceRow
│   │   ├─ GraphPreview (XYFlow, read-only radial)
│   │   ├─ CategoryOverview
│   │   ├─ PendingReview
│   │   └─ Revisit ─ ResourceRow
│   ├─ InboxPage ─ ReviewCard ─ CategoryPicker           features/inbox
│   ├─ SettingsPage                                      features/settings
│   └─ PlannedPage (labelled placeholders for later phases)
├─ Right rail (xl+): AssistantPanel, CapturePanel
├─ CaptureFab + BottomNav (below md / below xl)
├─ Sheet (bottom sheet on mobile, drawer on desktop): capture, assistant
└─ ResourceDrawer (resource detail)                      features/resource
```

## Backend (planned, Phase 1b)
Fastify with Zod-validated routes, JWT session auth (httpOnly cookie), and Postgres via a thin query layer. Every query is scoped by `user_id`/`workspace_id` (row-level ownership in the service layer, plus Postgres RLS as defence in depth). Redis + BullMQ queue the jobs for metadata extraction and AI analysis.

### API contracts (v1, all JSON, all `/api/v1`)
| Area | Endpoint | Notes |
|---|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /me` | |
| Resources | `GET /resources?status&type&category&tag&cursor`, `POST /resources`, `GET/PATCH/DELETE /resources/:id` | PATCH requires `revision`; stale revision → `409` with server copy |
| Categories | `GET /categories` (flat), `GET /categories/tree`, `POST`, `PATCH /:id`, `DELETE /:id?reassign_to=` | |
| Connections | `GET /connections?resource_id`, `POST`, `PATCH /:id`, `DELETE /:id` | |
| AI | `POST /resources/:id/analyze` → `202 {job_id}`; `GET /proposals?status=pending`; `PATCH /proposals/:id`; `POST /proposals/:id/approve {fields, connection_ids}`; `POST /proposals/:id/reject` | Approve is the only path that mutates categories and connections |
| Graph | `GET /graph?root=&depth=1`, `GET /graph/categories/:id/expand` | Lazy expansion, capped node counts |
| Search | `GET /search?q&type&category&tag&collection&from&to` | Keyword now; `mode=semantic` later |
| Sync | `POST /sync/push {client_id, changes[]}`, `GET /sync/pull?since=cursor`, `POST /sync/conflicts/:id/resolve` | Each change carries `op_id` (idempotency key) |

Error shape: `{ error: { code, message, details? } }`.

## AI pipeline (Phase 3)
`capture → pending resource → metadata extraction (server fetch with timeout, robots/size limits) → (consent?) → classify + summarize → JSON validated by Zod → ai_proposals row → Inbox`. The AI services only return proposals; they never write to resources, categories or connections. Provider interface: `analyze(input, schema) → Result<Proposal>`, with Gemini and OpenAI adapters chosen by env config. Transcripts are used only where they are legitimately available; nothing is fabricated.

## Sync (Phase 5, implemented)
Single user, many devices. Code: `apps/server/src/{store,app,main}.ts`, client `apps/web/src/lib/sync.ts`.

- **Change tracking.** Dexie v3 indexes `_dirty` on every synced table. Hooks in `db.ts` set `_dirty: 1` on every local create/update. Writes that apply server data run in a transaction marked with `markRemote(tx)`, so they are not pushed back.
- **Protocol.** `POST /api/sync {cursor, changes[]}` (Bearer sync key). The server upserts each change if `(updated_at, revision)` is newer than what it holds, gives it a new `seq`, then returns rows with `seq > cursor` (pages of 500) and the new cursor. Requests run one at a time, so seq numbers become visible in order and a pull never skips a change.
- **Conflicts.** Last writer wins on `(updated_at, revision)`, the same rule on server and client. A device that holds a later local edit keeps it and pushes it.
- **Deletes.** Soft (`deleted_at`), so they sync like edits. "Erase everything" and "Load samples" soft-delete too.
- **Duplicate categories.** Two devices that each create "Cars" end up with one: after each pull, categories with the same name under the same parent are merged into the one with the smaller id (the same choice on every device). The other is marked `merged_into`, and items and subcategories move across. Default categories use fixed ids (`default:lifestyle/cars`), so they never duplicate.
- **When it runs.** On load, 1.5 s after a local edit, when the server announces a change on `GET /api/events` (a Server-Sent Events stream, so another device's edit arrives in about 2 s), every 30 s, on focus and when the browser comes back online.
- **Files.** Attachments travel as base64. Files over 10 MB stay on the device that has them.
- **Server identity.** Each server has a `server_id`. If a device sees a different one (a new or wiped server), it resets its cursor and pushes everything again.
- **Auth.** One shared sync key: `SYNC_KEY`, or generated on first run into `apps/server/data/.sync-key`. Compared with `timingSafeEqual`.

Not yet: per-user accounts, end-to-end encryption, a conflict-review UI (last writer wins silently).
