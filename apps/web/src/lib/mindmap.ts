import { CATEGORY_COLORS, typeLabel, type Category, type CategoryColor, type Resource, type ResourceType } from '@knowledge-archive/shared';

/**
 * Mind map engine. The same items can be mapped through different lenses
 * (category, type, source, tool, tag), and two lenses can be combined:
 * "Tool → Category" shows Blender, then the categories its items live in.
 * An item that belongs to several groups appears in each, so the views intertwine
 * without duplicating data. Pure functions: no React, no DOM.
 */

export type Lens = 'category' | 'type' | 'source' | 'tool' | 'tag';

export const LENSES: { id: Lens; label: string; none: string }[] = [
  { id: 'category', label: 'Category', none: 'Uncategorized' },
  { id: 'type', label: 'Type', none: 'No type' },
  { id: 'source', label: 'Source', none: 'No source' },
  { id: 'tool', label: 'Tool', none: 'No tool' },
  { id: 'tag', label: 'Tag', none: 'No tag' },
];

export const ROOT_ID = 'root';
export const NONE_KEY = '__none__';

export interface MapTreeNode {
  /** Unique per map node (path based). An item in two groups gets two map nodes. */
  id: string;
  kind: 'root' | 'group' | 'resource';
  /** Lens that produced this group. */
  lens?: Lens;
  /** Category id, group value key, or resource id. */
  refId: string;
  label: string;
  color: CategoryColor;
  count: number;
  resourceType?: ResourceType;
  /** True for real categories (they can take subcategories). */
  isCategory: boolean;
  hasChildren: boolean;
  expanded: boolean;
  depth: number;
  children: MapTreeNode[];
  path: string[];
  /** Lower-cased text used by map search. */
  haystack: string;
}

export interface OpenState {
  /** default: root and first ring open; all: everything; none: only root. */
  base: 'default' | 'all' | 'none';
  /** Nodes the user flipped from the base state. */
  toggled: Set<string>;
}

export const DEFAULT_OPEN: OpenState = { base: 'default', toggled: new Set() };

export function isOpen(state: OpenState, id: string, depth: number, forced?: Set<string>): boolean {
  if (depth === 0 || forced?.has(id)) return true;
  const base = state.base === 'all' || (state.base === 'default' && depth <= 1);
  return base !== state.toggled.has(id);
}

export interface BuildInput {
  categories: Category[];
  resources: Resource[];
  lens: Lens;
  /** Optional second grouping under each group. */
  then: Lens | null;
  /** Group at the centre: category id or value key. null = whole library. */
  focus: string | null;
  open: OpenState;
  forced?: Set<string>;
}

interface GroupValue { key: string; label: string }

const PALETTE = CATEGORY_COLORS.filter((c) => c !== 'slate');
export function colorForKey(key: string): CategoryColor {
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

/** The groups an item belongs to under a lens (categories: top-level ancestors). */
export function valuesOf(r: Resource, lens: Lens, rootOf: (id: string) => Category | undefined): GroupValue[] {
  switch (lens) {
    case 'type': return r.type?.trim() ? [{ key: r.type.toLowerCase(), label: typeLabel(r.type) }] : [];
    case 'source': return r.source?.trim() ? [{ key: r.source.toLowerCase(), label: r.source }] : [];
    case 'tool': return uniqueValues((r.tools ?? []).map((t) => ({ key: t.toLowerCase(), label: t })));
    case 'tag': return uniqueValues(r.tags.map((t) => ({ key: t.toLowerCase(), label: `#${t}` })));
    case 'category': return uniqueValues(r.category_ids.map(rootOf).filter((c): c is Category => !!c).map((c) => ({ key: c.id, label: c.name })));
  }
}

function uniqueValues(vs: GroupValue[]): GroupValue[] {
  const seen = new Set<string>();
  return vs.filter((v) => (seen.has(v.key) ? false : (seen.add(v.key), true)));
}

function bucket(items: Resource[], lens: Lens, rootOf: (id: string) => Category | undefined) {
  const groups = new Map<string, { value: GroupValue; items: Resource[] }>();
  const none: Resource[] = [];
  for (const r of items) {
    const vs = valuesOf(r, lens, rootOf);
    if (!vs.length) none.push(r);
    for (const v of vs) {
      const g = groups.get(v.key) ?? { value: v, items: [] };
      g.items.push(r);
      groups.set(v.key, g);
    }
  }
  const sorted = [...groups.values()].sort((a, b) => b.items.length - a.items.length || a.value.label.localeCompare(b.value.label));
  return { sorted, none };
}

export function buildMapTree(input: BuildInput): MapTreeNode {
  const { lens, then, focus, open, forced } = input;
  const live = input.categories.filter((c) => !c.deleted_at);
  const approved = input.resources.filter((r) => !r.deleted_at && r.status === 'approved');
  const byId = new Map(live.map((c) => [c.id, c]));
  const rootOf = (id: string) => { let c = byId.get(id); while (c?.parent_id) c = byId.get(c.parent_id); return c; };
  const childrenOf = new Map<string | null, Category[]>();
  for (const c of live) childrenOf.set(c.parent_id, [...(childrenOf.get(c.parent_id) ?? []), c]);
  for (const list of childrenOf.values()) list.sort((a, b) => a.position - b.position || a.name.localeCompare(b.name));
  const subtreeIds = (id: string) => {
    const out = new Set([id]);
    const stack = [id];
    while (stack.length) for (const c of childrenOf.get(stack.pop()!) ?? []) { out.add(c.id); stack.push(c.id); }
    return out;
  };
  const inSubtree = (id: string) => { const ids = subtreeIds(id); return approved.filter((r) => r.category_ids.some((c) => ids.has(c))); };
  const itemColor = (r: Resource): CategoryColor => r.category_ids.map(rootOf).find(Boolean)?.color ?? 'slate';
  const child = (parentId: string, key: string) => `${parentId}/${key}`;

  const itemNode = (r: Resource, parentPath: string[], depth: number): MapTreeNode => {
    const id = child(parentPath.at(-1)!, r.id);
    return {
      id, kind: 'resource', refId: r.id, label: r.title, color: itemColor(r), count: 0, resourceType: r.type,
      isCategory: false, hasChildren: false, expanded: false, depth, children: [], path: [...parentPath, id],
      haystack: [r.title, r.description, r.source ?? '', ...r.tags, ...(r.tools ?? []), typeLabel(r.type), ...(r.fields ?? []).map((f) => f.value)].join(' ').toLowerCase(),
    };
  };

  const group = (
    o: { id: string; lens: Lens; refId: string; label: string; color: CategoryColor; isCategory: boolean; count: number; hasChildren: boolean },
    parentPath: string[], depth: number, buildChildren: (path: string[], depth: number) => MapTreeNode[],
  ): MapTreeNode => {
    const path = [...parentPath, o.id];
    const expanded = o.hasChildren && isOpen(open, o.id, depth, forced);
    return {
      ...o, kind: depth === 0 ? 'root' : 'group', depth, path, expanded,
      children: expanded ? buildChildren(path, depth + 1) : [],
      haystack: o.label.toLowerCase(),
    };
  };

  /** Items directly under a group, optionally split by the second lens. */
  const leafItems = (items: Resource[], path: string[], depth: number, by: Lens | null): MapTreeNode[] => {
    if (!by) return items.map((r) => itemNode(r, path, depth));
    const { sorted, none } = bucket(items, by, rootOf);
    const parentId = path.at(-1)!;
    const groups = sorted.map(({ value, items: its }) => {
      const cat = by === 'category' ? byId.get(value.key) : undefined;
      return group(
        { id: child(parentId, `${by}:${value.key}`), lens: by, refId: value.key, label: value.label, color: cat?.color ?? colorForKey(value.key), isCategory: !!cat, count: its.length, hasChildren: true },
        path, depth, (p, d) => its.map((r) => itemNode(r, p, d)),
      );
    });
    // Items with no value for the second grouping go straight under the parent,
    // instead of into a "No tool" / "No source" box.
    return [...groups, ...none.map((r) => itemNode(r, path, depth))];
  };

  const secondLens = then && then !== lens ? then : null;

  // A category shows on the map only once something is saved in it (or under it).
  const hasItems = (c: Category) => inSubtree(c.id).length > 0;
  const categoryGroup = (c: Category, id: string, parentPath: string[], depth: number): MapTreeNode => {
    const subs = (childrenOf.get(c.id) ?? []).filter(hasItems);
    const direct = approved.filter((r) => r.category_ids.includes(c.id));
    return group(
      { id, lens: 'category', refId: c.id, label: c.name, color: rootOf(c.id)?.color ?? c.color, isCategory: true, count: inSubtree(c.id).length, hasChildren: subs.length + direct.length > 0 },
      parentPath, depth,
      (path, d) => [
        ...subs.map((s) => categoryGroup(s, child(id, s.id), path, d)),
        ...leafItems(direct, path, d, secondLens === 'category' ? null : secondLens),
      ],
    );
  };

  const valueGroup = (value: GroupValue, items: Resource[], id: string, parentPath: string[], depth: number): MapTreeNode =>
    group(
      { id, lens, refId: value.key, label: value.label, color: colorForKey(value.key), isCategory: false, count: items.length, hasChildren: items.length > 0 },
      parentPath, depth, (path, d) => leafItems(items, path, d, secondLens),
    );

  // Focused: one group at the centre.
  if (focus) {
    if (lens === 'category') {
      const c = byId.get(focus);
      if (c) return categoryGroup(c, ROOT_ID, [], 0);
    } else {
      const { sorted } = bucket(approved, lens, rootOf);
      const hit = sorted.find((g) => g.value.key === focus);
      if (hit) return valueGroup(hit.value, hit.items, ROOT_ID, [], 0);
    }
  }

  // Whole library.
  const rootPath = [ROOT_ID];
  let children: MapTreeNode[];
  if (lens === 'category') {
    children = (childrenOf.get(null) ?? []).filter(hasItems).map((c) => categoryGroup(c, child(ROOT_ID, c.id), rootPath, 1));
  } else {
    const { sorted } = bucket(approved, lens, rootOf);
    children = sorted.map((g) => valueGroup(g.value, g.items, child(ROOT_ID, g.value.key), rootPath, 1));
  }
  return {
    id: ROOT_ID, kind: 'root', refId: ROOT_ID, label: 'My Knowledge', color: 'blue',
    // Only what is on the map: items with a value for this lens.
    count: approved.filter((r) => valuesOf(r, lens, rootOf).length > 0).length, isCategory: false,
    hasChildren: children.length > 0, expanded: true, depth: 0, children, path: rootPath, haystack: '',
  };
}

/** Chips for the map bar: the top-level groups of a lens, with counts. */
export function lensGroups(categories: Category[], resources: Resource[], lens: Lens) {
  const live = categories.filter((c) => !c.deleted_at);
  const byId = new Map(live.map((c) => [c.id, c]));
  const rootOf = (id: string) => { let c = byId.get(id); while (c?.parent_id) c = byId.get(c.parent_id); return c; };
  const approved = resources.filter((r) => !r.deleted_at && r.status === 'approved');
  if (lens === 'category') {
    return live.filter((c) => !c.parent_id).sort((a, b) => a.position - b.position).map((c) => ({
      key: c.id, label: c.name, color: c.color, count: approved.filter((r) => r.category_ids.some((id) => rootOf(id)?.id === c.id)).length,
    })).filter((g) => g.count > 0);
  }
  return bucket(approved, lens, rootOf).sorted.map((g) => ({ key: g.value.key, label: g.value.label, color: colorForKey(g.value.key), count: g.items.length }));
}

export type Side = 'left' | 'right' | 'center';
export interface PlacedNode { node: MapTreeNode; x: number; y: number; side: Side; depth: number }
export interface PlacedEdge { id: string; source: string; target: string; side: 'left' | 'right' }

export const COLUMN_WIDTH = 250;
export const ROW_HEIGHT = 50;

const leaves = (n: MapTreeNode): number => (n.children.length ? n.children.reduce((s, c) => s + leaves(c), 0) : 1);

/** Whimsical-style layout: branches split left and right of the root, balanced by size. */
export function layoutMindMap(root: MapTreeNode): { nodes: PlacedNode[]; edges: PlacedEdge[] } {
  const nodes: PlacedNode[] = [{ node: root, x: 0, y: 0, side: 'center', depth: 0 }];
  const edges: PlacedEdge[] = [];
  const total = root.children.reduce((s, c) => s + leaves(c), 0);
  const right: MapTreeNode[] = [];
  const left: MapTreeNode[] = [];
  let acc = 0;
  for (const c of root.children) {
    if (left.length === 0 && (right.length === 0 || acc + leaves(c) / 2 <= total / 2)) { right.push(c); acc += leaves(c); } else left.push(c);
  }
  const placeSide = (branches: MapTreeNode[], side: 'left' | 'right') => {
    const dir = side === 'right' ? 1 : -1;
    let cursor = -(branches.reduce((s, c) => s + leaves(c), 0) * ROW_HEIGHT) / 2 + ROW_HEIGHT / 2;
    const place = (n: MapTreeNode, depth: number, parentId: string): number => {
      let y: number;
      if (n.children.length === 0) { y = cursor; cursor += ROW_HEIGHT; } else {
        const ys = n.children.map((c) => place(c, depth + 1, n.id));
        y = (ys[0] + ys[ys.length - 1]) / 2;
      }
      nodes.push({ node: n, x: dir * depth * COLUMN_WIDTH, y, side, depth });
      edges.push({ id: `${parentId}->${n.id}`, source: parentId, target: n.id, side });
      return y;
    };
    for (const b of branches) place(b, 1, root.id);
  };
  placeSide(right, 'right');
  placeSide(left, 'left');
  return { nodes, edges };
}

/** Map nodes matching a query, plus the branches to force open so they show. */
export function findMatches(input: Omit<BuildInput, 'open' | 'forced'>, query: string) {
  const q = query.trim().toLowerCase();
  const matchedIds = new Set<string>();
  const forced = new Set<string>();
  if (!q) return { matchedIds, forced };
  const full = buildMapTree({ ...input, open: { base: 'all', toggled: new Set() } });
  const walk = (n: MapTreeNode) => {
    if (n.depth > 0 && n.haystack.includes(q)) {
      matchedIds.add(n.id);
      n.path.slice(0, -1).forEach((p) => forced.add(p));
    }
    n.children.forEach(walk);
  };
  walk(full);
  return { matchedIds, forced };
}
