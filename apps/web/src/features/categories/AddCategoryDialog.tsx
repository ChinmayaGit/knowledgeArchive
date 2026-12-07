import { useEffect, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { CATEGORY_COLORS, type CategoryColor } from '@knowledge-archive/shared';
import { Button } from '../../components/ui';
import { CATEGORY_HEX } from '../../lib/colors';
import { cn } from '../../lib/cn';
import { createCategory } from '../../lib/repository';
import { useUI } from '../../lib/store';
import type { Knowledge } from '../../lib/useKnowledge';

const field = 'h-10 w-full rounded-lg border border-line bg-card px-3 text-sm placeholder:text-subtle focus:border-line-strong focus:outline-none';

/** Global dialog for adding a custom category, optionally nested, with subcategories. */
export function AddCategoryDialog({ k }: { k: Knowledge }) {
  const { addCategory: req, closeAddCategory } = useUI();
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState<string>('');
  const [color, setColor] = useState<CategoryColor>('cyan');
  const [subs, setSubs] = useState<string[]>([]);
  const [subInput, setSubInput] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!req) return;
    setName(req.name ?? '');
    setParentId(req.parentId ?? '');
    setColor('cyan');
    setSubs([]);
    setSubInput('');
    setError('');
    setBusy(false);
    requestAnimationFrame(() => nameRef.current?.focus());
  }, [req]);

  useEffect(() => {
    if (!req) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeAddCategory();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [req, closeAddCategory]);

  if (!req) return null;

  const pathOf = (id: string): string => {
    const c = k.categoryById.get(id);
    if (!c) return '';
    return c.parent_id ? `${pathOf(c.parent_id)} › ${c.name}` : c.name;
  };
  const parentOptions = [...k.categories].sort((a, b) => pathOf(a.id).localeCompare(pathOf(b.id)));
  const parent = parentId ? k.categoryById.get(parentId) : undefined;

  const addSub = () => {
    const v = subInput.trim();
    if (v && !subs.some((s) => s.toLowerCase() === v.toLowerCase())) setSubs([...subs, v]);
    setSubInput('');
  };

  const submit = async () => {
    setBusy(true);
    setError('');
    const pendingSub = subInput.trim();
    const result = await createCategory({ name, parentId: parentId || null, color, subcategories: pendingSub ? [...subs, pendingSub] : subs });
    if (!result.ok) {
      setError(result.message);
      setBusy(false);
      return;
    }
    req.onCreated?.(result.category.id);
    closeAddCategory();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="New category">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={closeAddCategory} />
      <form
        onSubmit={(e) => { e.preventDefault(); submit(); }}
        className="animate-sheet-up sm:animate-fade-up relative w-full max-w-md rounded-t-3xl border border-line bg-panel p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:pb-5"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">{parent ? 'New subcategory' : 'New category'}</h2>
          <button type="button" onClick={closeAddCategory} aria-label="Close" className="grid size-8 place-items-center rounded-lg text-muted hover:bg-hover hover:text-fg"><X size={18} /></button>
        </div>

        <div className="mt-4 space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-muted">Name</span>
            <input ref={nameRef} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Music Production, Side Hustles, Job Hunt" className={field} />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-muted">Inside</span>
            <select value={parentId} onChange={(e) => setParentId(e.target.value)} className={field}>
              <option value="">Top level (new main category)</option>
              {parentOptions.map((c) => <option key={c.id} value={c.id}>{pathOf(c.id)}</option>)}
            </select>
          </label>

          {!parent && (
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-muted">Colour</span>
              <div className="flex gap-2">
                {CATEGORY_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    aria-label={c}
                    aria-pressed={color === c}
                    className={cn('size-7 rounded-full ring-offset-2 ring-offset-panel transition', color === c && 'ring-2 ring-fg')}
                    style={{ background: CATEGORY_HEX[c] }}
                  />
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-muted">Subcategories <span className="text-subtle">(optional)</span></span>
            {subs.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {subs.map((s) => (
                  <span key={s} className="inline-flex items-center gap-1 rounded-md bg-hover py-0.5 pr-1 pl-2 text-xs">
                    {s}
                    <button type="button" onClick={() => setSubs(subs.filter((x) => x !== s))} aria-label={`Remove ${s}`} className="rounded p-0.5 text-muted hover:text-fg"><X size={12} /></button>
                  </span>
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <input
                value={subInput}
                onChange={(e) => setSubInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addSub(); } }}
                placeholder="Type a name and press Enter"
                className={field}
              />
              <Button type="button" variant="outline" onClick={addSub} disabled={!subInput.trim()} aria-label="Add subcategory" className="h-10"><Plus size={16} /></Button>
            </div>
          </div>

          {error && <p className="text-xs text-amber-500">{error}</p>}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={closeAddCategory}>Cancel</Button>
          <Button type="submit" disabled={!name.trim() || busy}>Create</Button>
        </div>
      </form>
    </div>
  );
}
