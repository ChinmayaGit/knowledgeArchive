import { AlertTriangle, Check, CloudOff, HardDrive, RefreshCw } from 'lucide-react';
import { cn } from '../../lib/cn';
import { useUI } from '../../lib/store';
import { useSync } from '../../lib/sync';

/** Header chip: where data lives and whether this device is in sync. Opens Settings. */
export function SyncBadge() {
  const { status, pending, error } = useSync();
  const setView = useUI((s) => s.setView);
  const look = {
    off: { icon: <HardDrive size={12} />, text: 'Saved on device', tone: 'text-muted', title: 'Data is stored on this device only. Set up sync in Settings.' },
    syncing: { icon: <RefreshCw size={12} className="animate-spin" />, text: 'Syncing…', tone: 'text-muted', title: 'Sending and receiving changes' },
    synced: { icon: <Check size={12} />, text: pending ? `${pending} to sync` : 'Synced', tone: 'text-emerald-500', title: 'This device is up to date with your other devices' },
    offline: { icon: <CloudOff size={12} />, text: 'Offline', tone: 'text-amber-500', title: 'Changes are saved here and will sync when the server is reachable again' },
    error: { icon: <AlertTriangle size={12} />, text: 'Sync error', tone: 'text-red-500', title: error ?? 'Sync failed' },
  }[status];
  return (
    <button
      onClick={() => setView('settings')}
      title={look.title}
      aria-label={`Sync status: ${look.text}`}
      className={cn('hidden items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-[11px] transition-colors hover:border-line-strong sm:inline-flex', look.tone)}
    >
      {look.icon} {look.text}
    </button>
  );
}
