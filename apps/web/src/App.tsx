import { useEffect } from 'react';
import { Bot } from 'lucide-react';
import { removeDummyDataOnce } from './lib/seed';
import { moveFromOldDatabase } from './lib/db';
import { startSync } from './lib/sync';
import { SyncBadge } from './features/sync/SyncBadge';
import { cn } from './lib/cn';
import { AssistantPanel } from './features/assistant/AssistantPanel';
import { CapturePanel } from './features/capture/CapturePanel';
import { NewEntryForm } from './features/inbox/NewEntryForm';
import { AddCategoryDialog } from './features/categories/AddCategoryDialog';
import { CategoriesPage } from './features/categories/CategoriesPage';
import { Dashboard } from './features/dashboard/Dashboard';
import { ExplorePage } from './features/map/ExplorePage';
import { InboxPage } from './features/inbox/InboxPage';
import { ResourceDrawer } from './features/resource/ResourceDrawer';
import { SettingsPage } from './features/settings/SettingsPage';
import { BottomNav, CaptureFab } from './features/shell/BottomNav';
import { GlobalSearch } from './features/shell/GlobalSearch';
import { PlannedPage } from './features/shell/PlannedPage';
import { Sheet } from './features/shell/Sheet';
import { Sidebar } from './features/shell/Sidebar';
import { Logo } from './components/Logo';
import { isWide, useUI } from './lib/store';
import { useKnowledge, type Knowledge } from './lib/useKnowledge';

function Page({ k }: { k: Knowledge }) {
  const view = useUI((s) => s.view);
  switch (view) {
    case 'home': return <Dashboard k={k} />;
    case 'inbox': return <InboxPage k={k} />;
    case 'explore': return <ExplorePage k={k} />;
    case 'categories': return <CategoriesPage k={k} />;
    case 'settings': return <SettingsPage k={k} />;
    default: return <PlannedPage view={view} />;
  }
}

export function App() {
  const k = useKnowledge();
  const { view, sheet, setSheet, railOpen, toggleRail } = useUI();

  useEffect(() => { moveFromOldDatabase().catch(console.error).then(removeDummyDataOnce).catch(console.error).finally(startSync); }, []);

  return (
    <div className="flex h-full overflow-hidden">
      <Sidebar pendingCount={k.pending.length} />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center gap-3 border-b border-line px-4 sm:px-6 lg:px-8">
          <span className="md:hidden"><Logo size={30} /></span>
          <GlobalSearch k={k} />
          <div className="ml-auto flex items-center gap-2">
            <SyncBadge />
            <button
              onClick={() => (isWide() ? toggleRail() : setSheet('assistant'))}
              aria-label="Ask your knowledge"
              aria-pressed={railOpen}
              title={railOpen ? 'Hide the side panel' : 'Show Ask your knowledge and Capture'}
              className={cn('grid size-9 place-items-center rounded-lg text-muted hover:bg-hover hover:text-fg', railOpen && 'xl:bg-accent-soft xl:text-accent')}
            >
              <Bot size={18} />
            </button>
          </div>
        </header>
        <main key={view} className={`animate-fade-up min-h-0 flex-1 overflow-y-auto px-4 pt-6 sm:px-6 lg:px-8 ${view === 'explore' ? 'pb-24' : 'pb-28'}`}>
          <Page k={k} />
        </main>
      </div>

      <aside className={cn('hidden w-[360px] shrink-0 flex-col border-l border-line bg-panel', railOpen && 'xl:flex')}>
        <AssistantPanel k={k} />
        <div className="border-t border-line"><CapturePanel /></div>
      </aside>

      <CaptureFab railOpen={railOpen} />
      <BottomNav pendingCount={k.pending.length} />

      {sheet === 'capture' && <Sheet title="Quick capture" onClose={() => setSheet(null)}><div className="-mt-4"><CapturePanel autoFocus /></div></Sheet>}
      {sheet === 'inbox' && (
        <Sheet title="Add to Inbox" onClose={() => setSheet(null)} wide>
          <NewEntryForm k={k} bare />
        </Sheet>
      )}
      {sheet === 'assistant' && (
        <Sheet title="Ask your knowledge" onClose={() => setSheet(null)}>
          <div className="flex h-[70dvh] flex-col md:h-full"><AssistantPanel k={k} /></div>
        </Sheet>
      )}
      <ResourceDrawer k={k} />
      <AddCategoryDialog k={k} />
    </div>
  );
}
