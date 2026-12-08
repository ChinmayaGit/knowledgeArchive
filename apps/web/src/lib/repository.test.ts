import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db, migrateResourceV2 } from './db';
import { cleanFields, createCategory, createEntry, deleteCategory, renameCategory, type NewEntry } from './repository';
import { addDefaultCategories, eraseAllData, removeSampleData, resetToSampleData } from './seed';

const entry = (e: Partial<NewEntry>): NewEntry => ({ url: '', title: '', description: '', type: '', source: null, tools: [], tags: [], fields: [], category_ids: [], ...e });
const live = async () => (await db.categories.toArray()).filter((c) => !c.deleted_at);

beforeEach(async () => { await resetToSampleData(); });

describe('categories', () => {
  it('creates a top-level category with subcategories that inherit its colour', async () => {
    const res = await createCategory({ name: 'Music Production', parentId: null, color: 'cyan', subcategories: ['Mixing', 'Plugins', 'mixing '] });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const subs = (await live()).filter((c) => c.parent_id === res.category.id);
    expect(subs.map((s) => s.name).sort()).toEqual(['Mixing', 'Plugins']);
    expect(subs.every((s) => s.color === 'cyan')).toBe(true);
  });

  it('rejects duplicate names among siblings, case-insensitively', async () => {
    expect((await createCategory({ name: 'technology', parentId: null, color: 'blue' })).ok).toBe(false);
    expect((await createCategory({ name: '  ', parentId: null, color: 'blue' })).ok).toBe(false);
  });

  it('subcategory takes the parent colour', async () => {
    const career = (await live()).find((c) => c.name === 'Career')!;
    const res = await createCategory({ name: 'Recruiter emails', parentId: career.id, color: 'green' });
    expect(res.ok && res.category.color).toBe('violet');
  });

  it('renames but refuses a sibling clash', async () => {
    const tech = (await live()).find((c) => c.name === 'Technology')!;
    expect((await renameCategory(tech.id, 'Career')).ok).toBe(false);
    expect((await renameCategory(tech.id, 'Tech')).ok).toBe(true);
    expect((await db.categories.get(tech.id))!.revision).toBe(2);
  });

  it('delete removes the subtree and items saved only there', async () => {
    const tech = (await live()).find((c) => c.name === 'Technology')!;
    const items = () => db.resources.toArray().then((rs) => rs.filter((r) => !r.deleted_at));
    const titles = (await items()).map((r) => r.title);
    expect(titles).toContain('ollama/ollama');
    expect(titles).toContain('Side project: grocery price tracker');
    const res = await deleteCategory(tech.id);
    const remaining = await live();
    expect(remaining.some((c) => c.name === 'Programming')).toBe(false);
    const resources = await items();
    const after = resources.map((r) => r.title);
    // Only in Technology: deleted with it. Also in Ideas: kept there.
    expect(after).not.toContain('ollama/ollama');
    expect(after).toContain('Side project: grocery price tracker');
    expect(res.deletedItems).toBe(titles.length - after.length);
    const ids = new Set(remaining.map((c) => c.id));
    for (const r of resources) for (const id of r.category_ids) expect(ids.has(id)).toBe(true);
  });
});

describe('custom fields & migration', () => {
  it('saves source, tools and custom fields; drops empty field rows', async () => {
    const res = await createEntry(entry({
      url: 'https://www.instagram.com/reel/abc/', title: 'City model in Blender', tools: ['Blender'],
      fields: [{ id: '1', label: 'Steps', value: ' map photo, then build ' }, { id: '2', label: '', value: '' }],
    }));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.resource).toMatchObject({ type: 'video', source: 'Instagram', tools: ['Blender'], status: 'pending' });
    expect(res.resource.fields).toEqual([{ id: '1', label: 'Steps', value: 'map photo, then build' }]);
  });

  it('a user-chosen type and source win over detection', async () => {
    const res = await createEntry(entry({ url: 'https://www.instagram.com/reel/zzz/', title: 'x', type: 'Tutorial', source: 'Friend' }));
    expect(res.ok && res.resource).toMatchObject({ type: 'Tutorial', source: 'Friend' });
  });

  it('cleanFields names value-only rows', () => {
    expect(cleanFields([{ id: 'a', label: ' ', value: 'just a value' }])).toEqual([{ id: 'a', label: 'Note', value: 'just a value' }]);
  });

  it('v2 migration maps old types and adds the new fields without losing data', () => {
    const yt: Record<string, unknown> = { type: 'youtube', title: 'a' };
    const gh: Record<string, unknown> = { type: 'github', source: 'Friend' };
    const note: Record<string, unknown> = { type: 'note', tools: ['x'] };
    migrateResourceV2(yt); migrateResourceV2(gh); migrateResourceV2(note);
    expect(yt).toEqual({ type: 'video', title: 'a', source: 'YouTube', tools: [], fields: [] });
    expect(gh).toMatchObject({ type: 'repo', source: 'Friend' });
    expect(note).toEqual({ type: 'note', source: null, tools: ['x'], fields: [] });
  });
});

describe('createEntry', () => {
  it('files immediately when a category is chosen', async () => {
    const music = (await live()).find((c) => c.name === 'Music')!;
    const res = await createEntry(entry({ title: 'Lo-fi playlist for focus', category_ids: [music.id] }));
    expect(res.ok && res.resource.status).toBe('approved');
  });

  it('waits for review without a category, and detects duplicates', async () => {
    const res = await createEntry(entry({ url: 'github.com/xyflow/xyflow', title: '', description: '' }));
    expect(res.ok).toBe(false);
    const fresh = await createEntry(entry({ url: 'https://example.com/jobs', title: '', description: '' }));
    expect(fresh.ok && fresh.resource.status).toBe('pending');
  });

  it('rejects an empty form and a bad link', async () => {
    expect((await createEntry(entry({ title: '', description: '' }))).ok).toBe(false);
    expect((await createEntry(entry({ url: 'not a link', title: 'x', description: '' }))).ok).toBe(false);
  });
});

describe('sample data & default categories', () => {
  it('removes sample items and unused defaults, keeps what the user entered', async () => {
    const ai = (await live()).find((c) => c.name === 'Artificial Intelligence')!;
    await createEntry(entry({ title: 'My own AI note', category_ids: [ai.id] }));
    const wood = await createCategory({ name: 'Woodworking', parentId: null, color: 'amber' });
    const travel = (await live()).find((c) => c.name === 'Travel')!;
    await createCategory({ name: 'Japan 2027', parentId: travel.id, color: 'green' });

    const res = await removeSampleData();
    expect(res.resources).toBeGreaterThan(0);
    const items = (await db.resources.toArray()).filter((r) => !r.deleted_at);
    expect(items.map((r) => r.title)).toEqual(['My own AI note']);
    const names = (await live()).map((c) => c.name).sort();
    // Kept: the user's own categories, and defaults that hold their item or their subcategory.
    expect(names).toEqual(['Artificial Intelligence', 'Japan 2027', 'Lifestyle', 'Technology', 'Travel', 'Woodworking']);
    expect(wood.ok).toBe(true);
    expect((await db.connections.toArray()).every((c) => c.deleted_at)).toBe(true);
    expect(await removeSampleData()).toEqual({ resources: 0, categories: 0 });
  });

  it('erase removes every item and category', async () => {
    await eraseAllData();
    expect((await db.resources.toArray()).filter((r) => !r.deleted_at)).toHaveLength(0);
    expect(await live()).toHaveLength(0);
  });

  it('adding defaults adds only what is missing', async () => {
    const tech = (await live()).find((c) => c.name === 'Technology')!;
    const before = (await live()).length;
    await deleteCategory(tech.id);
    const removed = before - (await live()).length;
    expect(await addDefaultCategories()).toBe(removed);
    expect(await addDefaultCategories()).toBe(0);
  });
});

describe('rename to knowledgeArchive', () => {
  it('moves every row from the old database, keeps sync flags, then deletes it', async () => {
    const { default: Dexie } = await import('dexie');
    const { moveFromOldDatabase } = await import('./db');
    const old = new Dexie('knowledge-universe');
    old.version(30).stores({ resources: 'id', categories: 'id', connections: 'id', attachments: 'id' });
    await old.open();
    const now = new Date().toISOString();
    await old.table('categories').put({ id: 'c-old', name: 'Old cat', parent_id: null, color: 'blue', position: 0, created_at: now, updated_at: now, deleted_at: null, revision: 1, _dirty: 1 });
    await old.table('resources').put({ id: 'r-old', title: 'From before the rename', status: 'approved', type: 'note', category_ids: ['c-old'], tags: [], tools: [], fields: [], source: null, url: null, site_name: null, description: '', notes: '', last_opened_at: null, created_at: now, updated_at: now, deleted_at: null, revision: 1 });
    old.close();

    expect(await moveFromOldDatabase()).toBe(2);
    expect((await db.resources.get('r-old'))?.title).toBe('From before the rename');
    expect((await db.categories.get('c-old')) as unknown).toMatchObject({ name: 'Old cat', _dirty: 1 });
    expect(await Dexie.exists('knowledge-universe')).toBe(false);
    expect(await moveFromOldDatabase()).toBe(0);
  });
});

describe('default categories as Inbox suggestions', () => {
  it('are offered but not stored until an entry uses one', async () => {
    const { suggestedCategories, ensureCategories } = await import('./seed');
    await eraseAllData();
    const offered = suggestedCategories(await live());
    expect(offered.find((c) => c.name === 'Cars')?.id).toBe('default:lifestyle/cars');
    expect(await live()).toHaveLength(0);

    const res = await createEntry(entry({ title: 'SUV list', category_ids: ['default:lifestyle/cars'] }));
    expect(res.ok && res.resource.status).toBe('approved');
    const names = (await live()).map((c) => c.name).sort();
    expect(names).toEqual(['Cars', 'Lifestyle']);
    // Lifestyle now exists, so it is no longer suggested, but its other subcategories are, under the real one.
    const again = suggestedCategories(await live());
    expect(again.some((c) => c.name === 'Lifestyle')).toBe(false);
    expect(again.find((c) => c.name === 'Travel')?.parent_id).toBe('default:lifestyle');
    expect(await ensureCategories(['default:lifestyle/cars'])).toEqual(['default:lifestyle/cars']);
  });

  it('under a top-level category the user made with the same name', async () => {
    const { suggestedCategories } = await import('./seed');
    await eraseAllData();
    const mine = await createCategory({ name: 'lifestyle', parentId: null, color: 'pink' });
    if (!mine.ok) throw new Error();
    const cars = suggestedCategories(await live()).find((c) => c.name === 'Cars')!;
    expect(cars.parent_id).toBe(mine.category.id);
    await createEntry(entry({ title: 'x', category_ids: [cars.id] }));
    expect((await db.categories.get(cars.id))?.parent_id).toBe(mine.category.id);
  });
});
