import { useEffect, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { searchResources } from '@knowledge-archive/shared';
import { ResourceIcon } from '../../components/ResourceIcon';
import { cn } from '../../lib/cn';
import { useUI } from '../../lib/store';
import type { Knowledge } from '../../lib/useKnowledge';

/** Raycast-style inline search. ⌘K / Ctrl+K focuses it from anywhere. */
export function GlobalSearch({ k }: { k: Knowledge }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  // Pending close from a blur; cancelled if focus comes back first (avoids a stale close).
  const closeTimer = useRef<number | undefined>(undefined);
  const openResource = useUI((s) => s.openResource);

  const hits = useMemo(() => searchResources(k.resources, k.categories, query).slice(0, 7), [k.resources, k.categories, query]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const choose = (id: string) => {
    openResource(id);
    setOpen(false);
    setQuery('');
    inputRef.current?.blur();
  };

  return (
    <div className="relative w-full max-w-md">
      <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-subtle" />
      <input
        ref={inputRef}
        value={query}
        onChange={(e) => { setQuery(e.target.value); setActive(0); setOpen(true); }}
        onFocus={() => { window.clearTimeout(closeTimer.current); setOpen(true); }}
        onBlur={() => { closeTimer.current = window.setTimeout(() => setOpen(false), 120); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, hits.length - 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          if (e.key === 'Enter' && hits[active]) choose(hits[active].resource.id);
          if (e.key === 'Escape') inputRef.current?.blur();
        }}
        placeholder="Search everything you've saved…"
        aria-label="Search resources"
        className="h-10 w-full rounded-xl border border-line bg-card pr-14 pl-9 text-sm placeholder:text-subtle focus:border-line-strong focus:outline-none"
      />
      <kbd className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 rounded-md border border-line px-1.5 py-0.5 text-[10px] text-subtle sm:block">⌘K</kbd>

      {open && query.trim().length > 1 && (
        <div className="animate-fade-up absolute inset-x-0 top-12 z-40 overflow-hidden rounded-xl border border-line-strong bg-card-2 shadow-2xl">
          {hits.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted">No saved resources match “{query.trim()}”.</p>
          ) : (
            <ul className="max-h-80 overflow-y-auto p-1.5">
              {hits.map(({ resource: r }, i) => (
                <li key={r.id}>
                  <button
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => choose(r.id)}
                    onMouseEnter={() => setActive(i)}
                    className={cn('flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left', i === active && 'bg-hover')}
                  >
                    <ResourceIcon type={r.type} className="shrink-0 text-muted" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{r.title}</span>
                      <span className="block truncate text-xs text-subtle">
                        {r.category_ids.map((id) => k.categoryById.get(id)?.name).filter(Boolean).join(' · ') || (r.status === 'pending' ? 'In Inbox' : 'Uncategorized')}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
