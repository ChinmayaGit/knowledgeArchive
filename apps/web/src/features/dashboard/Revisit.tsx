import { History } from 'lucide-react';
import { Card, EmptyState, SectionHeader } from '../../components/ui';
import { daysSince } from '../../lib/format';
import type { Knowledge } from '../../lib/useKnowledge';
import { ResourceRow } from './ResourceRow';

const FORGOTTEN_AFTER_DAYS = 30;

export function Revisit({ k }: { k: Knowledge }) {
  const forgotten = k.approved
    .map((r) => ({ r, days: daysSince(r.last_opened_at ?? r.created_at) }))
    .filter((x) => x.days >= FORGOTTEN_AFTER_DAYS)
    .sort((a, b) => b.days - a.days)
    .slice(0, 4);

  return (
    <Card className="flex flex-col">
      <SectionHeader title="Revisit" hint={`Not opened in ${FORGOTTEN_AFTER_DAYS}+ days`} />
      {forgotten.length === 0 ? (
        <EmptyState icon={<History size={18} />} title="Nothing forgotten">Resources you haven't opened in a month will resurface here.</EmptyState>
      ) : (
        <ul className="divide-y divide-line border-t border-line pb-1">
          {forgotten.map(({ r, days }) => <ResourceRow key={r.id} r={r} k={k} meta={`${days}d ago`} />)}
        </ul>
      )}
    </Card>
  );
}
