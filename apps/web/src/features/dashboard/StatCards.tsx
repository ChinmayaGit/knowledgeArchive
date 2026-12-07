import { ChevronRight, FolderTree, Inbox, Layers, Waypoints, type LucideIcon } from 'lucide-react';
import { Card } from '../../components/ui';
import { useUI, type View } from '../../lib/store';
import type { Knowledge } from '../../lib/useKnowledge';

interface Stat { label: string; value: number; caption: string; icon: LucideIcon; tint: string; view: View; tab?: 'new' | 'history' }

export function StatCards({ k }: { k: Knowledge }) {
  const { setView, setInboxTab } = useUI();
  const subCount = k.categories.length - k.topCategories.length;
  const stats: Stat[] = [
    { label: 'Resources', value: k.approved.length, caption: 'saved', icon: Layers, tint: '#3b82f6', view: 'explore' },
    { label: 'Categories', value: k.topCategories.length, caption: `${subCount} subcategories`, icon: FolderTree, tint: '#8b5cf6', view: 'categories' },
    { label: 'To review', value: k.pending.length, caption: 'need a category', icon: Inbox, tint: '#f59e0b', view: 'inbox', tab: 'history' },
    { label: 'Connections', value: k.connections.length, caption: 'links', icon: Waypoints, tint: '#22c55e', view: 'connections' },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {stats.map((s, i) => (
        <Card key={s.label} className="animate-fade-up group" style={{ animationDelay: `${i * 40}ms` }}>
          <button onClick={() => { if (s.tab) setInboxTab(s.tab); setView(s.view); }} className="flex w-full items-start gap-3 p-4 text-left">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg" style={{ background: `${s.tint}1f`, color: s.tint }}>
              <s.icon size={18} strokeWidth={1.75} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{s.label}</span>
              <span className="mt-1 block text-2xl font-semibold tracking-tight tabular-nums">{s.value}</span>
              <span className="block truncate text-xs text-muted">{s.caption}</span>
            </span>
            <ChevronRight size={16} className="mt-auto text-subtle transition-transform group-hover:translate-x-0.5" />
          </button>
        </Card>
      ))}
    </div>
  );
}
