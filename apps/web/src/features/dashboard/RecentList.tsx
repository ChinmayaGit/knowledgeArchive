import { ChevronRight, Clock } from 'lucide-react';
import { Card, EmptyState, LinkButton, SectionHeader } from '../../components/ui';
import { useUI } from '../../lib/store';
import type { Knowledge } from '../../lib/useKnowledge';
import { ResourceRow } from './ResourceRow';

export function RecentList({ k }: { k: Knowledge }) {
  const setView = useUI((s) => s.setView);
  const recent = k.approved.slice(0, 6);
  return (
    <Card className="flex flex-col">
      <SectionHeader title="Recently added" action={<LinkButton onClick={() => setView('timeline')}>Timeline <ChevronRight size={14} /></LinkButton>} />
      {recent.length === 0 ? (
        <EmptyState icon={<Clock size={18} />} title="Nothing saved yet">Capture a link or a note and it will show up here once you approve it.</EmptyState>
      ) : (
        <ul className="divide-y divide-line border-t border-line pb-1">
          {recent.map((r) => <ResourceRow key={r.id} r={r} k={k} />)}
        </ul>
      )}
    </Card>
  );
}
