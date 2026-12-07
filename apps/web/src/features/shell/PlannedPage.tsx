import { Card } from '../../components/ui';
import type { View } from '../../lib/store';
import { ALL_NAV } from './nav';

const PLANNED: Partial<Record<View, { phase: number; text: string }>> = {
  collections: { phase: 2, text: 'Hand-picked groups of resources that cut across categories.' },
  connections: { phase: 4, text: 'Browse and edit links between resources: related to, inspired by, depends on and more.' },
  timeline: { phase: 2, text: 'Everything you captured, day by day.' },
  search: { phase: 6, text: 'Full search page with filters for type, category, date, tags and collections. Until then, use the search bar (⌘K).' },
};

export function PlannedPage({ view }: { view: View }) {
  const nav = ALL_NAV.find((n) => n.view === view)!;
  const plan = PLANNED[view];
  const Icon = nav.icon;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">{nav.label}</h1>
      <Card className="flex flex-col items-center gap-3 px-6 py-14 text-center">
        <span className="grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent"><Icon size={22} /></span>
        <p className="text-sm font-medium">Coming in Phase {plan?.phase}</p>
        <p className="max-w-sm text-sm text-muted">{plan?.text}</p>
      </Card>
    </div>
  );
}
