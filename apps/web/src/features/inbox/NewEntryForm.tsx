import { useState } from 'react';
import { CheckCircle2, Eraser, Link2, Save, Sparkles, TriangleAlert } from 'lucide-react';
import { draftFromUrl, normalizeUrl, typeLabel } from '@knowledge-archive/shared';
import { ResourceProperties } from '../../components/ResourceProperties';
import { Button, Card } from '../../components/ui';
import { createEntry, type ResourceProps } from '../../lib/repository';
import { useUI } from '../../lib/store';
import type { Knowledge } from '../../lib/useKnowledge';

export const inputClass = 'w-full rounded-lg border border-line bg-card px-3 py-2 text-sm placeholder:text-subtle focus:border-line-strong focus:outline-none';

const EMPTY_PROPS: ResourceProps = { type: '', source: null, tools: [], tags: [], fields: [], category_ids: [] };
const EMPTY = { url: '', title: '', description: '', props: EMPTY_PROPS };

type Status = { kind: 'idle' } | { kind: 'saved'; filed: boolean; id: string } | { kind: 'error'; message: string; existingId?: string };

/** Inbox → New: a blank form. Only one thing is needed: a link, a title or a note. */
/** `bare` drops the card frame, for use inside the Inbox pop-up. */
export function NewEntryForm({ k, bare = false }: { k: Knowledge; bare?: boolean }) {
  const [form, setForm] = useState(EMPTY);
  // Fields the user set by hand are never overwritten by link detection.
  const [touched, setTouched] = useState<{ type?: boolean; source?: boolean }>({});
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [busy, setBusy] = useState(false);
  const { openResource, setInboxTab } = useUI();

  const detected = (() => { const u = normalizeUrl(form.url); return u ? draftFromUrl(u) : null; })();
  const canSave = !!(form.url.trim() || form.title.trim() || form.description.trim());

  const onUrl = (url: string) => {
    const u = normalizeUrl(url);
    const d = u ? draftFromUrl(u) : null;
    setForm((f) => ({
      ...f,
      url,
      props: {
        ...f.props,
        type: touched.type ? f.props.type : d?.type ?? '',
        source: touched.source ? f.props.source : d?.source ?? null,
      },
    }));
  };

  const setProps = (patch: Partial<ResourceProps>) => {
    if ('type' in patch) setTouched((t) => ({ ...t, type: true }));
    if ('source' in patch) setTouched((t) => ({ ...t, source: true }));
    setForm((f) => ({ ...f, props: { ...f.props, ...patch } }));
  };

  const reset = () => { setForm(EMPTY); setTouched({}); };

  const save = async () => {
    setBusy(true);
    const result = await createEntry({ url: form.url, title: form.title, description: form.description, ...form.props });
    setBusy(false);
    if (result.ok) {
      setStatus({ kind: 'saved', filed: result.resource.status === 'approved', id: result.resource.id });
      reset();
    } else {
      setStatus({ kind: 'error', message: result.message, existingId: result.reason === 'duplicate' ? result.existing.id : undefined });
    }
  };

  return (
    <Card className={bare ? 'border-0 bg-transparent p-5 pt-1 shadow-none' : 'p-4 sm:p-5'}>
      <form onSubmit={(e) => { e.preventDefault(); if (canSave) save(); }} className="space-y-5">
        <section className="space-y-3">
          <div className="relative">
            <Link2 size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-subtle" />
            <input
              value={form.url}
              onChange={(e) => onUrl(e.target.value)}
              placeholder="Paste a link (Instagram, X, YouTube, GitHub…) or skip"
              inputMode="url"
              aria-label="Link"
              className={`${inputClass} h-11 pl-9`}
            />
          </div>
          {detected && (
            <p className="animate-fade-up flex items-center gap-1.5 text-xs text-muted">
              <Sparkles size={13} className="text-accent" />
              Detected {typeLabel(detected.type).toLowerCase()}{detected.source ? ` from ${detected.source}` : ''}. Change it below if needed.
            </p>
          )}
          <input
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder={detected ? `Title (or keep “${detected.title}”)` : 'Title: what is it? e.g. City model in Blender'}
            aria-label="Title"
            className={`${inputClass} h-11 text-[15px] font-medium`}
          />
          <textarea
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            rows={3}
            placeholder="Notes: why it matters, what to try, how it made you feel…"
            aria-label="Notes"
            className={`${inputClass} resize-none`}
          />
        </section>

        <section className="space-y-3 border-t border-line pt-4">
          <h3 className="text-xs font-semibold tracking-wide text-subtle uppercase">Organize <span className="font-normal normal-case">(all optional)</span></h3>
          <ResourceProperties k={k} value={form.props} onChange={setProps} typePlaceholder="Auto-detect, or pick / add your own" suggestDefaults />
        </section>

        <div className="flex flex-col-reverse gap-3 border-t border-line pt-4 sm:flex-row sm:items-center">
          <div className="min-h-5 flex-1 text-xs" aria-live="polite">
            {status.kind === 'saved' && (
              <p className="animate-fade-up flex flex-wrap items-center gap-1.5 text-emerald-500">
                <CheckCircle2 size={14} /> {status.filed ? 'Saved to your map.' : 'Saved. Give it a category later from History.'}
                <button type="button" onClick={() => (status.filed ? openResource(status.id) : setInboxTab('history'))} className="font-medium underline underline-offset-2">{status.filed ? 'View' : 'Open History'}</button>
              </p>
            )}
            {status.kind === 'error' && (
              <p className="animate-fade-up flex items-center gap-1.5 text-amber-500">
                <TriangleAlert size={14} /> {status.message}
                {status.existingId && <button type="button" onClick={() => openResource(status.existingId!)} className="font-medium underline underline-offset-2">Open it</button>}
              </p>
            )}
            {status.kind === 'idle' && <p className="text-subtle">{form.props.category_ids.length ? 'It will appear in your map right away.' : 'No category? It waits in History until you pick one.'}</p>}
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => { reset(); setStatus({ kind: 'idle' }); }}><Eraser size={14} /> Clear</Button>
            <Button type="submit" size="sm" disabled={!canSave || busy}><Save size={14} /> Save</Button>
          </div>
        </div>
      </form>
    </Card>
  );
}
