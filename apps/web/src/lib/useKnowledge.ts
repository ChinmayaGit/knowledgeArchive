import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Category, Connection, Resource } from '@knowledge-archive/shared';
import { db } from './db';

export interface Knowledge {
  loading: boolean;
  resources: Resource[];
  approved: Resource[];
  pending: Resource[];
  categories: Category[];
  topCategories: Category[];
  categoryById: Map<string, Category>;
  connections: Connection[];
  /** Top-level ancestor of a category, used for colour and grouping. */
  rootOf: (categoryId: string) => Category | undefined;
}

const alive = <T extends { deleted_at: string | null }>(rows: T[] | undefined) => (rows ?? []).filter((r) => !r.deleted_at);

export function useKnowledge(): Knowledge {
  const resourcesRaw = useLiveQuery(() => db.resources.orderBy('created_at').reverse().toArray(), []);
  const categoriesRaw = useLiveQuery(() => db.categories.orderBy('position').toArray(), []);
  const connectionsRaw = useLiveQuery(() => db.connections.toArray(), []);

  return useMemo(() => {
    const resources = alive(resourcesRaw);
    const categories = alive(categoriesRaw);
    const categoryById = new Map(categories.map((c) => [c.id, c]));
    const rootOf = (id: string) => {
      let c = categoryById.get(id);
      while (c?.parent_id) c = categoryById.get(c.parent_id);
      return c;
    };
    const ids = new Set(resources.map((r) => r.id));
    return {
      loading: resourcesRaw === undefined || categoriesRaw === undefined || connectionsRaw === undefined,
      resources,
      approved: resources.filter((r) => r.status === 'approved'),
      pending: resources.filter((r) => r.status === 'pending'),
      categories,
      topCategories: categories.filter((c) => !c.parent_id),
      categoryById,
      connections: alive(connectionsRaw).filter((c) => ids.has(c.source_id) && ids.has(c.target_id)),
      rootOf,
    };
  }, [resourcesRaw, categoriesRaw, connectionsRaw]);
}
