import { useState } from 'react';
import { Check, ExternalLink, Trash2 } from 'lucide-react';
import { typeLabel, type Resource } from '@knowledge-archive/shared';
import { ResourceIcon } from '../../components/ResourceIcon';
import { ResourceProperties } from '../../components/ResourceProperties';
import { Button, Card } from '../../components/ui';
import { shortDate } from '../../lib/format';
import { approveResource, deleteResource, type ResourceProps } from '../../lib/repository';
import type { Knowledge } from '../../lib/useKnowledge';
import { inputClass } from './NewEntryForm';

/** A capture waiting for the user to decide where it goes. */
export function ReviewCard({ r, k }: { r: Resource; k: Knowledge }) {
  const [title, setTitle] = useState(r.title);
  const [description, setDescription] = useState(r.description);
  const [props, setProps] = useState<ResourceProps>({ type: r.type, source: r.source, tools: r.tools ?? [], tags: r.tags, fields: r.fields ?? [], category_ids: r.category_ids });
  const [busy, setBusy] = useState(false);

  const approve = async () => {
    setBusy(true);
    await approveResource(r.id, { title: title.trim() || r.title, description: description.trim(), ...props, type: props.type || r.type });
  };
  const discard = async () => {
    if (!confirm(`Discard “${r.title}”?`)) return;
    setBusy(true);
    await deleteResource(r.id);
  };

  return (
    <Card className="animate-fade-up border-amber-500/25 p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 font-medium text-amber-500">Needs review</span>
        <ResourceIcon type={r.type} size={14} /> {typeLabel(r.type)}{r.source ? ` · ${r.source}` : ''} · {shortDate(r.created_at)}
        {r.url && (
          <a href={r.url} target="_blank" rel="noreferrer noopener" className="ml-auto inline-flex items-center gap-1 hover:text-fg">
            <span className="max-w-40 truncate">{r.site_name ?? r.url}</span> <ExternalLink size={12} />
          </a>
        )}
      </div>
      <div className="mt-4 space-y-3">
        <input value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Title" className={`${inputClass} font-medium`} />
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} placeholder="Why did you save this?" aria-label="Notes" className={`${inputClass} resize-none`} />
        <div className="border-t border-line pt-3">
          <ResourceProperties k={k} value={props} onChange={(p) => setProps((x) => ({ ...x, ...p }))} suggestDefaults />
        </div>
      </div>
      <div className="mt-5 flex justify-end gap-2 border-t border-line pt-4">
        <Button variant="danger" size="sm" onClick={discard} disabled={busy}><Trash2 size={14} /> Discard</Button>
        <Button size="sm" onClick={approve} disabled={busy}><Check size={14} /> Approve</Button>
      </div>
    </Card>
  );
}
