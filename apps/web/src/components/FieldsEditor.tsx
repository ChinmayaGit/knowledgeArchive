import { useEffect, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { CustomField } from '@knowledge-archive/shared';
import { uuid } from '../lib/entity';

export const SUGGESTED_FIELDS = ['Steps', 'Price', 'Author', 'Deadline', 'Where to buy', 'Rating', 'Contact', 'Location'];

const input = 'h-9 w-full rounded-lg border border-line bg-card px-2.5 text-sm placeholder:text-subtle focus:border-line-strong focus:outline-none';

/**
 * Free-form extra fields (label + value). In "blur" mode changes are committed
 * when focus leaves the editor, so the detail view does not save on every key.
 */
export function FieldsEditor({ value, onChange, knownLabels = [], mode = 'live' }: { value: CustomField[]; onChange: (f: CustomField[]) => void; knownLabels?: string[]; mode?: 'live' | 'blur' }) {
  const [rows, setRows] = useState(value);
  const dirty = useRef(false);
  const lastFocused = useRef<HTMLInputElement | null>(null);

  useEffect(() => { if (!dirty.current) setRows(value); }, [value]);

  const update = (next: CustomField[], commit = mode === 'live') => {
    setRows(next);
    dirty.current = !commit;
    if (commit) onChange(next);
  };
  const addRow = (label = '') => {
    update([...rows, { id: uuid(), label, value: '' }], true);
    requestAnimationFrame(() => {
      const els = document.querySelectorAll<HTMLInputElement>('[data-field-input]');
      const target = els[els.length - (label ? 1 : 2)];
      target?.focus();
      lastFocused.current = target ?? null;
    });
  };

  const labels = [...new Set([...SUGGESTED_FIELDS, ...knownLabels])];
  const unused = labels.filter((l) => !rows.some((r) => r.label.toLowerCase() === l.toLowerCase())).slice(0, 6);

  return (
    <div
      className="space-y-2"
      onBlur={(e) => {
        if (mode === 'blur' && dirty.current && !e.currentTarget.contains(e.relatedTarget as Node)) {
          dirty.current = false;
          onChange(rows);
        }
      }}
    >
      {rows.map((f, i) => (
        <div key={f.id} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] gap-2">
          <input
            data-field-input
            value={f.label}
            onChange={(e) => update(rows.map((r, j) => (j === i ? { ...r, label: e.target.value } : r)))}
            placeholder="Field name"
            list="ka-field-labels"
            aria-label="Field name"
            className={`${input} font-medium`}
          />
          <input
            data-field-input
            value={f.value}
            onChange={(e) => update(rows.map((r, j) => (j === i ? { ...r, value: e.target.value } : r)))}
            placeholder="Value"
            aria-label={`${f.label || 'Field'} value`}
            className={input}
          />
          <button type="button" onClick={() => update(rows.filter((_, j) => j !== i), true)} aria-label={`Remove ${f.label || 'field'}`} className="grid size-9 place-items-center rounded-lg text-subtle hover:bg-hover hover:text-fg"><X size={15} /></button>
        </div>
      ))}
      <datalist id="ka-field-labels">{labels.map((l) => <option key={l} value={l} />)}</datalist>
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" onClick={() => addRow()} className="inline-flex h-7 items-center gap-1 rounded-lg border border-dashed border-line-strong px-2 text-xs font-medium text-muted hover:text-fg">
          <Plus size={13} /> Add field
        </button>
        {unused.map((l) => (
          <button key={l} type="button" onClick={() => addRow(l)} className="h-7 rounded-lg bg-hover px-2 text-xs text-muted hover:text-fg">
            + {l}
          </button>
        ))}
      </div>
    </div>
  );
}
