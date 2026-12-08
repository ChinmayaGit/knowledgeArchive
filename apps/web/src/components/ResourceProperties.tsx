import type { ReactNode } from 'react';
import { AtSign, Hash, Shapes, Wrench } from 'lucide-react';
import { BUILTIN_TYPES, SUGGESTED_SOURCES, typeLabel, type CustomField } from '@knowledge-archive/shared';
import type { ResourceProps } from '../lib/repository';
import type { Knowledge } from '../lib/useKnowledge';
import { CategoryPicker } from './CategoryPicker';
import { FieldsEditor } from './FieldsEditor';
import { TokenInput } from './TokenInput';

const SUGGESTED_TOOLS = ['Blender', 'Figma', 'Photoshop', 'Canva', 'VS Code', 'Notion', 'Excel', 'ChatGPT', 'Premiere Pro', 'CapCut'];

const uniq = (xs: string[]) => {
  const seen = new Set<string>();
  return xs.filter((x) => { const k = x.toLowerCase(); return x && !seen.has(k) && (seen.add(k), true); });
};

/** Suggestions grow with the user's own data. */
export function useSuggestions(k: Knowledge) {
  const types = uniq([...BUILTIN_TYPES, ...k.resources.map((r) => r.type)]);
  return {
    types: types.map((t) => ({ value: t, label: typeLabel(t) })),
    sources: uniq([...k.resources.map((r) => r.source ?? ''), ...SUGGESTED_SOURCES]).map((s) => ({ value: s, label: s })),
    tools: uniq([...k.resources.flatMap((r) => r.tools ?? []), ...SUGGESTED_TOOLS]).map((s) => ({ value: s, label: s })),
    tags: uniq(k.resources.flatMap((r) => r.tags)).map((s) => ({ value: s, label: `#${s}` })),
    fieldLabels: uniq(k.resources.flatMap((r) => (r.fields ?? []).map((f) => f.label))),
  };
}

const normalizeTag = (t: string) => t.trim().toLowerCase().replace(/^#/, '').replace(/\s+/g, '-');

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5 sm:grid-cols-[104px_1fr] sm:items-start sm:gap-3">
      <div className="pt-0 sm:pt-2">
        <span className="text-xs font-medium text-muted">{label}</span>
        {hint && <span className="block text-[10px] text-subtle">{hint}</span>}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/**
 * Category, type, source, tools, tags and custom fields: one consistent editor used
 * by the New form, the review card and the detail view. Only category affects filing;
 * everything else is optional.
 */
export function ResourceProperties({ k, value, onChange, fieldsMode = 'live', typePlaceholder = 'Pick or add a type', suggestDefaults = false }: {
  k: Knowledge;
  value: ResourceProps;
  onChange: (patch: Partial<ResourceProps>) => void;
  fieldsMode?: 'live' | 'blur';
  typePlaceholder?: string;
  /** Offer default categories in the category dropdown (Inbox only). */
  suggestDefaults?: boolean;
}) {
  const s = useSuggestions(k);
  return (
    <div className="space-y-3">
      <Row label="Category">
        <CategoryPicker k={k} value={value.category_ids} onChange={(category_ids) => onChange({ category_ids })} suggestDefaults={suggestDefaults} />
      </Row>
      <Row label="Type">
        <TokenInput single ariaLabel="Type" icon={<Shapes size={14} />} value={value.type ? [value.type] : []} onChange={(v) => onChange({ type: v[0] ?? '' })} options={s.types} labelFor={typeLabel} placeholder={typePlaceholder} />
      </Row>
      <Row label="Source" hint="where you found it">
        <TokenInput single ariaLabel="Source" icon={<AtSign size={14} />} value={value.source ? [value.source] : []} onChange={(v) => onChange({ source: v[0] ?? null })} options={s.sources} placeholder="Instagram, X, a friend…" />
      </Row>
      <Row label="Tools">
        <TokenInput ariaLabel="Tools" icon={<Wrench size={14} />} value={value.tools} onChange={(tools) => onChange({ tools })} options={s.tools} placeholder="Blender, Figma…" />
      </Row>
      <Row label="Tags">
        <TokenInput ariaLabel="Tags" icon={<Hash size={14} />} value={value.tags} onChange={(tags) => onChange({ tags: tags.map(normalizeTag).filter(Boolean) })} options={s.tags} create={normalizeTag} labelFor={(t) => `#${t}`} placeholder="tutorial, must-try…" />
      </Row>
      <Row label="Custom fields" hint="anything else">
        <FieldsEditor value={value.fields} onChange={(fields: CustomField[]) => onChange({ fields })} knownLabels={s.fieldLabels} mode={fieldsMode} />
      </Row>
    </div>
  );
}
