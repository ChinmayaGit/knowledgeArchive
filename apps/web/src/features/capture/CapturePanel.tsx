import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, FileUp, Globe, Loader2, StickyNote, Sparkles, TriangleAlert } from 'lucide-react';
import { Button } from '../../components/ui';
import { cn } from '../../lib/cn';
import { captureFile, captureText, captureUrl, type CaptureResult } from '../../lib/repository';
import { useUI } from '../../lib/store';

type Mode = 'web' | 'note' | 'file';
const TABS: { mode: Mode; label: string; icon: typeof Globe }[] = [
  { mode: 'web', label: 'Web', icon: Globe },
  { mode: 'note', label: 'Note', icon: StickyNote },
  { mode: 'file', label: 'File', icon: FileUp },
];

type Status = { kind: 'idle' } | { kind: 'saving' } | { kind: 'done'; title: string } | { kind: 'error'; message: string; existingId?: string };

export function CapturePanel({ autoFocus }: { autoFocus?: boolean }) {
  const [mode, setMode] = useState<Mode>('web');
  const [url, setUrl] = useState('');
  const [text, setText] = useState('');
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const urlRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const { captureTick, setView, setInboxTab, openResource } = useUI();

  useEffect(() => {
    if (captureTick === 0 && !autoFocus) return;
    setMode('web');
    requestAnimationFrame(() => urlRef.current?.focus());
  }, [captureTick, autoFocus]);

  const handle = async (run: () => Promise<CaptureResult>) => {
    setStatus({ kind: 'saving' });
    try {
      const result = await run();
      if (result.ok) {
        setStatus({ kind: 'done', title: result.resource.title });
        setUrl('');
        setText('');
      } else {
        setStatus({ kind: 'error', message: result.message, existingId: result.reason === 'duplicate' ? result.existing.id : undefined });
      }
    } catch (e) {
      setStatus({ kind: 'error', message: e instanceof Error ? e.message : 'Could not save. Try again.' });
    }
  };

  const saving = status.kind === 'saving';

  return (
    <section className="px-5 py-5">
      <h2 className="text-[15px] font-semibold">Capture</h2>
      <div role="tablist" className="mt-3 flex gap-1 border-b border-line">
        {TABS.map(({ mode: m, label, icon: Icon }) => (
          <button
            key={m}
            role="tab"
            aria-selected={mode === m}
            onClick={() => { setMode(m); setStatus({ kind: 'idle' }); }}
            className={cn(
              '-mb-px flex items-center gap-1.5 border-b-2 px-2.5 pb-2 text-sm transition-colors',
              mode === m ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-fg',
            )}
          >
            <Icon size={15} strokeWidth={1.75} /> {label}
          </button>
        ))}
      </div>

      <div className="mt-3">
        {mode === 'web' && (
          <form
            onSubmit={(e) => { e.preventDefault(); if (url.trim()) handle(() => captureUrl(url)); }}
            className="flex items-center gap-2 rounded-xl border border-line bg-card p-1.5 pl-3 focus-within:border-line-strong"
          >
            <input
              ref={urlRef}
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="Paste a link: article, YouTube, GitHub…"
              aria-label="URL to capture"
              inputMode="url"
              className="min-w-0 flex-1 bg-transparent text-sm placeholder:text-subtle focus:outline-none"
            />
            <Button type="submit" size="sm" disabled={!url.trim() || saving}>
              {saving ? <Loader2 size={14} className="animate-spin" /> : 'Save'}
            </Button>
          </form>
        )}

        {mode === 'note' && (
          <form onSubmit={(e) => { e.preventDefault(); handle(() => captureText(text)); }} className="space-y-2">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && text.trim()) handle(() => captureText(text)); }}
              rows={4}
              placeholder={'A thought, a plan, a memory…\nStart with "idea:" to save it as an idea.'}
              aria-label="Note to capture"
              className="w-full resize-none rounded-xl border border-line bg-card px-3 py-2.5 text-sm placeholder:text-subtle focus:border-line-strong focus:outline-none"
            />
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-subtle">⌘ + Enter to save</span>
              <Button type="submit" size="sm" disabled={!text.trim() || saving}>Save note</Button>
            </div>
          </form>
        )}

        {mode === 'file' && (
          <button
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handle(() => captureFile(f)); }}
            className="flex w-full flex-col items-center gap-1 rounded-xl border border-dashed border-line-strong px-4 py-5 text-center text-sm text-muted transition-colors hover:bg-hover"
          >
            <FileUp size={20} strokeWidth={1.6} />
            Drop a file or screenshot, or click to choose
            <span className="text-[11px] text-subtle">Stored on this device</span>
            <input ref={fileRef} type="file" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) handle(() => captureFile(f)); e.target.value = ''; }} />
          </button>
        )}
      </div>

      <div className="mt-3 min-h-5 text-xs" aria-live="polite">
        {status.kind === 'done' && (
          <p className="animate-fade-up flex items-center gap-1.5 text-emerald-500">
            <CheckCircle2 size={14} /> Saved to Inbox for review.
            <button onClick={() => { setInboxTab('history'); setView('inbox'); }} className="font-medium underline underline-offset-2">Review now</button>
          </p>
        )}
        {status.kind === 'error' && (
          <p className="animate-fade-up flex items-center gap-1.5 text-amber-500">
            <TriangleAlert size={14} /> {status.message}
            {status.existingId && (
              <button onClick={() => openResource(status.existingId!)} className="font-medium underline underline-offset-2">Open it</button>
            )}
          </p>
        )}
        {(status.kind === 'idle' || status.kind === 'saving') && (
          <p className="flex items-center gap-1.5 text-subtle">
            <Sparkles size={14} /> Turn anything into knowledge. You approve where it goes.
          </p>
        )}
      </div>
    </section>
  );
}
