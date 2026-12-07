import { useMemo, useState } from 'react';
import { History, Search } from 'lucide-react';
import { searchResources } from '@knowledge-archive/shared';
import { ResourceIcon, typeLabel } from '../../components/ResourceIcon';
import { Badge, Card, EmptyState } from '../../components/ui';
import { CATEGORY_HEX } from '../../lib/colors';
import { cn } from '../../lib/cn';
import { shortDate } from '../../lib/format';
import { useUI } from '../../lib/store';
import type { Knowledge } from '../../lib/useKnowledge';
import { ReviewCard } from './ReviewCard';

type Filter = 'all' | 'review' | 'saved';

/** Inbox → History: everything already saved, newest first. */
export function HistoryList({ k }: { k: Knowledge }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>(k.pending.length ? 'review' : 'all');
  const openResource = useUI((s) => s.openResource);

  const items = useMemo(() => {
    const base = query.trim() ? searchResources(k.resources, k.categories, query).map((h) => h.resource) : k.resources;
    return base.filter((r) => filter === 'all' || (filter === 'review' ? r.status === 'pending' : r.status === 'approved'));
  }, [k.resources, k.categories, query, filter]);

  const filters: { id: Filter; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: k.resources.length },
    { id: 'review', label: 'Needs review', count: k.pending.length },
    { id: 'saved', label: 'Saved', count: k.approved.length },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-subtle" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search your history…" aria-label="Search history" className="h-9 w-full rounded-xl border border-line bg-card pr-3 pl-9 text-sm placeholder:text-subtle focus:border-line-strong focus:outline-none" />
        </div>
        <div className="flex gap-1.5">
          {filters.map((f) => (
            <button key={f.id} onClick={() => setFilter(f.id)} aria-pressed={filter === f.id} className={cn('h-9 rounded-xl border px-3 text-sm whitespace-nowrap transition-colors', filter === f.id ? 'border-transparent bg-fg text-bg' : 'border-line bg-card text-muted hover:text-fg')}>
              {f.label} <span className="ml-1 text-xs opacity-60 tabular-nums">{f.count}</span>
            </button>
          ))}
        </div>
      </div>

      {items.length === 0 ? (
        <Card><EmptyState icon={<History size={18} />} title={filter === 'review' ? 'Nothing to review' : 'Nothing here yet'}>{query ? 'Try another search.' : 'Things you save will be listed here.'}</EmptyState></Card>
      ) : (
        <>
          {items.filter((r) => r.status === 'pending').map((r) => <ReviewCard key={r.id} r={r} k={k} />)}
          {items.some((r) => r.status === 'approved') && (
            <Card>
              <ul className="divide-y divide-line">
                {items.filter((r) => r.status === 'approved').map((r) => {
                  const cats = r.category_ids.map((id) => k.categoryById.get(id)).filter((c) => !!c);
                  return (
                    <li key={r.id}>
                      <button onClick={() => openResource(r.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-hover sm:px-5">
                        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-hover text-muted"><ResourceIcon type={r.type} size={15} /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm">{r.title}</span>
                          <span className="mt-1 flex flex-wrap items-center gap-1">
                            <span className="text-[11px] text-subtle">{typeLabel(r.type)}{r.source ? ` · ${r.source}` : ''}</span>
                            {cats.length === 0 ? <Badge>Uncategorized</Badge> : cats.slice(0, 2).map((c) => <Badge key={c.id} color={CATEGORY_HEX[k.rootOf(c.id)?.color ?? c.color]}>{c.name}</Badge>)}
                            {(r.tools ?? []).slice(0, 2).map((t) => <Badge key={t}>{t}</Badge>)}
                          </span>
                        </span>
                        <span className="shrink-0 text-xs text-muted tabular-nums">{shortDate(r.created_at)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
