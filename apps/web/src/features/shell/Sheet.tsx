import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

/** Bottom sheet on mobile, right-hand drawer from md up. */
export function Sheet({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={onClose} />
      <div
        className={`animate-sheet-up md:animate-slide-in absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col rounded-t-3xl border border-line bg-panel pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:right-0 md:left-auto md:max-h-none md:w-full md:rounded-none md:border-y-0 md:border-r-0 ${wide ? 'md:max-w-lg' : 'md:max-w-md'}`}
      >
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line-strong md:hidden" />
        <div className="flex items-center justify-between px-5 pt-3 pb-2 md:pt-5">
          <h2 className="text-base font-semibold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="grid size-8 place-items-center rounded-lg text-muted hover:bg-hover hover:text-fg">
            <X size={18} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
