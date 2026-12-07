import { describe, expect, it } from 'vitest';
import { buildMapTree, DEFAULT_OPEN, findMatches, layoutMindMap, lensGroups, NONE_KEY, ROOT_ID, ROW_HEIGHT, type Lens, type MapTreeNode } from './mindmap';
import { buildSeed } from './seed';

const seed = buildSeed();
const all = (n: MapTreeNode): MapTreeNode[] => [n, ...n.children.flatMap(all)];
const tech = seed.categories.find((c) => c.name === 'Technology')!;
const build = (lens: Lens, then: Lens | null = null, focus: string | null = null, open = DEFAULT_OPEN) =>
  buildMapTree({ ...seed, lens, then, focus, open });
const allOpen = { base: 'all' as const, toggled: new Set<string>() };

describe('category lens', () => {
  it('whole library: top categories open, subcategories closed', () => {
    const tree = build('category');
    expect(tree.id).toBe(ROOT_ID);
    expect(tree.children.map((c) => c.label)).toEqual(['Technology', 'Career', 'Finance', 'Personal', 'Lifestyle', 'Creative']);
    expect(all(tree).some((n) => n.kind === 'resource')).toBe(false);
  });

  it('focus on a category shows subcategories and their items', () => {
    const tree = build('category', null, tech.id);
    expect(tree.kind).toBe('root');
    expect(tree.label).toBe('Technology');
    expect(all(tree).some((n) => n.label === 'React — Learn the fundamentals')).toBe(true);
  });

  it('a multi-category item appears in each branch with unique node ids', () => {
    const nodes = all(build('category', null, tech.id));
    expect(nodes.filter((n) => n.label === 'xyflow/xyflow')).toHaveLength(2);
    expect(new Set(nodes.map((n) => n.id)).size).toBe(nodes.length);
  });

  it('shows only categories that have items, and no Uncategorized branch', () => {
    const nodes = all(build('category', null, null, allOpen));
    const shown = new Set(nodes.filter((n) => n.isCategory).map((n) => n.refId));
    expect(shown.has(seed.categories.find((c) => c.name === 'Electronics')!.id)).toBe(false);
    expect(shown.has(seed.categories.find((c) => c.name === 'Cars')!.id)).toBe(true);
    expect(nodes.some((n) => n.refId === NONE_KEY)).toBe(false);
  });

  it('never shows pending items', () => {
    expect(all(build('category', null, null, allOpen)).some((n) => n.label === 'tldraw/tldraw')).toBe(false);
  });
});

describe('other lenses intertwine', () => {
  it('tool lens groups by tool, items keep their category colour', () => {
    const tree = build('tool', null, null, allOpen);
    const blender = tree.children.find((c) => c.label === 'Blender')!;
    expect(blender.children.map((c) => c.label)).toEqual(['City model in Blender']);
    expect(blender.children[0].color).toBe('cyan');
  });

  it('never shows "No tool / No source / No tag" boxes, at any level', () => {
    for (const lens of ['type', 'source', 'tool', 'tag'] as Lens[]) {
      for (const then of [null, 'category', 'source', 'tool', 'tag'] as (Lens | null)[]) {
        if (then === lens) continue;
        const tree = build(lens, then, null, allOpen);
        expect(all(tree).some((n) => n.refId === NONE_KEY || /^No /.test(n.label))).toBe(false);
      }
    }
  });

  it('root counts only items that are on the map for the lens', () => {
    const withSource = seed.resources.filter((r) => r.status === 'approved' && r.source).length;
    expect(build('source', null, null, allOpen).count).toBe(withSource);
  });

  it('tool → category nests categories under each tool', () => {
    const tree = build('tool', 'category', null, allOpen);
    const react = tree.children.find((c) => c.label === 'React')!;
    expect(react.children.every((c) => c.kind === 'group' && c.isCategory)).toBe(true);
    expect(react.children.map((c) => c.label)).toContain('Technology');
  });

  it('category → source splits items in each category by source', () => {
    const tree = build('category', 'source', null, allOpen);
    const creative = tree.children.find((c) => c.label === 'Creative')!;
    const modeling = creative.children.find((c) => c.label === '3D Modeling')!;
    expect(modeling.children.map((c) => c.label)).toEqual(['Instagram']);
  });

  it('focus on a source value', () => {
    const tree = build('source', null, 'instagram');
    expect(tree.label).toBe('Instagram');
    expect(tree.children.map((c) => c.label)).toContain('City model in Blender');
  });

  it('lens chips list groups with counts', () => {
    const tools = lensGroups(seed.categories, seed.resources, 'tool');
    expect(tools[0]).toMatchObject({ label: 'React', count: 3 });
  });
});

describe('layoutMindMap', () => {
  it('splits branches to both sides without overlapping rows', () => {
    const { nodes, edges } = layoutMindMap(build('category'));
    expect(edges).toHaveLength(nodes.length - 1);
    expect(new Set(nodes.filter((n) => n.depth === 1).map((n) => n.side))).toEqual(new Set(['left', 'right']));
    for (const side of ['left', 'right'] as const) {
      const ys = nodes.filter((n) => n.side === side && n.node.children.length === 0).map((n) => n.y).sort((a, b) => a - b);
      for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBeGreaterThanOrEqual(ROW_HEIGHT);
    }
  });
});

describe('findMatches', () => {
  it('finds items by tool or custom field and opens the path to them', () => {
    const input = { ...seed, lens: 'category' as const, then: null, focus: null };
    const { matchedIds, forced } = findMatches(input, 'extrude');
    expect(matchedIds.size).toBe(1);
    const tree = buildMapTree({ ...input, open: DEFAULT_OPEN, forced });
    expect(all(tree).some((n) => matchedIds.has(n.id))).toBe(true);
  });
  it('returns nothing for an empty query', () => {
    expect(findMatches({ ...seed, lens: 'tool', then: null, focus: null }, ' ').matchedIds.size).toBe(0);
  });
});
