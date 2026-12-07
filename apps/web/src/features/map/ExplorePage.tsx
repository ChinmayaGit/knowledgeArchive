import { useState } from 'react';
import type { Knowledge } from '../../lib/useKnowledge';
import { MapBar } from './MapBar';
import { MindMap } from './MindMap';

export function ExplorePage({ k }: { k: Knowledge }) {
  const [query, setQuery] = useState('');
  return (
    <div className="flex h-full flex-col gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Explore</h1>
        <p className="mt-1 text-sm text-muted">One map, many angles. Group by category, type, source, tool or tag, and combine two.</p>
      </div>
      <MapBar k={k} query={query} onQuery={setQuery} />
      <MindMap k={k} query={query} fullscreenable={false} minimap className="min-h-[460px] flex-1 overflow-hidden rounded-2xl border border-line bg-card" />
    </div>
  );
}
