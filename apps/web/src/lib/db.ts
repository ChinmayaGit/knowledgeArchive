import Dexie, { type Table, type Transaction } from 'dexie';
import type { Attachment, Category, Connection, Resource } from '@knowledge-archive/shared';

/**
 * Local-first store. Every write goes here first. Rows changed on this device get
 * `_dirty: 1` (see hooks below); the sync engine pushes those and clears the flag.
 */
export const DB_NAME = 'knowledge-archive';
/** The database's name before the app was renamed to knowledgeArchive. */
const OLD_DB_NAME = 'knowledge-universe';

class KnowledgeDB extends Dexie {
  resources!: Table<Resource, string>;
  categories!: Table<Category, string>;
  connections!: Table<Connection, string>;
  attachments!: Table<Attachment, string>;

  constructor() {
    super(DB_NAME);
    this.version(1).stores({
      resources: 'id, status, type, created_at, updated_at, *category_ids, *tags, url',
      categories: 'id, parent_id, position',
      connections: 'id, source_id, target_id, type',
      attachments: 'id, resource_id',
    });
    // v2: open types, plus source / tools / custom fields on every resource.
    this.version(2)
      .stores({ resources: 'id, status, type, source, created_at, updated_at, *category_ids, *tags, *tools, url' })
      .upgrade((tx) =>
        tx.table('resources').toCollection().modify((r: Record<string, unknown>) => migrateResourceV2(r)),
      );
    // v3: sync. `_dirty` indexes the rows waiting to be pushed.
    this.version(3).stores({
      resources: 'id, status, type, source, created_at, updated_at, *category_ids, *tags, *tools, url, _dirty',
      categories: 'id, parent_id, position, _dirty',
      connections: 'id, source_id, target_id, type, _dirty',
      attachments: 'id, resource_id, _dirty',
    });
  }

  /** The synced tables, by the name the server uses. */
  get synced() {
    return { categories: this.categories, resources: this.resources, connections: this.connections, attachments: this.attachments } as const;
  }
}

const V1_TYPES: Record<string, [string, string | null]> = {
  webpage: ['website', null],
  youtube: ['video', 'YouTube'],
  github: ['repo', 'GitHub'],
};

/** Exported for tests. Mutates a v1 row into the v2 shape without losing anything. */
export function migrateResourceV2(r: Record<string, unknown>): void {
  const mapped = V1_TYPES[r.type as string];
  if (mapped) {
    r.type = mapped[0];
    if (r.source == null) r.source = mapped[1];
  }
  if (r.source === undefined) r.source = null;
  if (!Array.isArray(r.tools)) r.tools = [];
  if (!Array.isArray(r.fields)) r.fields = [];
}

export const db = new KnowledgeDB();

// ── Change tracking ──────────────────────────────────────────────────────────

const REMOTE = '__kaRemote';
/** Marks a transaction as applying server data, so its writes are not re-pushed. */
export function markRemote(tx: Transaction) {
  (tx as unknown as Record<string, boolean>)[REMOTE] = true;
}
const isRemote = (tx: Transaction) => !!(tx as unknown as Record<string, boolean>)[REMOTE];

let onLocalChange: () => void = () => {};
/** The sync engine registers here to hear about local edits. */
export function setLocalChangeListener(fn: () => void) {
  onLocalChange = fn;
}

for (const table of Object.values(db.synced)) {
  table.hook('creating', (_key, obj, tx) => {
    if (isRemote(tx)) return;
    (obj as { _dirty?: number })._dirty = 1;
    onLocalChange();
  });
  table.hook('updating', (_mods, _key, _obj, tx) => {
    if (isRemote(tx)) return undefined;
    onLocalChange();
    return { _dirty: 1 };
  });
}

// ── Rename: move data from the old database ──────────────────────────────────

/**
 * The app was renamed (Knowledge Universe → knowledgeArchive) and its database with it.
 * On first load after that, copy every row from the old database, then delete it.
 * Rows keep their sync flags, so nothing is lost or pushed twice.
 */
export async function moveFromOldDatabase(): Promise<number> {
  if (!(await Dexie.exists(OLD_DB_NAME))) return 0;
  const old = new Dexie(OLD_DB_NAME);
  await old.open(); // opens with whatever schema it has
  // Read everything first: a transaction on the new database can't wait on the old one.
  const rows = new Map<string, { id: string }[]>();
  for (const table of Object.values(db.synced)) {
    if (old.tables.some((t) => t.name === table.name)) rows.set(table.name, await old.table(table.name).toArray());
  }
  let moved = 0;
  await db.transaction('rw', Object.values(db.synced), async (tx) => {
    markRemote(tx);
    for (const table of Object.values(db.synced)) {
      const have = new Set((await table.toCollection().primaryKeys()) as string[]);
      const fresh = (rows.get(table.name) ?? []).filter((r) => !have.has(r.id));
      await (table as unknown as Table<unknown, string>).bulkPut(fresh);
      moved += fresh.length;
    }
  });
  old.close();
  await Dexie.delete(OLD_DB_NAME);
  return moved;
}
