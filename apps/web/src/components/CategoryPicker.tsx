import { useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Plus, Search, X } from 'lucide-react';
import type { Category } from '@knowledge-archive/shared';
import { ensureCategories, isSuggestedId, suggestedCategories } from '../lib/seed';
import { CATEGORY_HEX } from '../lib/colors';
import { cn } from '../lib/cn';
import { useUI } from '../lib/store';
import type { Knowledge } from '../lib/useKnowledge';

export function categoryPath(k: Knowledge, id: string): string {
  const c = k.categoryById.get(id);
  if (!c) return '';
  return c.parent_id ? `${categoryPath(k, c.parent_id)} › ${c.name}` : c.name;
}

type Option =
  | { kind: 'category'; c: Category; subs: number; parent: string | null }
  | { kind: 'self'; c: Category };

/**
 * Category multi-select that works like nested menus: the list starts with the top-level
 * categories; picking one that has subcategories opens a dropdown of them (with
 * "All of <name>" to file it under the category itself). Typing searches every level.
 * + creates a category, or a subcategory when one is open.
 */
export function CategoryPicker({ k, value, onChange, suggestDefaults = false }: {
  k: Knowledge;
  value: string[];
  onChange: (ids: string[]) => void;
  /** Also offer the default categories the user doesn't have yet (Inbox only). Picked ones are created on save. */
  suggestDefaults?: boolean;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  /** Category whose subcategories are showing; null = top level. */
  const [drill, setDrill] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // Pending close from a blur; cancelled if focus comes back first (avoids a stale close).
  const closeTimer = useRef<number | undefined>(undefined);
  const openAddCategory = useUI((s) => s.openAddCategory);

  // The user's categories, plus default suggestions when asked for.
  const categories = useMemo(() => (suggestDefaults ? [...k.categories, ...suggestedCategories(k.categories)] : k.categories), [k.categories, suggestDefaults]);
  const byId = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const rootOf = (id: string) => { let c = byId.get(id); while (c?.parent_id) c = byId.get(c.parent_id); return c; };
  const suggested = (c: Category) => isSuggestedId(c.id) && !k.categoryById.has(c.id);

  const subsOf = useMemo(() => {
    const m = new Map<string | null, Category[]>();
    for (const c of categories) m.set(c.parent_id, [...(m.get(c.parent_id) ?? []), c]);
    for (const list of m.values()) list.sort((a, b) => a.position - b.position || a.name.localeCompare(b.name));
    return m;
  }, [categories]);
  const drilled = drill ? byId.get(drill) : undefined;
  const q = query.trim().toLowerCase();

  const options = useMemo<Option[]>(() => {
    const asOption = (c: Category): Option => ({
      kind: 'category', c, subs: subsOf.get(c.id)?.length ?? 0,
      parent: c.parent_id ? byId.get(c.parent_id)?.name ?? null : null,
    });
    if (q) {
      // Search every level, but only inside the open category if there is one.
      const inScope = drill ? (c: Category) => { let x: Category | undefined = c; while (x) { if (x.parent_id === drill) return true; x = x.parent_id ? byId.get(x.parent_id) : undefined; } return false; } : () => true;
      return categories
        .filter((c) => inScope(c) && c.name.toLowerCase().includes(q))
        .sort((a, b) => Number(!!a.parent_id) - Number(!!b.parent_id) || a.name.localeCompare(b.name))
        .slice(0, 40)
        .map(asOption);
    }
    const list = (subsOf.get(drill) ?? []).map(asOption);
    return drilled ? [{ kind: 'self', c: drilled }, ...list] : list;
  }, [q, drill, drilled, subsOf, categories, byId]);

  const reset = () => { setQuery(''); setActive(0); setDrill(null); };
  const toggle = (id: string) => {
    onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);
    reset();
    setOpen(false);
  };
  const choose = (o: Option) => {
    if (o.kind === 'category' && o.subs > 0) { setDrill(o.c.id); setQuery(''); setActive(0); inputRef.current?.focus(); return; }
    toggle(o.c.id);
  };
  const create = async () => {
    setOpen(false);
    const name = query.trim();
    reset();
    // A new subcategory under a suggested default needs that default to exist first.
    const parentId = drill && isSuggestedId(drill) ? (await ensureCategories([drill]))[0] ?? null : drill;
    openAddCategory({ parentId, name, onCreated: (id) => onChange([...value, id]) });
  };
  const back = () => { setDrill(drilled?.parent_id ?? null); setQuery(''); setActive(0); inputRef.current?.focus(); };

  const dot = (c: Category) => CATEGORY_HEX[rootOf(c.id)?.color ?? c.color];
  const row = (i: number) => cn('flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm', i === active && 'bg-hover');
  const keep = (e: React.MouseEvent) => e.preventDefault();

  return (
    <div className="space-y-2">
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((id) => {
            const c = byId.get(id);
            if (!c) return null;
            const color = CATEGORY_HEX[rootOf(id)?.color ?? c.color];
            return (
              <span key={id} title={k.categoryById.has(id) ? categoryPath(k, id) : c.name} className="inline-flex items-center gap-1 rounded-md py-0.5 pr-1 pl-2 text-xs font-medium" style={{ color, background: `${color}1f` }}>
                {c.name}
                <button type="button" onClick={() => onChange(value.filter((v) => v !== id))} aria-label={`Remove ${c.name}`} className="rounded p-0.5 hover:bg-black/10"><X size={12} /></button>
              </span>
            );
          })}
        </div>
      )}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-subtle" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => { setQuery(e.target.value); setOpen(true); setActive(0); }}
            onClick={() => setOpen(true)}
            onFocus={() => { window.clearTimeout(closeTimer.current); setOpen(true); }}
            onBlur={() => { closeTimer.current = window.setTimeout(() => { setOpen(false); setDrill(null); }, 150); }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, options.length)); }
              if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
              if (e.key === 'ArrowLeft' && drill && !query) { e.preventDefault(); back(); }
              if (e.key === 'Backspace' && drill && !query) { e.preventDefault(); back(); }
              if (e.key === 'Enter') {
                e.preventDefault();
                if (options[active]) choose(options[active]);
                else if (query.trim()) create();
              }
              if (e.key === 'Escape') { setOpen(false); setDrill(null); }
            }}
            placeholder={drilled ? `Search in ${drilled.name}…` : 'Search categories…'}
            aria-label="Search categories"
            aria-expanded={open}
            className="h-9 w-full rounded-lg border border-line bg-card pr-3 pl-9 text-sm placeholder:text-subtle focus:border-line-strong focus:outline-none"
          />
          {open && (
            <div role="listbox" aria-label={drilled ? `${drilled.name} subcategories` : 'Categories'} className="animate-fade-up absolute inset-x-0 top-10 z-30 max-h-72 overflow-y-auto rounded-xl border border-line-strong bg-card-2 p-1 shadow-2xl">
              {drilled && (
                <button type="button" onMouseDown={keep} onClick={back} aria-label="Back" className="mb-1 flex w-full items-center gap-1.5 border-b border-line px-2 pt-1 pb-2 text-left text-xs font-medium text-muted hover:text-fg">
                  <ChevronLeft size={14} />
                  <span className="size-2 rounded-full" style={{ background: dot(drilled) }} />
                  {drilled.name}
                </button>
              )}
              {options.map((o, i) => {
                const selected = value.includes(o.c.id);
                const opens = o.kind === 'category' && o.subs > 0;
                return (
                  <button
                    key={`${o.kind}:${o.c.id}`}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onMouseDown={keep}
                    onClick={() => choose(o)}
                    onMouseEnter={() => setActive(i)}
                    className={row(i)}
                  >
                    <span className="size-2 shrink-0 rounded-full" style={{ background: dot(o.c) }} />
                    <span className="truncate">{o.kind === 'self' ? `All of ${o.c.name}` : o.c.name}</span>
                    {o.kind === 'category' && suggested(o.c) && <span className="shrink-0 rounded bg-hover px-1.5 text-[10px] text-subtle">default</span>}
                    {o.kind === 'category' && q && o.parent && <span className="truncate text-xs text-subtle">in {o.parent}</span>}
                    <span className="ml-auto flex shrink-0 items-center gap-1.5 text-xs text-subtle">
                      {selected && <Check size={14} className="text-accent" />}
                      {opens && <>{o.subs}<ChevronRight size={14} /></>}
                    </span>
                  </button>
                );
              })}
              {q && options.length === 0 && <p className="px-2.5 py-1.5 text-xs text-subtle">No match{drilled ? ` in ${drilled.name}` : ''}.</p>}
              <button
                type="button"
                onMouseDown={keep}
                onClick={create}
                onMouseEnter={() => setActive(options.length)}
                className={cn(row(options.length), 'text-accent')}
              >
                <Plus size={14} />
                {query.trim()
                  ? `Create “${query.trim()}”${drilled ? ` in ${drilled.name}` : ''}`
                  : drilled ? `New subcategory in ${drilled.name}…` : 'New category…'}
              </button>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={create}
          aria-label="Add custom category"
          title="Add custom category"
          className="grid size-9 shrink-0 place-items-center rounded-lg border border-line-strong text-muted transition-colors hover:bg-hover hover:text-fg"
        >
          <Plus size={16} />
        </button>
      </div>
    </div>
  );
}

export function parseTags(input: string): string[] {
  return [...new Set(input.split(',').map((t) => t.trim().toLowerCase().replace(/\s+/g, '-')).filter(Boolean))];
}
