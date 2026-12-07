import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Plus, X } from 'lucide-react';
import { cn } from '../lib/cn';

export interface TokenOption { value: string; label: string }

interface Props {
  value: string[];
  onChange: (v: string[]) => void;
  options: TokenOption[];
  placeholder: string;
  /** Single value: picking replaces the current one. */
  single?: boolean;
  /** Turn typed text into a stored value. Defaults to the trimmed text. */
  create?: (text: string) => string;
  labelFor?: (value: string) => string;
  icon?: ReactNode;
  ariaLabel: string;
}

/**
 * Creatable multi/single select: pick a suggestion or type anything new and press Enter.
 * New values become suggestions everywhere once saved, so users grow their own lists.
 */
export function TokenInput({ value, onChange, options, placeholder, single, create = (t) => t.trim(), labelFor, icon, ariaLabel }: Props) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  // Pending close from a blur; cancelled if focus comes back first (avoids a stale close).
  const closeTimer = useRef<number | undefined>(undefined);
  const label = (v: string) => labelFor?.(v) ?? options.find((o) => o.value === v)?.label ?? v;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const chosen = new Set(value.map((v) => v.toLowerCase()));
    return options.filter((o) => !chosen.has(o.value.toLowerCase()) && (!q || o.label.toLowerCase().includes(q))).slice(0, 30);
  }, [options, value, query]);

  const q = query.trim();
  const exact = q && (options.some((o) => o.label.toLowerCase() === q.toLowerCase()) || value.some((v) => label(v).toLowerCase() === q.toLowerCase()));
  const showCreate = !!q && !exact;
  const total = filtered.length + (showCreate ? 1 : 0);

  const add = (v: string) => {
    if (!v) return;
    if (value.some((x) => x.toLowerCase() === v.toLowerCase())) { setQuery(''); return; }
    onChange(single ? [v] : [...value, v]);
    setQuery('');
    setActive(0);
    // Close after each pick so the list never covers the fields below; typing reopens it.
    setOpen(false);
    if (single) inputRef.current?.blur();
  };
  const choose = (i: number) => (i < filtered.length ? add(filtered[i].value) : add(create(q)));

  return (
    <div className="relative">
      <div
        onClick={() => inputRef.current?.focus()}
        className="flex min-h-9 w-full cursor-text flex-wrap items-center gap-1.5 rounded-lg border border-line bg-card px-2 py-1 focus-within:border-line-strong"
      >
        {icon && <span className="pl-0.5 text-subtle">{icon}</span>}
        {value.map((v) => (
          <span key={v} className="inline-flex items-center gap-1 rounded-md bg-hover py-0.5 pr-1 pl-2 text-xs font-medium">
            {label(v)}
            <button type="button" onClick={(e) => { e.stopPropagation(); onChange(value.filter((x) => x !== v)); }} aria-label={`Remove ${label(v)}`} className="rounded p-0.5 text-subtle hover:text-fg"><X size={11} /></button>
          </span>
        ))}
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); setActive(0); }}
          onFocus={() => { window.clearTimeout(closeTimer.current); setOpen(true); }}
          onClick={() => setOpen(true)}
          onBlur={() => { closeTimer.current = window.setTimeout(() => setOpen(false), 150); }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, total - 1)); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
            if ((e.key === 'Enter' || (e.key === ',' && !single)) && (q || filtered.length)) { e.preventDefault(); if (open && total) choose(active); else if (q) add(create(q)); }
            if (e.key === 'Backspace' && !query && value.length) onChange(value.slice(0, -1));
            if (e.key === 'Escape') setOpen(false);
          }}
          placeholder={value.length && single ? '' : placeholder}
          aria-label={ariaLabel}
          className="h-7 min-w-24 flex-1 bg-transparent text-sm placeholder:text-subtle focus:outline-none"
        />
      </div>
      {open && total > 0 && (
        <ul className="animate-fade-up absolute inset-x-0 top-full z-30 mt-1 max-h-56 overflow-y-auto rounded-xl border border-line-strong bg-card-2 p-1 shadow-2xl">
          {filtered.map((o, i) => (
            <li key={o.value}>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => choose(i)} onMouseEnter={() => setActive(i)} className={cn('w-full rounded-lg px-2.5 py-1.5 text-left text-sm', i === active && 'bg-hover')}>
                {o.label}
              </button>
            </li>
          ))}
          {showCreate && (
            <li>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => choose(filtered.length)} onMouseEnter={() => setActive(filtered.length)} className={cn('flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm text-accent', active === filtered.length && 'bg-hover')}>
                <Plus size={14} /> Add “{q}”
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
