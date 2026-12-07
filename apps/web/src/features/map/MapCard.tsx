import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Card, LinkButton } from '../../components/ui';
import { LENSES } from '../../lib/mindmap';
import { useUI } from '../../lib/store';
import type { Knowledge } from '../../lib/useKnowledge';
import { MapBar } from './MapBar';
import { MindMap } from './MindMap';

export function MapCard({ k }: { k: Knowledge }) {
  const [query, setQuery] = useState('');
  const { mapLens, mapThen, setView } = useUI();
  const lens = LENSES.find((l) => l.id === mapLens)!.label.toLowerCase();
  const then = mapThen ? `, then ${LENSES.find((l) => l.id === mapThen)!.label.toLowerCase()}` : '';
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-4 pt-4 sm:px-5">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight">Knowledge map</h2>
          <p className="mt-0.5 text-xs text-subtle">Grouped by {lens}{then}. Tap a branch to open it, tap an item to see it. Pinch to zoom.</p>
        </div>
        <LinkButton onClick={() => setView('explore')}>Full view <ChevronRight size={14} /></LinkButton>
      </div>
      <div className="px-4 pt-3 pb-3 sm:px-5">
        <MapBar k={k} query={query} onQuery={setQuery} />
      </div>
      <MindMap k={k} query={query} className="h-[62dvh] min-h-[420px] border-t border-line md:h-[560px]" />
    </Card>
  );
}
