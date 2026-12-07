# Database

Two layers share one entity shape: **IndexedDB** (Dexie, on device) and **PostgreSQL** (cloud). Every synced entity has `id uuid`, `created_at`, `updated_at`, `deleted_at` (soft delete), and `revision int`.

## Local (Dexie, `apps/web/src/lib/db.ts`, version 1)
| Table | Indexes |
|---|---|
| resources | `id, status, type, source, created_at, updated_at, *category_ids, *tags, *tools, url` (v2) |
| categories | `id, parent_id, position` |
| connections | `id, source_id, target_id, type` |
| attachments | `id, resource_id` (file Blob stored locally) |

**v2 migration** (runs automatically in the browser): `webpage → website`, `youtube → video` (source YouTube), `github → repo` (source GitHub); adds `source = null`, `tools = []`, `fields = []`. Nothing is deleted.

Resource properties: `type` is an open string (built-ins: website, video, repo, article, post, note, idea, image, file, music; users may add their own). `source` is where it was found (Instagram, X, a friend…). `tools` is a string list (Blender, Figma…). `fields` is a list of user-defined `{ id, label, value }` pairs.

Planned: `sync_queue`, `ai_proposals`, `collections`, `reminders`.

## PostgreSQL schema (Phase 1b migration draft)
```sql
create extension if not exists pgcrypto;
create extension if not exists vector;  -- optional, for semantic search

create table users (
  id uuid primary key default gen_random_uuid(),
  email citext unique not null,
  password_hash text not null,
  display_name text,
  ai_consent boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references users(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- common columns for synced tables
-- id uuid pk, workspace_id uuid fk, created_at, updated_at, deleted_at, revision int not null default 1

create table categories (
  id uuid primary key, workspace_id uuid not null references workspaces(id) on delete cascade,
  parent_id uuid references categories(id) on delete set null,
  name text not null, color text not null default 'slate', position int not null default 0,
  created_at timestamptz not null, updated_at timestamptz not null, deleted_at timestamptz, revision int not null default 1
);
create index on categories (workspace_id, parent_id);

create type resource_status as enum ('pending','approved');

create table nodes (  -- "resources"
  id uuid primary key, workspace_id uuid not null references workspaces(id) on delete cascade,
  type text not null,                      -- open: built-ins + user-defined
  status resource_status not null default 'pending',
  title text not null, url text, site_name text, source text, description text not null default '',
  tags text[] not null default '{}', tools text[] not null default '{}',
  fields jsonb not null default '[]',      -- [{ id, label, value }] user-defined fields
  last_opened_at timestamptz,
  created_at timestamptz not null, updated_at timestamptz not null, deleted_at timestamptz, revision int not null default 1
);
create index on nodes (workspace_id, status, created_at desc);
create unique index on nodes (workspace_id, url) where url is not null and deleted_at is null;
create index nodes_tags_gin on nodes using gin (tags);
create index nodes_tools_gin on nodes using gin (tools);
create index on nodes (workspace_id, source);
create index nodes_fts on nodes using gin (to_tsvector('simple', title || ' ' || description));

create table node_categories (  -- many-to-many: one resource, many categories, no duplication
  node_id uuid references nodes(id) on delete cascade,
  category_id uuid references categories(id) on delete cascade,
  primary key (node_id, category_id)
);

create table node_contents (
  node_id uuid primary key references nodes(id) on delete cascade,
  notes text not null default '', summary text, extracted_text text,
  metadata jsonb not null default '{}', embedding vector(1536),
  updated_at timestamptz not null default now()
);

create type connection_type as enum ('related_to','inspired_by','parent_of','part_of','alternative_to','depends_on','follow_up_to');
create table node_connections (
  id uuid primary key, workspace_id uuid not null references workspaces(id) on delete cascade,
  source_id uuid not null references nodes(id) on delete cascade,
  target_id uuid not null references nodes(id) on delete cascade,
  type connection_type not null, label text,
  created_at timestamptz not null, updated_at timestamptz not null, deleted_at timestamptz, revision int not null default 1,
  check (source_id <> target_id)
);
create index on node_connections (source_id); create index on node_connections (target_id);

create table collections (id uuid primary key, workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null, description text not null default '',
  created_at timestamptz not null, updated_at timestamptz not null, deleted_at timestamptz, revision int not null default 1);
create table collection_nodes (collection_id uuid references collections(id) on delete cascade,
  node_id uuid references nodes(id) on delete cascade, position int not null default 0, primary key (collection_id, node_id));

create type proposal_status as enum ('pending','approved','rejected','superseded');
create table ai_proposals (
  id uuid primary key default gen_random_uuid(), node_id uuid not null references nodes(id) on delete cascade,
  provider text not null, model text not null, payload jsonb not null,   -- validated proposal JSON
  status proposal_status not null default 'pending', decided_at timestamptz,
  created_at timestamptz not null default now()
);

create table attachments (id uuid primary key, node_id uuid not null references nodes(id) on delete cascade,
  name text not null, mime text not null, size bigint not null, storage_key text not null,
  created_at timestamptz not null, deleted_at timestamptz);

create table reminders (id uuid primary key, node_id uuid not null references nodes(id) on delete cascade,
  remind_at timestamptz not null, done_at timestamptz, created_at timestamptz not null, deleted_at timestamptz);

create table sync_events (
  seq bigserial primary key, workspace_id uuid not null references workspaces(id) on delete cascade,
  op_id uuid not null unique,            -- idempotency key from the client
  entity text not null, entity_id uuid not null, revision int not null,
  client_id text not null, payload jsonb not null, created_at timestamptz not null default now()
);
create index on sync_events (workspace_id, seq);
```
Ownership: every table reaches `workspaces.owner_id`. The API filters by the authenticated user's workspace on every query, and RLS policies mirror that rule.

## v3: sync (local)
Every synced table (`resources`, `categories`, `connections`, `attachments`) gains an index on `_dirty`. `_dirty: 1` marks rows changed on this device and not yet pushed. Categories may carry `merged_into` (the category a duplicate was merged into). Default categories use fixed ids such as `default:lifestyle/cars`.

## Server (apps/server, Postgres)
```sql
records (kind text, id text, data jsonb, updated_at timestamptz, revision int, deleted bool, seq bigint, PRIMARY KEY (kind, id))
meta    (key text PRIMARY KEY, value text)  -- server_id
```
`seq` comes from `record_seq` and is reassigned on every accepted write; devices pull `seq > cursor`.
