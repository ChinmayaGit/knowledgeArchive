import { Plus } from 'lucide-react';
import { cn } from '../../lib/cn';
import { useUI } from '../../lib/store';
import { ALL_NAV, MOBILE_NAV } from './nav';

export function BottomNav({ pendingCount }: { pendingCount: number }) {
  const { view, setView } = useUI();
  const items = MOBILE_NAV.map((v) => ALL_NAV.find((n) => n.view === v)!);
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-panel/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      <div className="grid grid-cols-5">
        {items.map((item) => {
          const Icon = item.icon;
          const active = view === item.view;
          return (
            <button key={item.view} onClick={() => setView(item.view)} className={cn('relative flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium', active ? 'text-accent' : 'text-subtle')}>
              <Icon size={21} strokeWidth={active ? 2 : 1.6} />
              {item.label}
              {item.view === 'inbox' && pendingCount > 0 && (
                <span className="absolute top-1.5 left-1/2 ml-2 rounded-full bg-accent px-1 text-[9px] leading-3.5 font-semibold text-white">{pendingCount}</span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

/** Always-visible button that opens the Inbox (new entry) as a pop-up. Sits left of the side panel when it is open. */
export function CaptureFab({ railOpen }: { railOpen: boolean }) {
  const setSheet = useUI((s) => s.setSheet);
  return (
    <button
      onClick={() => setSheet('inbox')}
      aria-label="Add to Inbox"
      title="Add to Inbox"
      className={`fixed right-4 bottom-[calc(76px+env(safe-area-inset-bottom))] z-30 grid size-14 place-items-center rounded-2xl bg-accent text-white shadow-[0_10px_30px_-6px_var(--accent)] transition-transform active:scale-95 md:bottom-6 ${railOpen ? 'xl:right-[376px]' : ''}`}
    >
      <Plus size={24} />
    </button>
  );
}
