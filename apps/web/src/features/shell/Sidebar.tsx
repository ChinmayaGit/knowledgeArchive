import { Moon, Sun } from 'lucide-react';
import { Logo } from '../../components/Logo';
import { cn } from '../../lib/cn';
import { useUI } from '../../lib/store';
import { NAV, SETTINGS_NAV, type NavItem } from './nav';

function NavButton({ item, active, badge, onClick }: { item: NavItem; active: boolean; badge?: number; onClick: () => void }) {
  const Icon = item.icon;
  return (
    <button
      onClick={onClick}
      aria-label={item.label}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'group relative grid size-11 place-items-center rounded-xl transition-colors',
        active ? 'bg-accent-soft text-accent' : 'text-subtle hover:bg-hover hover:text-fg',
      )}
    >
      <Icon size={20} strokeWidth={active ? 2 : 1.6} />
      {!!badge && (
        <span className="absolute top-1.5 right-1.5 grid min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] leading-4 font-semibold text-white">
          {badge}
        </span>
      )}
      <span className="pointer-events-none absolute left-full z-50 ml-3 rounded-md border border-line bg-card-2 px-2 py-1 text-xs font-medium whitespace-nowrap text-fg opacity-0 shadow-card transition-opacity group-hover:opacity-100">
        {item.label}
      </span>
    </button>
  );
}

export function Sidebar({ pendingCount }: { pendingCount: number }) {
  const { view, setView, theme, toggleTheme } = useUI();
  return (
    <aside className="hidden w-[76px] shrink-0 flex-col items-center gap-1 border-r border-line bg-panel py-5 md:flex">
      <button onClick={() => setView('home')} className="mb-5 rounded-xl" aria-label="knowledgeArchive home">
        <Logo size={38} />
      </button>
      <nav className="flex flex-col gap-1">
        {NAV.map((item) => (
          <NavButton key={item.view} item={item} active={view === item.view} badge={item.view === 'inbox' ? pendingCount : undefined} onClick={() => setView(item.view)} />
        ))}
      </nav>
      <div className="mt-auto flex flex-col gap-1">
        <button
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          className="grid size-11 place-items-center rounded-xl text-subtle transition-colors hover:bg-hover hover:text-fg"
        >
          {theme === 'dark' ? <Sun size={19} strokeWidth={1.6} /> : <Moon size={19} strokeWidth={1.6} />}
        </button>
        <NavButton item={SETTINGS_NAV} active={view === 'settings'} onClick={() => setView('settings')} />
      </div>
    </aside>
  );
}
