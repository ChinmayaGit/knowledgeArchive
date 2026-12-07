import { cn } from '../../lib/cn';
import { Plus } from 'lucide-react';
import { Button, Skeleton } from '../../components/ui';
import { useUI } from '../../lib/store';
import type { Knowledge } from '../../lib/useKnowledge';
import { MapCard } from '../map/MapCard';
import { RecentList } from './RecentList';
import { Revisit } from './Revisit';
import { StatCards } from './StatCards';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export function Dashboard({ k }: { k: Knowledge }) {
  const requestCapture = useUI((s) => s.requestCapture);
  const railOpen = useUI((s) => s.railOpen);

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">Home</h1>
          <p className="mt-1 text-sm text-muted">{greeting()}. Everything you found, in one map.</p>
        </div>
        <Button onClick={requestCapture} className={cn('hidden sm:inline-flex', railOpen && 'xl:hidden')}><Plus size={16} /> Capture</Button>
      </div>

      {k.loading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[104px] rounded-2xl" />)}</div>
          <Skeleton className="h-[640px] rounded-2xl" />
        </div>
      ) : (
        <>
          <StatCards k={k} />
          <MapCard k={k} />
          <div className="grid gap-4 lg:grid-cols-2">
            <RecentList k={k} />
            <Revisit k={k} />
          </div>
        </>
      )}
    </div>
  );
}
