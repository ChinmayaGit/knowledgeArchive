import type { Resource } from '@knowledge-archive/shared';
import { Badge } from '../../components/ui';
import { CATEGORY_HEX } from '../../lib/colors';
import { shortDate } from '../../lib/format';
import { useUI } from '../../lib/store';
import type { Knowledge } from '../../lib/useKnowledge';

export function ResourceRow({ r, k, meta }: { r: Resource; k: Knowledge; meta?: string }) {
  const openResource = useUI((s) => s.openResource);
  const first = r.category_ids.map((id) => k.categoryById.get(id)).find(Boolean);
  const root = first ? k.rootOf(first.id) : undefined;
  const hex = root ? CATEGORY_HEX[root.color] : 'var(--subtle)';
  return (
    <li>
      <button onClick={() => openResource(r.id)} className="grid w-full grid-cols-[auto_1fr_auto] items-center gap-3 px-5 py-2.5 text-left transition-colors hover:bg-hover sm:grid-cols-[auto_1fr_8rem_4.5rem]">
        <span className="size-2 rounded-full" style={{ background: hex }} />
        <span className="truncate text-sm">{r.title}</span>
        <span className="hidden min-w-0 sm:block">{first ? <Badge color={hex}>{first.name}</Badge> : <Badge>Uncategorized</Badge>}</span>
        <span className="text-right text-xs text-muted tabular-nums">{meta ?? shortDate(r.created_at)}</span>
      </button>
    </li>
  );
}
