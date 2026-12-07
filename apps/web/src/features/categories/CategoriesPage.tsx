import { useState } from 'react';
import { Check, ChevronRight, FolderTree, Network, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type { Category } from '@knowledge-archive/shared';
import { Button, Card, EmptyState } from '../../components/ui';
import { CATEGORY_HEX } from '../../lib/colors';
import { cn } from '../../lib/cn';
import { deleteCategory, renameCategory } from '../../lib/repository';
import { useUI } from '../../lib/store';
import { confirmDeleteCategory } from './confirmDelete';
import type { Knowledge } from '../../lib/useKnowledge';

export function CategoriesPage({ k }: { k: Knowledge }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<Set<string>>(new Set());
  const openAddCategory = useUI((s) => s.openAddCategory);
  const q = query.trim().toLowerCase();

  const childrenOf = (id: string) => k.categories.filter((c) => c.parent_id === id);
  const matches = (c: Category): boolean => !q || c.name.toLowerCase().includes(q) || childrenOf(c.id).some(matches);
  const visibleTops = k.topCategories.filter(matches);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Categories</h1>
          <p className="mt-1 text-sm text-muted">Shape your map. Add your own categories and subcategories.</p>
        </div>
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-subtle" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search categories…" aria-label="Search categories" className="h-10 w-full rounded-xl border border-line bg-card pr-3 pl-9 text-sm placeholder:text-subtle focus:border-line-strong focus:outline-none" />
        </div>
        <Button onClick={() => openAddCategory({ parentId: null, name: query.trim() || undefined })} className="h-10" aria-label="Add custom category">
          <Plus size={16} /> <span className="hidden sm:inline">New category</span>
        </Button>
      </div>

      {visibleTops.length === 0 ? (
        <Card>
          <EmptyState icon={<FolderTree size={18} />} title={q ? `No category matches “${query.trim()}”` : 'No categories yet'}>
            <Button size="sm" className="mt-2" onClick={() => openAddCategory({ parentId: null, name: query.trim() || undefined })}><Plus size={14} /> Create {q ? `“${query.trim()}”` : 'one'}</Button>
          </EmptyState>
        </Card>
      ) : (
        <div className="space-y-3">
          {visibleTops.map((top) => (
            <Card key={top.id} className="overflow-hidden">
              <CategoryRow k={k} c={top} depth={0} open={!!q || open.has(top.id)} onToggle={() => setOpen((s) => { const n = new Set(s); if (n.has(top.id)) n.delete(top.id); else n.add(top.id); return n; })} />
              {(q || open.has(top.id)) && <SubTree k={k} parent={top} depth={1} matches={matches} />}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function SubTree({ k, parent, depth, matches }: { k: Knowledge; parent: Category; depth: number; matches: (c: Category) => boolean }) {
  const subs = k.categories.filter((c) => c.parent_id === parent.id && matches(c));
  if (!subs.length) return null;
  return (
    <ul className="border-t border-line">
      {subs.map((c) => (
        <li key={c.id} className="border-b border-line last:border-b-0">
          <CategoryRow k={k} c={c} depth={depth} open />
          <SubTree k={k} parent={c} depth={depth + 1} matches={matches} />
        </li>
      ))}
    </ul>
  );
}

function CategoryRow({ k, c, depth, open, onToggle }: { k: Knowledge; c: Category; depth: number; open: boolean; onToggle?: () => void }) {
  const { openAddCategory, showCategoryInMap } = useUI();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(c.name);
  const [error, setError] = useState('');
  const color = CATEGORY_HEX[k.rootOf(c.id)?.color ?? c.color];
  const subCount = k.categories.filter((x) => x.parent_id === c.id).length;
  const count = k.approved.filter((r) => r.category_ids.some((id) => { let x = k.categoryById.get(id); while (x) { if (x.id === c.id) return true; x = x.parent_id ? k.categoryById.get(x.parent_id) : undefined; } return false; })).length;

  const save = async () => {
    const res = await renameCategory(c.id, name);
    if (res.ok) { setEditing(false); setError(''); } else setError(res.message);
  };
  const remove = async () => {
    if (confirmDeleteCategory(k.categories, k.resources, c.id, c.name)) await deleteCategory(c.id);
  };

  const icon = 'grid size-8 place-items-center rounded-lg text-subtle transition-colors hover:bg-hover hover:text-fg';

  return (
    <div className={cn('group flex items-center gap-2 py-2.5 pr-2', depth === 0 ? 'pl-4' : '')} style={depth ? { paddingLeft: 16 + depth * 22 } : undefined}>
      {onToggle ? (
        <button onClick={onToggle} aria-label={open ? 'Collapse' : 'Expand'} className="grid size-6 place-items-center rounded text-subtle hover:text-fg">
          <ChevronRight size={16} className={cn('transition-transform', open && 'rotate-90')} />
        </button>
      ) : (
        <span className="size-6" />
      )}
      <span className="size-2.5 shrink-0 rounded-full" style={{ background: color }} />
      {editing ? (
        <form onSubmit={(e) => { e.preventDefault(); save(); }} className="flex min-w-0 flex-1 items-center gap-1">
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && (setEditing(false), setName(c.name), setError(''))} className="h-8 min-w-0 flex-1 rounded-lg border border-line-strong bg-card px-2 text-sm focus:outline-none" />
          <button type="submit" className={icon} aria-label="Save name"><Check size={15} /></button>
          <button type="button" className={icon} aria-label="Cancel" onClick={() => { setEditing(false); setName(c.name); setError(''); }}><X size={15} /></button>
          {error && <span className="text-xs text-amber-500">{error}</span>}
        </form>
      ) : (
        <button onClick={onToggle} className={cn('min-w-0 flex-1 truncate text-left', depth === 0 ? 'text-[15px] font-semibold' : 'text-sm')}>
          {c.name}
          <span className="ml-2 text-xs font-normal text-subtle">{count} item{count === 1 ? '' : 's'}{depth === 0 && subCount ? ` · ${subCount} sub` : ''}</span>
        </button>
      )}
      {!editing && (
        <div className="flex shrink-0 items-center">
          <button className={icon} onClick={() => openAddCategory({ parentId: c.id })} aria-label={`Add subcategory to ${c.name}`} title="Add subcategory"><Plus size={15} /></button>
          <button className={icon} onClick={() => showCategoryInMap(c.id)} aria-label={`Show ${c.name} in map`} title="Show in map"><Network size={15} /></button>
          <button className={icon} onClick={() => setEditing(true)} aria-label={`Rename ${c.name}`} title="Rename"><Pencil size={14} /></button>
          <button className={cn(icon, 'hover:text-red-500')} onClick={remove} aria-label={`Delete ${c.name}`} title="Delete"><Trash2 size={14} /></button>
        </div>
      )}
    </div>
  );
}
