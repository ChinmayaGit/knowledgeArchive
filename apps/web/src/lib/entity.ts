import type { EntityBase } from '@knowledge-archive/shared';

/**
 * Random v4 UUID. crypto.randomUUID only exists on https or localhost, so a phone
 * opening the app over plain http on home Wi-Fi falls back to getRandomValues.
 */
export function uuid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function newEntity(at = new Date(), id = uuid()): EntityBase {
  const iso = at.toISOString();
  return { id, created_at: iso, updated_at: iso, deleted_at: null, revision: 1 };
}

/** Applies a local edit: bumps revision so sync can detect conflicts later. */
export function touch<T extends EntityBase>(entity: T, patch: Partial<T>): T {
  return { ...entity, ...patch, updated_at: new Date().toISOString(), revision: entity.revision + 1 };
}
