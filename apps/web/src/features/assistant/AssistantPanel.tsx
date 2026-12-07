import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Search } from 'lucide-react';
import { searchResources, type Resource } from '@knowledge-archive/shared';
import { Logo } from '../../components/Logo';
import { ResourceIcon } from '../../components/ResourceIcon';
import { useUI } from '../../lib/store';
import type { Knowledge } from '../../lib/useKnowledge';

interface Message { id: number; role: 'user' | 'assistant'; text: string; results?: Resource[] }

const SUGGESTIONS = ['interview prep', 'react', 'investing', 'travel'];

/**
 * "Ask your knowledge". Today this answers with local keyword search over saved
 * resources only. It never invents content. Phase 3 adds AI answers behind consent.
 */
export function AssistantPanel({ k }: { k: Knowledge }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const openResource = useUI((s) => s.openResource);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  const ask = (q: string) => {
    const question = q.trim();
    if (!question) return;
    const results = searchResources(k.approved, k.categories, question).slice(0, 5).map((h) => h.resource);
    const text = results.length
      ? `Found ${results.length} saved resource${results.length === 1 ? '' : 's'} about “${question}”:`
      : `Nothing you've saved matches “${question}” yet. Try a broader word, or capture something new.`;
    const id = Date.now();
    setMessages((m) => [...m, { id, role: 'user', text: question }, { id: id + 1, role: 'assistant', text, results }]);
    setInput('');
  };

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center justify-between px-5 pt-5 pb-3">
        <h2 className="text-[15px] font-semibold">Ask your knowledge</h2>
        <span className="rounded-md bg-hover px-1.5 py-0.5 text-[10px] font-medium text-subtle">On device</span>
      </header>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 pb-3">
        {messages.length === 0 ? (
          <div className="flex gap-3">
            <div className="shrink-0"><Logo size={26} /></div>
            <div className="text-sm leading-relaxed text-muted">
              <p className="text-fg">Ask about anything you've saved.</p>
              <p className="mt-1">I search titles, notes, tags and categories, and only show what's in your library.</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {SUGGESTIONS.map((s) => (
                  <button key={s} onClick={() => ask(s)} className="rounded-full border border-line px-2.5 py-1 text-xs text-muted transition-colors hover:border-line-strong hover:text-fg">
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((m) =>
            m.role === 'user' ? (
              <div key={m.id} className="animate-fade-up flex justify-end">
                <p className="max-w-[85%] rounded-2xl rounded-br-md bg-accent px-3.5 py-2.5 text-sm text-white">{m.text}</p>
              </div>
            ) : (
              <div key={m.id} className="animate-fade-up flex gap-3">
                <div className="shrink-0"><Logo size={26} /></div>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="leading-relaxed">{m.text}</p>
                  {!!m.results?.length && (
                    <ul className="mt-2 space-y-0.5">
                      {m.results.map((r) => (
                        <li key={r.id}>
                          <button onClick={() => openResource(r.id)} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-muted transition-colors hover:bg-hover hover:text-fg">
                            <ResourceIcon type={r.type} size={14} className="shrink-0" />
                            <span className="truncate">{r.title}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ),
          )
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); ask(input); }} className="mx-5 mb-4 flex items-center gap-2 rounded-2xl border border-line bg-card p-1.5 pl-3.5 focus-within:border-line-strong">
        <Search size={15} className="shrink-0 text-subtle" />
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask anything…" aria-label="Ask your knowledge" className="min-w-0 flex-1 bg-transparent text-sm placeholder:text-subtle focus:outline-none" />
        <button type="submit" disabled={!input.trim()} aria-label="Ask" className="grid size-8 place-items-center rounded-full bg-accent text-white transition-opacity disabled:opacity-40">
          <ArrowUp size={16} />
        </button>
      </form>
    </section>
  );
}
