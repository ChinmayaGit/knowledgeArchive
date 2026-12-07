import pg from 'pg';
import { randomUUID } from 'node:crypto';

/** The tables a device syncs. Each row is stored whole, as JSON. */
export const KINDS = ['categories', 'resources', 'connections', 'attachments'] as const;
export type Kind = (typeof KINDS)[number];

export interface SyncRecord {
  kind: Kind;
  id: string;
  /** The full row as the device stores it (id, updated_at, revision, deleted_at, …). */
  data: Record<string, unknown> & { id: string; updated_at: string; revision: number; deleted_at: string | null };
}

const SCHEMA = `
CREATE SEQUENCE IF NOT EXISTS record_seq;
CREATE TABLE IF NOT EXISTS records (
  kind        text        NOT NULL,
  id          text        NOT NULL,
  data        jsonb       NOT NULL,
  updated_at  timestamptz NOT NULL,
  revision    integer     NOT NULL,
  deleted     boolean     NOT NULL DEFAULT false,
  seq         bigint      NOT NULL,
  PRIMARY KEY (kind, id)
);
CREATE INDEX IF NOT EXISTS records_seq_idx ON records (seq);
CREATE TABLE IF NOT EXISTS meta (key text PRIMARY KEY, value text NOT NULL);
`;

/**
 * Postgres-backed change log. Every accepted write gets a new, increasing `seq`;
 * a device pulls "everything after the last seq I saw". Conflicts are resolved
 * last-writer-wins on (updated_at, revision), the same rule devices apply locally.
 */
export class Store {
  private pool: pg.Pool;
  readonly serverId: string;

  // Plain fields, not parameter properties: Node runs this file by stripping types only.
  private constructor(pool: pg.Pool, serverId: string) {
    this.pool = pool;
    this.serverId = serverId;
  }

  static async open(url: string): Promise<Store> {
    await ensureDatabase(url);
    const pool = new pg.Pool({ connectionString: url, max: 5 });
    await pool.query(SCHEMA);
    await pool.query(`INSERT INTO meta (key, value) VALUES ('server_id', $1) ON CONFLICT (key) DO NOTHING`, [randomUUID()]);
    const { rows } = await pool.query(`SELECT value FROM meta WHERE key = 'server_id'`);
    return new Store(pool, rows[0].value as string);
  }

  /** Applies changes; returns how many won (were newer than what the server had). */
  async push(changes: SyncRecord[]): Promise<number> {
    if (!changes.length) return 0;
    const client = await this.pool.connect();
    let accepted = 0;
    try {
      await client.query('BEGIN');
      for (const c of changes) {
        const res = await client.query(
          `INSERT INTO records (kind, id, data, updated_at, revision, deleted, seq)
           VALUES ($1, $2, $3, $4, $5, $6, nextval('record_seq'))
           ON CONFLICT (kind, id) DO UPDATE
             SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at, revision = EXCLUDED.revision,
                 deleted = EXCLUDED.deleted, seq = EXCLUDED.seq
             WHERE (EXCLUDED.updated_at, EXCLUDED.revision) > (records.updated_at, records.revision)`,
          [c.kind, c.id, JSON.stringify(c.data), c.data.updated_at, c.data.revision, !!c.data.deleted_at],
        );
        accepted += res.rowCount ?? 0;
      }
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
    return accepted;
  }

  /** Changes after `cursor`, oldest first. */
  async pull(cursor: number, limit: number): Promise<{ changes: SyncRecord[]; cursor: number; more: boolean }> {
    const { rows } = await this.pool.query(
      `SELECT kind, id, data, seq FROM records WHERE seq > $1 ORDER BY seq LIMIT $2`,
      [cursor, limit + 1],
    );
    const more = rows.length > limit;
    const page = rows.slice(0, limit);
    return {
      changes: page.map((r) => ({ kind: r.kind, id: r.id, data: r.data })),
      cursor: page.length ? Number(page.at(-1)!.seq) : cursor,
      more,
    };
  }

  async count(): Promise<number> {
    const { rows } = await this.pool.query(`SELECT count(*)::int AS n FROM records WHERE NOT deleted`);
    return rows[0].n;
  }

  close() {
    return this.pool.end();
  }
}

/** Creates the database on first run, so a fresh Postgres needs no manual setup. */
async function ensureDatabase(url: string) {
  const probe = new pg.Client({ connectionString: url });
  try {
    await probe.connect();
    await probe.end();
  } catch (e) {
    if ((e as { code?: string }).code !== '3D000') throw e; // 3D000: database does not exist
    const target = new URL(url);
    const name = decodeURIComponent(target.pathname.slice(1));
    target.pathname = '/postgres';
    const admin = new pg.Client({ connectionString: target.toString() });
    await admin.connect();
    await admin.query(`CREATE DATABASE "${name.replace(/"/g, '""')}"`);
    await admin.end();
  }
}
