import type { Category, CategoryColor, Connection, ConnectionType, Resource, ResourceType } from '@knowledge-archive/shared';
import { db } from './db';
import { newEntity, touch, uuid } from './entity';

const DAY = 86_400_000;
const ago = (days: number, hours = 0) => new Date(Date.now() - days * DAY - hours * 3_600_000);

/** Starter categories. Users can rename, delete or add to all of these. */
const STARTER: { name: string; color: CategoryColor; children: string[] }[] = [
  { name: 'Technology', color: 'blue', children: ['Artificial Intelligence', 'Programming', 'Development Tools', 'GitHub Repositories', 'Learning Resources'] },
  { name: 'Career', color: 'violet', children: ['Job Opportunities', 'LinkedIn Resources', 'Interview Preparation', 'Resume Improvements'] },
  { name: 'Finance', color: 'amber', children: ['Stocks', 'Investing Knowledge', 'Credit Cards', 'Financial Planning'] },
  { name: 'Personal', color: 'pink', children: ['Music', 'Ideas', 'Memories', 'Inspiration'] },
  { name: 'Lifestyle', color: 'green', children: ['Cars', 'Electronics', 'Travel', 'Health and Fitness'] },
  { name: 'Creative', color: 'cyan', children: ['3D Modeling', 'Design', 'Video Editing'] },
];

interface SeedResource {
  key: string;
  type: ResourceType;
  title: string;
  url?: string;
  site?: string;
  source?: string;
  tools?: string[];
  fields?: [string, string][];
  description: string;
  tags: string[];
  cats: string[];
  createdDaysAgo: number;
  openedDaysAgo?: number;
  pending?: boolean;
}

const RESOURCES: SeedResource[] = [
  { key: 'xyflow', type: 'repo', source: 'GitHub', tools: ['React', 'TypeScript'], title: 'xyflow/xyflow', url: 'https://github.com/xyflow/xyflow', site: 'GitHub', description: 'React Flow and Svelte Flow: libraries for node-based UIs and interactive diagrams.', tags: ['react', 'graphs', 'ui'], cats: ['Development Tools', 'GitHub Repositories'], createdDaysAgo: 0.2, openedDaysAgo: 0 },
  { key: 'react', type: 'article', tools: ['React'], title: 'React — Learn the fundamentals', url: 'https://react.dev/learn', site: 'react.dev', description: 'Official React guide covering components, state and effects.', tags: ['react', 'frontend'], cats: ['Programming', 'Learning Resources'], createdDaysAgo: 1, openedDaysAgo: 1 },
  { key: 'ollama', type: 'repo', source: 'GitHub', tools: ['Ollama'], title: 'ollama/ollama', url: 'https://github.com/ollama/ollama', site: 'GitHub', description: 'Run large language models locally.', tags: ['llm', 'local-first'], cats: ['Artificial Intelligence', 'GitHub Repositories'], createdDaysAgo: 2, openedDaysAgo: 2 },
  { key: 'star', type: 'note', title: 'STAR method answers for behavioural rounds', description: 'Situation, Task, Action, Result. Prepare 6 stories: conflict, failure, leadership, ambiguity, impact, learning.', tags: ['interviews'], cats: ['Interview Preparation'], createdDaysAgo: 3, openedDaysAgo: 3 },
  { key: 'index', type: 'article', source: 'YouTube', title: 'Index funds explained', url: 'https://www.investopedia.com/terms/i/indexfund.asp', site: 'Investopedia', description: 'How index funds track a market index, and why their fees stay low.', tags: ['investing', 'etf'], cats: ['Investing Knowledge'], createdDaysAgo: 4, openedDaysAgo: 4 },
  { key: 'roadmap', type: 'website', source: 'X', title: 'Developer roadmaps', url: 'https://roadmap.sh', site: 'roadmap.sh', description: 'Community-built learning paths for frontend, backend, DevOps and more.', tags: ['learning', 'career'], cats: ['Learning Resources', 'Interview Preparation'], createdDaysAgo: 6, openedDaysAgo: 5 },
  { key: 'linkedin', type: 'note', source: 'LinkedIn', title: 'LinkedIn headline formula', description: 'Role | What I build | Proof point. Keep it under 120 characters and lead with the role recruiters search for.', tags: ['linkedin', 'personal-brand'], cats: ['LinkedIn Resources', 'Resume Improvements'], createdDaysAgo: 9, openedDaysAgo: 9 },
  { key: 'levels', type: 'website', title: 'Levels.fyi — compensation data', url: 'https://www.levels.fyi', site: 'levels.fyi', description: 'Salary and level comparisons across tech companies.', tags: ['salary', 'negotiation'], cats: ['Job Opportunities'], createdDaysAgo: 12, openedDaysAgo: 12 },
  { key: 'emergency', type: 'note', tools: ['Excel'], title: 'Emergency fund target: 6 months of expenses', description: 'Keep it in a high-yield savings account, separate from investments.', tags: ['savings', 'planning'], cats: ['Financial Planning'], createdDaysAgo: 20, openedDaysAgo: 20 },
  { key: 'nvda', type: 'idea', title: 'Research NVIDIA earnings before next quarter', description: 'Compare data-center revenue growth with last year and read the guidance section.', tags: ['stocks', 'research'], cats: ['Stocks'], createdDaysAgo: 26, openedDaysAgo: 26 },
  { key: 'side', type: 'idea', tools: ['React', 'Ollama'], title: 'Side project: grocery price tracker', description: 'Scan receipts, chart price changes per item, alert on spikes.', tags: ['side-project'], cats: ['Ideas', 'Programming'], createdDaysAgo: 34, openedDaysAgo: 34 },
  { key: 'lisbon', type: 'music', source: 'Friend', tools: ['Shazam'], title: 'The song from the Lisbon trip', description: 'Fado playing in the Alfama café on the last night. Find the artist.', tags: ['music', 'travel'], cats: ['Music', 'Memories'], createdDaysAgo: 48, openedDaysAgo: 48 },
  { key: 'suv', type: 'note', source: 'YouTube', fields: [['Budget', 'Up to 25 lakh'], ['Must have', 'Hybrid, 6 airbags, big boot']], title: 'Hybrid SUV shortlist', description: 'Compare real-world mileage, boot space and service costs. Test drive two this month.', tags: ['cars', 'purchase'], cats: ['Cars'], createdDaysAgo: 55, openedDaysAgo: 52 },
  { key: 'japan', type: 'website', title: 'Japan Rail Pass guide', url: 'https://www.japan-guide.com/railpass/', site: 'japan-guide.com', description: 'Which pass to buy, where it is valid and whether it pays off.', tags: ['travel', 'japan'], cats: ['Travel'], createdDaysAgo: 63, openedDaysAgo: 63 },
  { key: 'zone2', type: 'note', source: 'Podcast', tools: ['Garmin'], title: 'Zone 2 cardio notes', description: 'Conversational pace, 3 × 45 minutes a week. Track resting heart rate monthly.', tags: ['fitness', 'health'], cats: ['Health and Fitness'], createdDaysAgo: 70, openedDaysAgo: 70 },
  { key: 'blender-city', type: 'video', title: 'City model in Blender', source: 'Instagram', description: 'Reel showing how to build a 3D city from a real map screenshot.', tools: ['Blender'], fields: [['Steps', '1. Screenshot the area from a map  2. Use it as a reference plane in Blender  3. Extrude building footprints  4. Add roads and lighting']], tags: ['3d', 'tutorial'], cats: ['3D Modeling'], createdDaysAgo: 0.1, openedDaysAgo: 0 },
  { key: 'figma-kit', type: 'post', title: 'Free dashboard UI kit thread', source: 'X', description: 'Thread listing free Figma kits for dashboards and admin panels.', tools: ['Figma'], tags: ['ui', 'free'], cats: ['Design'], createdDaysAgo: 8, openedDaysAgo: 8 },
  { key: 'cold-email', type: 'post', title: 'Cold email template that gets recruiter replies', source: 'LinkedIn', description: 'Short template: who you are, one proof point, one specific ask.', tools: ['Hunter.io'], fields: [['Template', 'Hi {name}, I build {thing}. Recently {proof}. Is {team} hiring for {role}?']], tags: ['jobs', 'outreach'], cats: ['Job Opportunities', 'LinkedIn Resources'], createdDaysAgo: 5, openedDaysAgo: 5 },
  { key: 'tldraw', type: 'repo', source: 'GitHub', title: 'tldraw/tldraw', url: 'https://github.com/tldraw/tldraw', site: 'GitHub', description: '', tags: [], cats: [], createdDaysAgo: 0.05, pending: true },
  { key: 'hn', type: 'website', title: 'news.ycombinator.com', url: 'https://news.ycombinator.com', site: 'news.ycombinator.com', description: '', tags: [], cats: [], createdDaysAgo: 0.5, pending: true },
  { key: 'referral', type: 'note', title: 'Ask for a referral for the platform team role', description: 'Send portfolio link and a short note on the graph-editor project.', tags: [], cats: [], createdDaysAgo: 1.2, pending: true },
];

const CONNECTIONS: [string, string, ConnectionType][] = [
  ['xyflow', 'react', 'depends_on'],
  ['side', 'xyflow', 'inspired_by'],
  ['ollama', 'side', 'related_to'],
  ['star', 'roadmap', 'follow_up_to'],
  ['linkedin', 'levels', 'related_to'],
  ['index', 'emergency', 'follow_up_to'],
  ['nvda', 'index', 'alternative_to'],
  ['lisbon', 'japan', 'inspired_by'],
  ['blender-city', 'figma-kit', 'related_to'],
  ['cold-email', 'linkedin', 'follow_up_to'],
];

export function buildSeed() {
  const categories: Category[] = [];
  const byName = new Map<string, Category>();
  STARTER.forEach((group, gi) => {
    const parent: Category = { ...newEntity(ago(90)), name: group.name, parent_id: null, color: group.color, position: gi };
    categories.push(parent);
    byName.set(parent.name, parent);
    group.children.forEach((name, ci) => {
      const child: Category = { ...newEntity(ago(90)), name, parent_id: parent.id, color: group.color, position: ci };
      categories.push(child);
      byName.set(name, child);
    });
  });

  const byKey = new Map<string, Resource>();
  const resources: Resource[] = RESOURCES.map((s) => {
    const r: Resource = {
      ...newEntity(ago(s.createdDaysAgo)),
      type: s.type,
      status: s.pending ? 'pending' : 'approved',
      title: s.title,
      url: s.url ?? null,
      site_name: s.site ?? s.source ?? null,
      source: s.source ?? null,
      description: s.description,
      notes: '',
      tags: s.tags,
      tools: s.tools ?? [],
      fields: (s.fields ?? []).map(([label, value]) => ({ id: uuid(), label, value })),
      category_ids: s.cats.map((c) => byName.get(c)!.id),
      last_opened_at: s.openedDaysAgo === undefined ? null : ago(s.openedDaysAgo).toISOString(),
    };
    byKey.set(s.key, r);
    return r;
  });

  const connections: Connection[] = CONNECTIONS.map(([a, b, type]) => ({
    ...newEntity(ago(1)),
    source_id: byKey.get(a)!.id,
    target_id: byKey.get(b)!.id,
    type,
    label: null,
  }));

  return { categories, resources, connections };
}

/**
 * Soft-deletes every row, so the deletion also reaches other synced devices
 * (clearing the tables would leave nothing to sync).
 */
async function deleteEverything() {
  const now = new Date().toISOString();
  await db.transaction('rw', db.categories, db.resources, db.connections, db.attachments, async () => {
    for (const table of [db.categories, db.resources, db.connections, db.attachments] as const) {
      const live = (await (table as typeof db.resources).toArray()).filter((r) => !r.deleted_at);
      await (table as typeof db.resources).bulkPut(live.map((r) => touch(r, { deleted_at: now })));
    }
  });
}

/** Replaces everything on this device with the sample library. */
export async function resetToSampleData(): Promise<void> {
  await deleteEverything();
  await db.transaction('rw', db.categories, db.resources, db.connections, async () => {
    const seed = buildSeed();
    await db.categories.bulkAdd(seed.categories);
    await db.resources.bulkAdd(seed.resources);
    await db.connections.bulkAdd(seed.connections);
  });
}

/** Same id for a default category on every device, so synced devices share one copy. */
const defaultId = (...names: string[]) => `default:${names.map((n) => n.toLowerCase().replace(/[^a-z0-9]+/g, '-')).join('/')}`;

/**
 * Adds any default category (and default subcategory) that is missing, matched by name.
 * Categories already there, renamed or not, are left alone. Returns how many were added.
 */
export async function addDefaultCategories(): Promise<number> {
  return db.transaction('rw', db.categories, async () => {
    const all = await db.categories.toArray();
    const live = all.filter((c) => !c.deleted_at);
    const byId = new Map(all.map((c) => [c.id, c]));
    const key = (name: string) => name.trim().toLowerCase();
    const added: Category[] = [];
    // A default deleted earlier keeps its id: bring that row back rather than add a twin.
    const make = (id: string, fields: Pick<Category, 'name' | 'parent_id' | 'color' | 'position'>): Category => {
      const old = byId.get(id);
      return old ? touch<Category>(old, { ...fields, deleted_at: null, merged_into: null }) : { ...newEntity(new Date(), id), ...fields };
    };
    let position = live.filter((c) => !c.parent_id).length;
    for (const group of STARTER) {
      let parent = live.find((c) => !c.parent_id && key(c.name) === key(group.name));
      if (!parent) {
        parent = make(defaultId(group.name), { name: group.name, parent_id: null, color: group.color, position: position++ });
        added.push(parent);
      }
      const siblings = live.filter((c) => c.parent_id === parent!.id);
      group.children.forEach((name, i) => {
        if (siblings.some((c) => key(c.name) === key(name))) return;
        added.push(make(defaultId(group.name, name), { name, parent_id: parent!.id, color: parent!.color, position: siblings.length + i }));
      });
    }
    await db.categories.bulkPut(added);
    return added.length;
  });
}

// ── Default categories as Inbox suggestions ─────────────────────────────────

export const isSuggestedId = (id: string) => id.startsWith('default:');

/**
 * Default categories the user doesn't have yet, offered in the Inbox category
 * dropdown. They are not stored: picking one and saving creates it (see
 * ensureCategories). A suggested subcategory of a top-level category the user
 * already has (matched by name) hangs under that real category.
 */
export function suggestedCategories(live: Category[]): Category[] {
  const key = (n: string) => n.trim().toLowerCase();
  const out: Category[] = [];
  const at = new Date(0).toISOString();
  const base = { created_at: at, updated_at: at, deleted_at: null, revision: 0 };
  let position = 1000;
  for (const group of STARTER) {
    const real = live.find((c) => !c.parent_id && key(c.name) === key(group.name));
    const parentId = real?.id ?? defaultId(group.name);
    if (!real) out.push({ ...base, id: parentId, name: group.name, parent_id: null, color: group.color, position: position++ });
    const siblings = real ? live.filter((c) => c.parent_id === real.id) : [];
    group.children.forEach((name, i) => {
      if (siblings.some((c) => key(c.name) === key(name))) return;
      out.push({ ...base, id: defaultId(group.name, name), name, parent_id: parentId, color: real?.color ?? group.color, position: 1000 + i });
    });
  }
  return out;
}

/**
 * Turns picked suggestions into real categories, creating the parent too when
 * needed (or bringing back one deleted earlier). Returns the ids to save, in order.
 */
export async function ensureCategories(ids: string[]): Promise<string[]> {
  if (!ids.some(isSuggestedId)) return ids;
  return db.transaction('rw', db.categories, async () => {
    const all = await db.categories.toArray();
    const live = all.filter((c) => !c.deleted_at);
    const byId = new Map(all.map((c) => [c.id, c]));
    const suggestions = new Map(suggestedCategories(live).map((c) => [c.id, c]));
    const created = new Map<string, Category>();
    const materialize = (id: string): string => {
      const existing = byId.get(id);
      if (existing && !existing.deleted_at) return id;
      if (created.has(id)) return id;
      const s = suggestions.get(id);
      if (!s) return id;
      const parent_id = s.parent_id ? materialize(s.parent_id) : null;
      const siblings = live.filter((c) => c.parent_id === parent_id).length + [...created.values()].filter((c) => c.parent_id === parent_id).length;
      const fields = { name: s.name, parent_id, color: s.color, position: siblings };
      created.set(id, existing ? touch<Category>(existing, { ...fields, deleted_at: null, merged_into: null }) : { ...newEntity(new Date(), id), ...fields });
      return id;
    };
    const out = ids.map(materialize).filter((id) => byId.has(id) || created.has(id));
    await db.categories.bulkPut([...created.values()]);
    return [...new Set(out)];
  });
}

/** Erases every item and category on this device (and, through sync, on the others). */
export async function eraseAllData(): Promise<void> {
  await deleteEverything();
}

/**
 * Removes the example items, and the default categories that hold nothing of the
 * user's: a default category stays while any item of theirs is filed in it or under
 * it, or while it has a subcategory they made. A sample item the user renamed stays.
 * Returns how many items and categories were removed.
 */
export async function removeSampleData(): Promise<{ resources: number; categories: number }> {
  const now = new Date().toISOString();
  const sampleItems = new Set(RESOURCES.map((r) => `${r.title}\u0000${r.url ?? ''}`));
  return db.transaction('rw', db.categories, db.resources, db.connections, async () => {
    const resources = (await db.resources.toArray()).filter((r) => !r.deleted_at);
    const doomed = resources.filter((r) => sampleItems.has(`${r.title}\u0000${r.url ?? ''}`));
    const ids = new Set(doomed.map((r) => r.id));
    await db.resources.bulkPut(doomed.map((r) => touch<Resource>(r, { deleted_at: now })));
    const links = (await db.connections.toArray()).filter((c) => !c.deleted_at && (ids.has(c.source_id) || ids.has(c.target_id)));
    await db.connections.bulkPut(links.map((c) => touch<Connection>(c, { deleted_at: now })));

    // Default categories with nothing of the user's in them.
    const used = new Set(resources.filter((r) => !ids.has(r.id)).flatMap((r) => r.category_ids));
    const cats = (await db.categories.toArray()).filter((c) => !c.deleted_at);
    const byId = new Map(cats.map((c) => [c.id, c]));
    const starter = new Map(STARTER.map((g) => [g.name.toLowerCase(), new Set(g.children.map((n) => n.toLowerCase()))]));
    const isDefault = (c: Category) => {
      if (c.id.startsWith('default:')) return true;
      if (!c.parent_id) return starter.has(c.name.toLowerCase());
      const parent = byId.get(c.parent_id);
      return !!parent && !parent.parent_id && !!starter.get(parent.name.toLowerCase())?.has(c.name.toLowerCase());
    };
    const unused = (c: Category): boolean =>
      isDefault(c) && !used.has(c.id) && cats.filter((x) => x.parent_id === c.id).every(unused);
    const gone = cats.filter(unused);
    await db.categories.bulkPut(gone.map((c) => touch<Category>(c, { deleted_at: now })));
    return { resources: doomed.length, categories: gone.length };
  });
}

const CLEANUP_FLAG = 'ka-cleanup-dummy-v1';

/**
 * Once per device: removes the example items and unused default categories that
 * earlier versions added automatically, keeping everything the user entered.
 */
export async function removeDummyDataOnce(): Promise<void> {
  if (localStorage.getItem(CLEANUP_FLAG)) return;
  await removeSampleData();
  localStorage.setItem(CLEANUP_FLAG, '1');
}
