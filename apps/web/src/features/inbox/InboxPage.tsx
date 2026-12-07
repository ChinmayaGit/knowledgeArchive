import { History, PenLine } from 'lucide-react';
import { cn } from '../../lib/cn';
import { useUI, type InboxTab } from '../../lib/store';
import type { Knowledge } from '../../lib/useKnowledge';
import { HistoryList } from './HistoryList';
import { NewEntryForm } from './NewEntryForm';

export function InboxPage({ k }: { k: Knowledge }) {
  const { inboxTab, setInboxTab } = useUI();
  const tabs: { id: InboxTab; label: string; icon: typeof History; badge?: number }[] = [
    { id: 'new', label: 'New', icon: PenLine },
    { id: 'history', label: 'History', icon: History, badge: k.pending.length },
  ];
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Inbox</h1>
          <p className="mt-1 text-sm text-muted">{inboxTab === 'new' ? 'Save something new. Only the fields you need.' : 'Everything you have saved so far.'}</p>
        </div>
        <div role="tablist" className="flex rounded-xl border border-line bg-card p-1">
          {tabs.map(({ id, label, icon: Icon, badge }) => (
            <button
              key={id}
              role="tab"
              aria-selected={inboxTab === id}
              onClick={() => setInboxTab(id)}
              className={cn('flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm transition-colors', inboxTab === id ? 'bg-accent text-white' : 'text-muted hover:text-fg')}
            >
              <Icon size={15} /> {label}
              {!!badge && <span className={cn('rounded-full px-1.5 text-[10px] font-semibold', inboxTab === id ? 'bg-white/25' : 'bg-amber-500/20 text-amber-500')}>{badge}</span>}
            </button>
          ))}
        </div>
      </div>
      {inboxTab === 'new' ? <NewEntryForm k={k} /> : <HistoryList k={k} />}
    </div>
  );
}
