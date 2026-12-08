import { draftFromText, draftFromUrl, normalizeUrl, type CaptureDraft, type Category, type CategoryColor, type CustomField, type Resource, type ResourceType } from '@knowledge-archive/shared';
import { db } from './db';
import { newEntity, touch } from './entity';
import { ensureCategories } from './seed';

export type CaptureResult =
  | { ok: true; resource: Resource }
  | { ok: false; reason: 'invalid'; message: string }
  | { ok: false; reason: 'duplicate'; message: string; existing: Resource };

async function insertPending(draft: CaptureDraft): Promise<Resource> {
  const resource: Resource = {
    ...newEntity(),
    ...draft,
    status: 'pending',
    notes: '',
    tags: [],
    tools: [],
    fields: [],
    category_ids: [],
    last_opened_at: null,
  };
  await db.resources.add(resource);
  return resource;
}

export async function captureUrl(input: string): Promise<CaptureResult> {
  const url = normalizeUrl(input);
  if (!url) return { ok: false, reason: 'invalid', message: 'That does not look like a web address.' };
  const href = url.toString();
  const existing = await db.resources.where('url').equals(href).filter((r) => !r.deleted_at).first();
  if (existing) return { ok: false, reason: 'duplicate', message: 'You already saved this link.', existing };
  return { ok: true, resource: await insertPending(draftFromUrl(url)) };
}

export async function captureText(text: string): Promise<CaptureResult> {
  const draft = draftFromText(text);
  if (!draft) return { ok: false, reason: 'invalid', message: 'Write something first.' };
  return { ok: true, resource: await insertPending(draft) };
}

export async function captureFile(file: File): Promise<CaptureResult> {
  const type: ResourceType = file.type.startsWith('image/') ? 'image' : 'file';
  return db.transaction('rw', db.resources, db.attachments, async () => {
    const resource = await insertPending({ type, title: file.name, url: null, site_name: null, source: null, description: '' });
    await db.attachments.add({
      ...newEntity(),
      resource_id: resource.id,
      name: file.name,
      mime: file.type || 'application/octet-stream',
      size: file.size,
      blob: file,
    });
    return { ok: true as const, resource };
  });
}

/** The editable properties of a resource, shared by the form, review card and detail view. */
export type ResourceProps = Pick<Resource, 'type' | 'source' | 'tools' | 'tags' | 'fields' | 'category_ids'>;

export interface ReviewDecision extends ResourceProps {
  title: string;
  description: string;
}

/** Drops empty rows and trims, so half-filled custom fields are never stored. */
export function cleanFields(fields: CustomField[]): CustomField[] {
  return fields
    .map((f) => ({ ...f, label: f.label.trim(), value: f.value.trim() }))
    .filter((f) => f.label || f.value)
    .map((f) => ({ ...f, label: f.label || 'Note' }));
}

/** Applies the user's Inbox decision. Nothing is categorised until this runs. */
export async function approveResource(id: string, decision: ReviewDecision): Promise<void> {
  const r = await db.resources.get(id);
  if (!r) return;
  const category_ids = await ensureCategories(decision.category_ids);
  await db.resources.put(touch<Resource>(r, { ...decision, category_ids, fields: cleanFields(decision.fields), status: 'approved' }));
}

export async function updateResource(id: string, patch: Partial<Pick<Resource, 'title' | 'description' | 'notes' | keyof ResourceProps>>) {
  const r = await db.resources.get(id);
  if (!r) return;
  if (patch.category_ids) patch = { ...patch, category_ids: await ensureCategories(patch.category_ids) };
  await db.resources.put(touch<Resource>(r, patch));
}

export async function markOpened(id: string): Promise<void> {
  const r = await db.resources.get(id);
  if (!r) return;
  // Opening is not a content edit: no revision bump.
  await db.resources.update(id, { last_opened_at: new Date().toISOString() });
}

/** Soft delete so the deletion can sync safely; connections are soft-deleted too. */
export async function deleteResource(id: string): Promise<void> {
  const now = new Date().toISOString();
  await db.transaction('rw', db.resources, db.connections, async () => {
    const r = await db.resources.get(id);
    if (r) await db.resources.put(touch<Resource>(r, { deleted_at: now }));
    const linked = await db.connections.where('source_id').equals(id).or('target_id').equals(id).toArray();
    await db.connections.bulkPut(linked.map((c) => touch(c, { deleted_at: now })));
  });
}

// ── Manual entry (Inbox → New) ───────────────────────────────────────────────

export interface NewEntry extends Omit<ResourceProps, 'type'> {
  url: string;
  title: string;
  description: string;
  /** Empty string = detect from the link. */
  type: ResourceType;
}

/**
 * Saves a resource the user filled in by hand. With at least one category it is
 * filed right away (the user made the decision); without one it waits in History
 * as "Needs review".
 */
export async function createEntry(entry: NewEntry): Promise<CaptureResult> {
  let draft: CaptureDraft | null;
  if (entry.url.trim()) {
    const url = normalizeUrl(entry.url);
    if (!url) return { ok: false, reason: 'invalid', message: 'That link does not look like a web address.' };
    const href = url.toString();
    const existing = await db.resources.where('url').equals(href).filter((r) => !r.deleted_at).first();
    if (existing) return { ok: false, reason: 'duplicate', message: 'You already saved this link.', existing };
    draft = draftFromUrl(url);
  } else {
    draft = draftFromText(entry.title || entry.description);
  }
  if (!draft) return { ok: false, reason: 'invalid', message: 'Add a link or a title first.' };
  // Picked default categories become real ones now, not when they were suggested.
  const category_ids = await ensureCategories(entry.category_ids);

  const resource: Resource = {
    ...newEntity(),
    ...draft,
    type: entry.type.trim() || draft.type,
    source: entry.source?.trim() || draft.source,
    title: entry.title.trim() || draft.title,
    description: entry.description.trim() || draft.description,
    status: category_ids.length ? 'approved' : 'pending',
    notes: '',
    tags: entry.tags,
    tools: entry.tools,
    fields: cleanFields(entry.fields),
    category_ids,
    last_opened_at: null,
  };
  await db.resources.add(resource);
  return { ok: true, resource };
}

// ── Categories ───────────────────────────────────────────────────────────────

export type CategoryResult = { ok: true; category: Category } | { ok: false; message: string };

async function siblingNameTaken(name: string, parentId: string | null, exceptId?: string) {
  const siblings = await db.categories.filter((c) => !c.deleted_at && c.parent_id === parentId && c.id !== exceptId).toArray();
  return siblings.some((c) => c.name.trim().toLowerCase() === name.trim().toLowerCase());
}

/** Creates a category (top-level or nested) plus optional subcategories in one go. */
export async function createCategory(input: { name: string; parentId: string | null; color: CategoryColor; subcategories?: string[] }): Promise<CategoryResult> {
  const name = input.name.trim();
  if (!name) return { ok: false, message: 'Give the category a name.' };
  if (name.length > 60) return { ok: false, message: 'Keep the name under 60 characters.' };
  return db.transaction('rw', db.categories, async (): Promise<CategoryResult> => {
    if (await siblingNameTaken(name, input.parentId)) return { ok: false, message: `“${name}” already exists here.` };
    const parent = input.parentId ? await db.categories.get(input.parentId) : undefined;
    const position = await db.categories.filter((c) => !c.deleted_at && c.parent_id === input.parentId).count();
    const category: Category = {
      ...newEntity(),
      name,
      parent_id: input.parentId,
      color: parent?.color ?? input.color,
      position,
    };
    await db.categories.add(category);
    const seen = new Set<string>();
    const subs = (input.subcategories ?? []).map((s) => s.trim()).filter((s) => {
      const key = s.toLowerCase();
      if (!s || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    await db.categories.bulkAdd(subs.map((s, i) => ({ ...newEntity(), name: s, parent_id: category.id, color: category.color, position: i })));
    return { ok: true, category };
  });
}

export async function renameCategory(id: string, name: string): Promise<CategoryResult> {
  const trimmed = name.trim();
  const c = await db.categories.get(id);
  if (!c) return { ok: false, message: 'Category not found.' };
  if (!trimmed) return { ok: false, message: 'Name cannot be empty.' };
  if (await siblingNameTaken(trimmed, c.parent_id, id)) return { ok: false, message: `“${trimmed}” already exists here.` };
  const next = touch<Category>(c, { name: trimmed });
  await db.categories.put(next);
  return { ok: true, category: next };
}

/** A category and every subcategory under it. */
export function categorySubtree(categories: Category[], id: string): Set<string> {
  const ids = new Set([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const c of categories) if (!c.deleted_at && c.parent_id && ids.has(c.parent_id) && !ids.has(c.id)) { ids.add(c.id); grew = true; }
  }
  return ids;
}

/** Items that live only in this category (or under it), so deleting it deletes them too. */
export function itemsOnlyIn<R extends Pick<Resource, 'category_ids' | 'deleted_at'>>(categories: Category[], resources: R[], id: string): R[] {
  const ids = categorySubtree(categories, id);
  return resources.filter((r) => !r.deleted_at && r.category_ids.length > 0 && r.category_ids.every((c) => ids.has(c)));
}

/**
 * Removes a category, its subcategories, and the items saved only there.
 * Items that are also filed elsewhere stay, just without this category.
 */
export async function deleteCategory(id: string): Promise<{ deletedItems: number }> {
  const now = new Date().toISOString();
  return db.transaction('rw', db.categories, db.resources, db.connections, async () => {
    const all = await db.categories.toArray();
    const doomed = categorySubtree(all, id);
    await db.categories.bulkPut(all.filter((c) => doomed.has(c.id) && !c.deleted_at).map((c) => touch<Category>(c, { deleted_at: now })));
    const affected = (await db.resources.toArray()).filter((r) => !r.deleted_at && r.category_ids.some((cid) => doomed.has(cid)));
    const gone = affected.filter((r) => r.category_ids.every((cid) => doomed.has(cid)));
    const goneIds = new Set(gone.map((r) => r.id));
    await db.resources.bulkPut(affected.map((r) => goneIds.has(r.id)
      ? touch<Resource>(r, { deleted_at: now })
      : touch<Resource>(r, { category_ids: r.category_ids.filter((cid) => !doomed.has(cid)) })));
    const links = (await db.connections.toArray()).filter((c) => !c.deleted_at && (goneIds.has(c.source_id) || goneIds.has(c.target_id)));
    await db.connections.bulkPut(links.map((c) => touch(c, { deleted_at: now })));
    return { deletedItems: gone.length };
  });
}
