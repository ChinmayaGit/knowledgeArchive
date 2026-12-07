import { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Trash2 } from 'lucide-react';
import { CONNECTION_LABELS, normalizeUrl, typeLabel } from '@knowledge-archive/shared';
import { ResourceIcon } from '../../components/ResourceIcon';
import { ResourceProperties } from '../../components/ResourceProperties';
import { Button } from '../../components/ui';
import { longDate } from '../../lib/format';
import { deleteResource, markOpened, updateResource, type ResourceProps } from '../../lib/repository';
import { useUI } from '../../lib/store';
import type { Knowledge } from '../../lib/useKnowledge';
import { Sheet } from '../shell/Sheet';

const sectionTitle = 'text-xs font-semibold tracking-wide text-subtle uppercase';

export function ResourceDrawer({ k }: { k: Knowledge }) {
  const { selectedId, closeResource, openResource, setView, setInboxTab } = useUI();
  const r = selectedId ? k.resources.find((x) => x.id === selectedId) : undefined;
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!r) return;
    setTitle(r.title);
    setNotes(r.notes);
    markOpened(r.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r?.id]);

  if (!selectedId) return null;
  if (!r) return k.loading ? null : <Sheet title="Not found" onClose={closeResource}><p className="px-5 pb-6 text-sm text-muted">This item was deleted.</p></Sheet>;

  const props: ResourceProps = { type: r.type, source: r.source, tools: r.tools ?? [], tags: r.tags, fields: r.fields ?? [], category_ids: r.category_ids };
  const links = k.connections
    .filter((c) => c.source_id === r.id || c.target_id === r.id)
    .map((c) => {
      const outgoing = c.source_id === r.id;
      const other = k.resources.find((x) => x.id === (outgoing ? c.target_id : c.source_id));
      return other && { c, other, label: outgoing ? CONNECTION_LABELS[c.type] : `${CONNECTION_LABELS[c.type]} (incoming)` };
    })
    .filter((x) => !!x);
  const fieldLinks = (r.fields ?? []).filter((f) => normalizeUrl(f.value) && /^https?:\/\//i.test(f.value));

  const copy = async () => {
    if (!r.url) return;
    await navigator.clipboard.writeText(r.url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  const remove = async () => {
    if (!confirm(`Delete “${r.title}”? Its connections will be removed too.`)) return;
    await deleteResource(r.id);
    closeResource();
  };

  return (
    <Sheet title={`${typeLabel(r.type)}${r.source ? ` · ${r.source}` : ''}`} onClose={closeResource} wide>
      <div className="space-y-6 px-5 pb-8">
        <div className="flex gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hover text-muted"><ResourceIcon type={r.type} size={18} /></span>
          <div className="min-w-0 flex-1">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => title.trim() && title !== r.title && updateResource(r.id, { title: title.trim() })}
              aria-label="Title"
              className="w-full rounded-md bg-transparent text-lg leading-snug font-semibold focus:bg-hover focus:outline-none"
            />
            {r.url && <p className="truncate text-xs text-subtle">{r.url}</p>}
          </div>
        </div>

        {r.status === 'pending' && (
          <div className="flex items-center justify-between rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-sm text-amber-500">
            Waiting for review
            <Button size="sm" variant="outline" onClick={() => { closeResource(); setInboxTab('history'); setView('inbox'); }}>Open History</Button>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {r.url && (
            <a href={r.url} target="_blank" rel="noreferrer noopener" className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent px-2.5 text-xs font-medium text-white hover:brightness-110">
              <ExternalLink size={14} /> Open original
            </a>
          )}
          {r.url && <Button size="sm" variant="outline" onClick={copy}>{copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy URL'}</Button>}
          {fieldLinks.map((f) => (
            <a key={f.id} href={f.value} target="_blank" rel="noreferrer noopener" className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line-strong px-2.5 text-xs font-medium hover:bg-hover">
              <ExternalLink size={13} /> {f.label}
            </a>
          ))}
          <Button size="sm" variant="danger" onClick={remove}><Trash2 size={14} /> Delete</Button>
        </div>

        {r.description && <p className="text-sm leading-relaxed whitespace-pre-line text-muted">{r.description}</p>}

        <section className="space-y-3">
          <h4 className={sectionTitle}>Details</h4>
          <ResourceProperties k={k} value={props} onChange={(patch) => updateResource(r.id, patch)} fieldsMode="blur" />
        </section>

        <section className="space-y-2">
          <h4 className={sectionTitle}>Connections</h4>
          {links.length === 0 ? (
            <p className="text-sm text-subtle">No connections yet.</p>
          ) : (
            <ul className="space-y-1">
              {links.map(({ c, other, label }) => (
                <li key={c.id}>
                  <button onClick={() => openResource(other.id)} className="flex w-full items-center gap-2.5 rounded-lg border border-line px-3 py-2 text-left hover:bg-hover">
                    <ResourceIcon type={other.type} size={14} className="shrink-0 text-muted" />
                    <span className="min-w-0 flex-1 truncate text-sm">{other.title}</span>
                    <span className="shrink-0 text-[11px] text-subtle">{label}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-2">
          <h4 className={sectionTitle}>Notes</h4>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            onBlur={() => notes !== r.notes && updateResource(r.id, { notes })}
            rows={4}
            placeholder="Your thoughts, annotations, next steps…"
            className="w-full resize-none rounded-xl border border-line bg-card px-3 py-2.5 text-sm placeholder:text-subtle focus:border-line-strong focus:outline-none"
          />
        </section>

        <dl className="grid grid-cols-2 gap-3 border-t border-line pt-4 text-xs">
          <div><dt className="text-subtle">Created</dt><dd className="mt-0.5">{longDate(r.created_at)}</dd></div>
          <div><dt className="text-subtle">Updated</dt><dd className="mt-0.5">{longDate(r.updated_at)}</dd></div>
        </dl>
      </div>
    </Sheet>
  );
}
