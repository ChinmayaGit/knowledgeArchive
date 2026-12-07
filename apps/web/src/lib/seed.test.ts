import { describe, expect, it } from 'vitest';
import { buildSeed } from './seed';

describe('buildSeed', () => {
  const seed = buildSeed();
  const catIds = new Set(seed.categories.map((c) => c.id));
  const resIds = new Set(seed.resources.map((r) => r.id));

  it('only references existing categories and resources', () => {
    for (const c of seed.categories) if (c.parent_id) expect(catIds.has(c.parent_id)).toBe(true);
    for (const r of seed.resources) for (const id of r.category_ids) expect(catIds.has(id)).toBe(true);
    for (const c of seed.connections) {
      expect(resIds.has(c.source_id)).toBe(true);
      expect(resIds.has(c.target_id)).toBe(true);
    }
  });

  it('leaves pending captures uncategorised so the user decides', () => {
    const pending = seed.resources.filter((r) => r.status === 'pending');
    expect(pending.length).toBeGreaterThan(0);
    for (const r of pending) expect(r.category_ids).toEqual([]);
  });
});
