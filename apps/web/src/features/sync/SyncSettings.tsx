import { useEffect, useState } from 'react';
import { Check, Cloud, Link2Off, RefreshCw } from 'lucide-react';
import { Button } from '../../components/ui';
import { connect, disconnect, loadConfig, MAX_FILE_BYTES, requestSync, SyncError, useSync } from '../../lib/sync';

const inputClass = 'h-9 w-full rounded-lg border border-line bg-card px-3 text-sm placeholder:text-subtle focus:border-line-strong focus:outline-none';

/** The sync server serves the app too; when opened from it, its address is the default. */
const suggestedUrl = () => (location.port === '5173' ? `${location.protocol}//${location.hostname}:8787` : location.origin);

function ago(iso: string | null) {
  if (!iso) return 'not yet';
  const s = Math.round((Date.now() - Date.parse(iso)) / 1000);
  return s < 10 ? 'just now' : s < 60 ? `${s}s ago` : s < 3600 ? `${Math.round(s / 60)} min ago` : new Date(iso).toLocaleString();
}

export function SyncSettings() {
  const sync = useSync();
  const [config, setConfig] = useState(loadConfig);
  const [url, setUrl] = useState(config?.url ?? suggestedUrl());
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 10_000); return () => clearInterval(t); }, []);

  const onConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      await connect(url, key);
      setConfig(loadConfig());
      setKey('');
    } catch (err) {
      setMessage(err instanceof SyncError && err.kind === 'network'
        ? `Can't reach ${url}. Is the sync server running, and is this device on the same network?`
        : (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (!config) {
    return (
      <form onSubmit={onConnect} className="space-y-3 p-5">
        <div className="flex gap-3">
          <Cloud size={18} className="mt-0.5 shrink-0 text-muted" />
          <div>
            <p className="text-sm font-medium">Sync between devices</p>
            <p className="text-xs text-muted">
              Connect to your sync server and this device stays in step with your others, automatically, whenever it's online.
              Start the server with <code className="rounded bg-hover px-1">npm run server</code>; it prints its address and sync key.
            </p>
          </div>
        </div>
        <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="http://192.168.1.20:8787" aria-label="Sync server address" inputMode="url" className={inputClass} required />
          <input value={key} onChange={(e) => setKey(e.target.value)} placeholder="Sync key" aria-label="Sync key" type="password" autoComplete="off" className={inputClass} required />
          <Button type="submit" size="sm" disabled={busy} className="h-9">{busy ? <RefreshCw size={14} className="animate-spin" /> : <Cloud size={14} />} Connect</Button>
        </div>
        {message && <p role="alert" className="text-xs text-red-500">{message}</p>}
      </form>
    );
  }

  return (
    <div className="space-y-3 p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex gap-3">
          <Cloud size={18} className="mt-0.5 shrink-0 text-accent" />
          <div>
            <p className="text-sm font-medium">Sync is on</p>
            <p className="text-xs break-all text-muted">{config.url}</p>
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button variant="outline" size="sm" onClick={() => requestSync(0)} disabled={sync.status === 'syncing'}>
            <RefreshCw size={14} className={sync.status === 'syncing' ? 'animate-spin' : undefined} /> Sync now
          </Button>
          <Button variant="outline" size="sm" onClick={() => { if (confirm('Stop syncing this device? Everything stays on it; it just stops sending and receiving changes.')) { disconnect(); setConfig(null); } }}>
            <Link2Off size={14} /> Disconnect
          </Button>
        </div>
      </div>
      <p role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
        {sync.status === 'error' || sync.status === 'offline'
          ? <span className={sync.status === 'error' ? 'text-red-500' : 'text-amber-500'}>{sync.error ?? 'Offline'}. Changes are kept here and will sync later.</span>
          : <span className="inline-flex items-center gap-1 text-emerald-500"><Check size={13} /> {sync.status === 'syncing' ? 'Syncing…' : 'Up to date'}</span>}
        <span>Last synced: {ago(sync.lastSyncedAt)}</span>
        {sync.pending > 0 && <span>{sync.pending} change{sync.pending === 1 ? '' : 's'} waiting</span>}
        {sync.skippedFiles > 0 && <span>{sync.skippedFiles} file{sync.skippedFiles === 1 ? '' : 's'} over {MAX_FILE_BYTES / 1024 / 1024} MB stay on this device</span>}
      </p>
    </div>
  );
}
