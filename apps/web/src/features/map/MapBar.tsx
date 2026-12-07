import { useMemo } from 'react';
import { AtSign, FolderTree, Hash, Search, Shapes, Wrench, X, type LucideIcon } from 'lucide-react';
import { CATEGORY_HEX } from '../../lib/colors';
import { cn } from '../../lib/cn';
import { LENSES, lensGroups, valuesOf, type Lens } from '../../lib/mindmap';
import { useUI } from '../../lib/store';
import type { Knowledge } from '../../lib/useKnowledge';

export const LENS_ICON: Record<Lens, LucideIcon> = { category: FolderTree, type: Shapes, source: AtSign, tool: Wrench, tag: Hash };

/**
 * Controls for the map: what to group by (and then by), a search,
 * and chips to put one group at the centre. Categories are added on the Categories page.
 */
export function MapBar({ k, query, onQuery }: { k: Knowledge; query: string; onQuery: (q: string) => void }) {
  const { mapLens, mapThen, mapFocus, setMapLens, setMapThen, setMapFocus } = useUI();
  const groups = useMemo(() => lensGroups(k.categories, k.resources, mapLens), [k.categories, k.resources, mapLens]);
  // Items that actually appear on the map for this grouping (they have a value for it).
  const onMap = useMemo(() => k.approved.filter((r) => valuesOf(r, mapLens, k.rootOf).length > 0).length, [k.approved, k.rootOf, mapLens]);
  const q = query.trim().toLowerCase();
  const chips = groups.filter((g) => !q || g.label.toLowerCase().includes(q) || g.key === mapFocus).slice(0, 24);

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-subtle">Map by</span>
        <div role="radiogroup" aria-label="Map by" className="-mx-1 flex max-w-full overflow-x-auto px-1 [scrollbar-width:none]">
          <div className="flex rounded-xl border border-line bg-card p-0.5">
            {LENSES.map((l) => {
              const Icon = LENS_ICON[l.id];
              const on = mapLens === l.id;
              return (
                <button key={l.id} role="radio" aria-checked={on} onClick={() => setMapLens(l.id)} className={cn('flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] whitespace-nowrap transition-colors', on ? 'bg-accent text-white' : 'text-muted hover:text-fg')}>
                  <Icon size={14} /> {l.label}
                </button>
              );
            })}
          </div>
        </div>
        <label className="flex items-center gap-1.5 text-xs text-subtle">
          then
          <select
            value={mapThen ?? ''}
            onChange={(e) => setMapThen((e.target.value || null) as Lens | null)}
            aria-label="Then group by"
            className="h-8 rounded-lg border border-line bg-card px-2 text-[13px] text-fg focus:border-line-strong focus:outline-none"
          >
            <option value="">nothing</option>
            {LENSES.filter((l) => l.id !== mapLens).map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </select>
        </label>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative sm:w-60 sm:shrink-0">
          <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-subtle" />
          <input value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Search the map…" aria-label="Search the map" className="h-9 w-full rounded-xl border border-line bg-card pr-8 pl-9 text-sm placeholder:text-subtle focus:border-line-strong focus:outline-none" />
          {query && <button onClick={() => onQuery('')} aria-label="Clear search" className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-subtle hover:text-fg"><X size={14} /></button>}
        </div>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <div className="-mx-1 flex min-w-0 flex-1 gap-1.5 overflow-x-auto px-1 py-0.5 [scrollbar-width:none]">
            <Chip active={!mapFocus} onClick={() => setMapFocus(null)} label="All" count={onMap} />
            {chips.map((g) => (
              <Chip key={g.key} active={mapFocus === g.key} onClick={() => setMapFocus(mapFocus === g.key ? null : g.key)} label={g.label} count={g.count} color={CATEGORY_HEX[g.color]} />
            ))}
            {mapLens === 'category' && mapFocus && !groups.some((g) => g.key === mapFocus) && k.categoryById.get(mapFocus) && (
              <Chip active onClick={() => setMapFocus(null)} label={k.categoryById.get(mapFocus)!.name} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Chip({ active, onClick, label, count, color }: { active: boolean; onClick: () => void; label: string; count?: number; color?: string }) {
  return (
    <button onClick={onClick} aria-pressed={active} className={cn('inline-flex h-9 shrink-0 items-center gap-2 rounded-xl border px-3 text-sm whitespace-nowrap transition-colors', active ? 'border-transparent bg-fg text-bg' : 'border-line bg-card text-muted hover:border-line-strong hover:text-fg')}>
      {color && <span className="size-2 rounded-full" style={{ background: color }} />}
      {label}
      {count !== undefined && <span className={cn('text-xs tabular-nums', active ? 'opacity-60' : 'text-subtle')}>{count}</span>}
    </button>
  );
}
