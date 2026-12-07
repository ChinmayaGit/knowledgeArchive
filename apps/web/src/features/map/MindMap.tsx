import { createContext, memo, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  Background, BackgroundVariant, Handle, MarkerType, MiniMap, Panel, Position, ReactFlow, ReactFlowProvider, useReactFlow,
  type Edge, type Node, type NodeProps,
} from '@xyflow/react';
import { ChevronRight, ChevronsDownUp, ChevronsUpDown, Focus, Maximize, Maximize2, Minimize2, Minus, Network, Plus, Spline, Trash2 } from 'lucide-react';
import { CONNECTION_LABELS } from '@knowledge-archive/shared';
import { Logo } from '../../components/Logo';
import { ResourceIcon } from '../../components/ResourceIcon';
import { EmptyState } from '../../components/ui';
import { CATEGORY_HEX } from '../../lib/colors';
import { cn } from '../../lib/cn';
import { deleteCategory } from '../../lib/repository';
import { confirmDeleteCategory } from '../categories/confirmDelete';
import { buildMapTree, DEFAULT_OPEN, findMatches, layoutMindMap, NONE_KEY, type MapTreeNode, type OpenState } from '../../lib/mindmap';
import { useUI } from '../../lib/store';
import type { Knowledge } from '../../lib/useKnowledge';
import { LENS_ICON } from './MapBar';

type MapData = {
  node: MapTreeNode;
  side: 'left' | 'right' | 'center';
  dimmed: boolean;
  hit: boolean;
  onToggle: (id: string) => void;
};

/**
 * Hovered item, shared through context so hovering re-renders only item nodes.
 * Rebuilding the node list instead would make XYFlow re-measure (and briefly hide)
 * every node, which flickers the hover itself.
 */
const HoverContext = createContext<{ hovered: string | null; setHovered: (id: string | null) => void }>({ hovered: null, setHovered: () => {} });
type MapNode = Node<MapData>;
/** Library data for node actions (delete needs to count what goes with a category). */
const DataContext = createContext<Pick<Knowledge, 'categories' | 'resources'>>({ categories: [], resources: [] });

const HIDDEN = { opacity: 0, width: 1, height: 1, minWidth: 0, minHeight: 0, border: 0 };
const Handles = () => (
  <>
    <Handle id="tl" type="target" position={Position.Left} style={HIDDEN} isConnectable={false} />
    <Handle id="tr" type="target" position={Position.Right} style={HIDDEN} isConnectable={false} />
    <Handle id="sl" type="source" position={Position.Left} style={HIDDEN} isConnectable={false} />
    <Handle id="sr" type="source" position={Position.Right} style={HIDDEN} isConnectable={false} />
  </>
);

const RootNode = memo(function RootNode({ data }: NodeProps<MapNode>) {
  const { node } = data;
  const whole = node.refId === 'root';
  const Icon = node.lens ? LENS_ICON[node.lens] : Network;
  return (
    <div className="flex items-center gap-2.5 rounded-2xl px-4 py-3 text-white shadow-[0_10px_30px_-10px_var(--accent)]" style={{ background: whole ? 'var(--accent)' : CATEGORY_HEX[node.color] }}>
      {whole ? <Logo size={22} /> : <Icon size={18} />}
      <span className="text-[15px] font-semibold whitespace-nowrap">{node.label}</span>
      <span className="rounded-md bg-white/20 px-1.5 text-xs font-medium tabular-nums">{node.count}</span>
      <Handles />
    </div>
  );
});

const GroupNode = memo(function GroupNode({ data }: NodeProps<MapNode>) {
  const { node, dimmed, hit, onToggle, side } = data;
  const color = CATEGORY_HEX[node.color];
  const k = useContext(DataContext);
  const prominent = node.depth === 1;
  const Icon = node.lens && !node.isCategory ? LENS_ICON[node.lens] : null;
  return (
    <div
      onClick={() => node.hasChildren && onToggle(node.id)}
      className={cn(
        'group flex cursor-pointer items-center gap-2 rounded-xl border bg-card py-1.5 pr-1.5 pl-3 whitespace-nowrap shadow-card transition-[opacity,box-shadow]',
        dimmed && 'opacity-30',
        hit && 'ring-2 ring-offset-2 ring-offset-bg',
        node.refId === NONE_KEY && 'border-dashed',
      )}
      style={{ borderColor: `${color}${prominent ? '88' : '44'}`, ...(hit ? { ['--tw-ring-color' as string]: color } : {}) }}
    >
      {Icon ? <Icon size={13} style={{ color }} /> : <span className="size-2 rounded-full" style={{ background: color }} />}
      <span className={cn('max-w-[170px] truncate', prominent ? 'text-sm font-semibold' : 'text-[13px] font-medium')} style={prominent ? { color } : undefined}>
        {node.label}
      </span>
      <span className="rounded-md bg-hover px-1.5 text-[11px] text-muted tabular-nums">{node.count}</span>
      {node.isCategory && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            const { categories, resources } = k;
            if (confirmDeleteCategory(categories, resources, node.refId, node.label)) deleteCategory(node.refId);
          }}
          aria-label={`Delete ${node.label}`}
          title={node.depth > 1 ? 'Delete subcategory' : 'Delete category'}
          className="nodrag grid size-6 place-items-center rounded-md text-subtle transition hover:bg-red-500/10 hover:text-red-500 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
        >
          <Trash2 size={12} />
        </button>
      )}
      {node.hasChildren && (
        <span className="grid size-5 place-items-center rounded-full border" style={{ borderColor: `${color}66`, color, background: node.expanded ? 'transparent' : `${color}22` }} aria-hidden title={node.expanded ? 'Collapse' : 'Expand'}>
          <ChevronRight size={12} strokeWidth={2.5} style={{ transform: `rotate(${(side === 'left' ? 180 : 0) + (node.expanded ? 180 : 0)}deg)` }} />
        </span>
      )}
      <Handles />
    </div>
  );
});

const ResourceNode = memo(function ResourceNode({ data }: NodeProps<MapNode>) {
  const { node, dimmed, hit } = data;
  const { hovered, setHovered } = useContext(HoverContext);
  const twin = hovered === node.refId;
  const color = CATEGORY_HEX[node.color];
  return (
    <div
      onMouseEnter={() => setHovered(node.refId)}
      onMouseLeave={() => setHovered(null)}
      className={cn(
        'flex w-[210px] cursor-pointer items-center gap-2 rounded-lg border border-line bg-card-2 px-2.5 py-1.5 transition-[opacity,box-shadow,border-color] hover:border-line-strong',
        dimmed && 'opacity-30',
        (hit || twin) && 'ring-2 ring-offset-2 ring-offset-bg',
      )}
      style={hit || twin ? { ['--tw-ring-color' as string]: color } : undefined}
      title={node.label}
    >
      <span style={{ color }}><ResourceIcon type={node.resourceType ?? 'note'} size={14} /></span>
      <span className="truncate text-xs">{node.label}</span>
      <Handles />
    </div>
  );
});

// Note: not 'group': that is a built-in XYFlow type with its own fixed size and styling.
const nodeTypes = { root: RootNode, branch: GroupNode, resource: ResourceNode };

type MindMapProps = { k: Knowledge; query: string; className?: string; fullscreenable?: boolean; minimap?: boolean };

const narrow = () => typeof window !== 'undefined' && window.innerWidth < 640;
/** On phones keep labels readable instead of squeezing the whole tree in; users pan and pinch. */
const fitOptions = () => ({ padding: 0.12, maxZoom: 1.1, minZoom: narrow() ? 0.6 : 0.15 });

function MindMapInner({ k, query, className, fullscreenable = true, minimap = false }: MindMapProps) {
  const { mapLens: lens, mapThen: then, mapFocus: focus, theme, openResource, autoZoom, setAutoZoom } = useUI();
  const { fitView, zoomIn, zoomOut, setCenter, getZoom } = useReactFlow();
  /** Box the user just clicked; zoomed to once the layout has settled. */
  const [zoomTo, setZoomTo] = useState<{ id: string } | null>(null);
  const [open, setOpen] = useState<OpenState>(DEFAULT_OPEN);
  const [fullscreen, setFullscreen] = useState(false);
  const [showLinks, setShowLinks] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);

  // New angle, new map: reset which branches are open.
  useEffect(() => { setOpen({ base: 'default', toggled: new Set() }); }, [lens, then, focus]);

  const base = useMemo(() => ({ categories: k.categories, resources: k.resources, lens, then, focus }), [k.categories, k.resources, lens, then, focus]);
  const matches = useMemo(() => findMatches(base, query), [base, query]);
  const searching = query.trim().length > 0;

  const hoverValue = useMemo(() => ({ hovered, setHovered }), [hovered]);
  const onToggle = useCallback((id: string) => {
    setOpen((s) => {
      const toggled = new Set(s.toggled);
      if (toggled.has(id)) toggled.delete(id); else toggled.add(id);
      return { ...s, toggled };
    });
  }, []);

  const tree = useMemo(() => buildMapTree({ ...base, open, forced: searching ? matches.forced : undefined }), [base, open, searching, matches]);

  const placed = useMemo(() => layoutMindMap(tree), [tree]);

  // Nodes change on hover; edges do not, so hovering never rebuilds the edge layer.
  const nodes = useMemo<MapNode[]>(() => placed.nodes.map(({ node, x, y, side }) => {
    const hit = searching && matches.matchedIds.has(node.id);
    return {
      id: node.id,
      type: node.kind === 'group' ? 'branch' : node.kind,
      position: { x, y },
      data: { node, side, dimmed: searching && !hit && node.kind !== 'root', hit, onToggle },
      draggable: node.kind !== 'root',
    };
  }), [placed, searching, matches, onToggle]);

  const edges = useMemo<Edge[]>(() => {
    const colorOf = new Map(placed.nodes.map((p) => [p.node.id, CATEGORY_HEX[p.node.color]]));
    const edges: Edge[] = placed.edges.map((l) => ({
      id: l.id,
      source: l.source,
      target: l.target,
      sourceHandle: l.side === 'right' ? 'sr' : 'sl',
      targetHandle: l.side === 'right' ? 'tl' : 'tr',
      style: { stroke: colorOf.get(l.target), strokeOpacity: searching ? 0.25 : 0.55, strokeWidth: 1.6 },
    }));
    if (showLinks) {
      // Item-to-item connections, drawn between the first visible copy of each item.
      const firstByRef = new Map<string, (typeof placed.nodes)[number]>();
      for (const p of placed.nodes) if (p.node.kind === 'resource' && !firstByRef.has(p.node.refId)) firstByRef.set(p.node.refId, p);
      for (const c of k.connections) {
        const a = firstByRef.get(c.source_id);
        const b = firstByRef.get(c.target_id);
        if (!a || !b) continue;
        const forward = a.x <= b.x;
        edges.push({
          id: `link:${c.id}`,
          source: a.node.id,
          target: b.node.id,
          sourceHandle: forward ? 'sr' : 'sl',
          targetHandle: forward ? 'tl' : 'tr',
          label: CONNECTION_LABELS[c.type],
          labelStyle: { fill: 'var(--muted)', fontSize: 10 },
          labelBgStyle: { fill: 'var(--panel)' },
          labelBgPadding: [4, 2],
          labelBgBorderRadius: 4,
          markerEnd: { type: MarkerType.ArrowClosed, color: 'var(--accent)', width: 14, height: 14 },
          style: { stroke: 'var(--accent)', strokeDasharray: '5 4', strokeWidth: 1.4, strokeOpacity: 0.85 },
        });
      }
    }
    return edges;
  }, [placed, searching, showLinks, k.connections]);

  // fitView is a new function on every render; keep it in a ref so re-framing only
  // happens when the view settings change, not on every hover.
  const fitRef = useRef(fitView);
  fitRef.current = fitView;
  const categoryCount = k.categories.length;
  useEffect(() => {
    const t = setTimeout(() => fitRef.current({ ...fitOptions(), duration: 350 }), 60);
    return () => clearTimeout(t);
  }, [lens, then, focus, query, fullscreen, categoryCount, open.base]);

  // Click-to-zoom. Runs after the click's expand/collapse has re-laid out the map,
  // so an opened branch is framed together with the boxes it just revealed.
  const zoomRef = useRef({ setCenter, getZoom });
  zoomRef.current = { setCenter, getZoom };
  const wrapRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!zoomTo) return;
    const t = setTimeout(() => {
      setZoomTo(null);
      const p = placed.nodes.find((n) => n.node.id === zoomTo.id);
      if (!p) return;
      const { setCenter, getZoom } = zoomRef.current;
      // Frame from the layout itself: boxes that just appeared are not measured yet.
      const ids = new Set([p.node.id, ...(p.node.kind !== 'resource' && p.node.expanded ? p.node.children.map((c) => c.id) : [])]);
      const group = placed.nodes.filter((n) => ids.has(n.node.id));
      if (group.length < 2) {
        setCenter(p.x, p.y, { zoom: Math.max(getZoom(), 1.2), duration: 450 });
        return;
      }
      const HALF_W = 115, HALF_H = 22;
      const minX = Math.min(...group.map((n) => n.x)) - HALF_W, maxX = Math.max(...group.map((n) => n.x)) + HALF_W;
      const minY = Math.min(...group.map((n) => n.y)) - HALF_H, maxY = Math.max(...group.map((n) => n.y)) + HALF_H;
      const box = wrapRef.current?.getBoundingClientRect();
      const fit = box ? Math.min((box.width * 0.85) / (maxX - minX), (box.height * 0.8) / (maxY - minY)) : 1;
      const zoom = Math.min(1.3, Math.max(narrow() ? 0.85 : 0.3, fit));
      setCenter((minX + maxX) / 2, (minY + maxY) / 2, { zoom, duration: 450 });
    }, 60);
    return () => clearTimeout(t);
  }, [zoomTo, placed]);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setFullscreen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen]);

  const fullyOpen = open.base === 'all' && open.toggled.size === 0;

  if (tree.children.length === 0 && !focus) {
    return <div className={className}><EmptyState icon={<Network size={18} />} title="Your map is empty">
      Categories appear here once you save something in them.
      <button onClick={() => useUI.getState().setSheet('inbox')} className="mx-auto mt-3 flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-medium text-white"><Plus size={14} /> Add to Inbox</button>
    </EmptyState></div>;
  }

  const tool = 'grid size-9 place-items-center rounded-lg text-muted transition-colors hover:bg-hover hover:text-fg';
  const linkCount = k.connections.length;

  return (
    <DataContext.Provider value={k}>
    <HoverContext.Provider value={hoverValue}>
    <div ref={wrapRef} className={cn(fullscreen ? 'fixed inset-0 z-40 bg-bg' : cn('relative', className))}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        forceColorMode={theme}
        nodeOrigin={[0.5, 0.5]}
        minZoom={0.15}
        maxZoom={2}
        fitView
        fitViewOptions={fitOptions()}
        nodesConnectable={false}
        elementsSelectable={false}
        zoomOnScroll={fullscreen}
        zoomOnPinch
        panOnScroll={false}
        preventScrolling={fullscreen}
        zoomOnDoubleClick
        proOptions={{ hideAttribution: true }}
        onNodeClick={(_, n) => {
          if (n.type === 'resource') openResource(n.data.node.refId);
          if (autoZoom && n.type !== 'root') setZoomTo({ id: n.id });
        }}
        className="ka-map"
      >
        <Background variant={BackgroundVariant.Dots} gap={22} size={1.2} color="var(--line-strong)" />
        <Panel position="bottom-left" className="!m-3">
          <div className="flex items-center gap-0.5 rounded-xl border border-line bg-panel/90 p-1 shadow-card backdrop-blur">
            <button className={tool} onClick={() => zoomIn({ duration: 200 })} aria-label="Zoom in"><Plus size={16} /></button>
            <button className={tool} onClick={() => zoomOut({ duration: 200 })} aria-label="Zoom out"><Minus size={16} /></button>
            <button className={tool} onClick={() => fitView({ ...fitOptions(), duration: 300 })} aria-label="Fit to screen"><Maximize size={15} /></button>
            <span className="mx-0.5 h-5 w-px bg-line" />
            <button className={tool} onClick={() => setOpen({ base: fullyOpen ? 'none' : 'all', toggled: new Set() })} aria-label={fullyOpen ? 'Collapse all' : 'Expand all'} title={fullyOpen ? 'Collapse all' : 'Expand all'}>
              {fullyOpen ? <ChevronsDownUp size={16} /> : <ChevronsUpDown size={16} />}
            </button>
            <button
              className={cn(tool, showLinks && 'bg-accent-soft text-accent')}
              onClick={() => setShowLinks((s) => !s)}
              aria-pressed={showLinks}
              aria-label={showLinks ? 'Hide links between items' : 'Show links between items'}
              title={`${showLinks ? 'Hide' : 'Show'} links between items (${linkCount})`}
            >
              <Spline size={16} />
            </button>
            {fullscreenable && (
              <button className={tool} onClick={() => setFullscreen((f) => !f)} aria-label={fullscreen ? 'Exit full screen' : 'Full screen'} title={fullscreen ? 'Exit full screen' : 'Full screen'}>
                {fullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
              </button>
            )}
          </div>
        </Panel>
        <Panel position="top-right" className="!m-3">
          <button
            role="switch"
            aria-checked={autoZoom}
            onClick={() => setAutoZoom(!autoZoom)}
            title={autoZoom ? 'Clicking a box zooms to it. Click to turn off.' : 'Turn on to zoom to a box when you click it'}
            className="flex h-8 items-center gap-2 rounded-full border border-line bg-panel/90 pr-1.5 pl-2.5 text-xs text-muted shadow-card backdrop-blur transition-colors hover:text-fg"
          >
            <Focus size={13} className={autoZoom ? 'text-accent' : undefined} />
            Auto zoom
            <span className={cn('relative h-[18px] w-8 rounded-full transition-colors', autoZoom ? 'bg-accent' : 'bg-line-strong')}>
              <span className={cn('absolute top-0.5 size-3.5 rounded-full bg-white shadow transition-[left]', autoZoom ? 'left-4' : 'left-0.5')} />
            </span>
          </button>
        </Panel>
        {(searching || showLinks) && (
          <Panel position="top-center" className="!mt-3">
            <span className="rounded-full border border-line bg-panel/90 px-3 py-1 text-xs text-muted backdrop-blur">
              {searching
                ? matches.matchedIds.size ? `${matches.matchedIds.size} match${matches.matchedIds.size === 1 ? '' : 'es'} for “${query.trim()}”` : `No matches for “${query.trim()}”`
                : 'Dashed arrows show how items connect. Expand branches to see more.'}
            </span>
          </Panel>
        )}
        {(minimap || fullscreen) && (
          <MiniMap
            pannable
            zoomable
            className="!hidden !rounded-xl !border !border-line !bg-panel lg:!block"
            maskColor="color-mix(in srgb, var(--bg) 70%, transparent)"
            nodeColor={(n) => (n.type === 'root' ? 'var(--accent)' : CATEGORY_HEX[(n.data as MapData).node.color])}
            nodeBorderRadius={6}
            style={{ width: 150, height: 100 }}
          />
        )}
      </ReactFlow>
    </div>
    </HoverContext.Provider>
    </DataContext.Provider>
  );
}

export function MindMap(props: MindMapProps) {
  return (
    <ReactFlowProvider>
      <MindMapInner {...props} />
    </ReactFlowProvider>
  );
}
