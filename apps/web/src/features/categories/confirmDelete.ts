import type { Category, Resource } from '@knowledge-archive/shared';
import { categorySubtree, itemsOnlyIn } from '../../lib/repository';

/** Asks before deleting a category, saying exactly what goes with it. */
export function confirmDeleteCategory(categories: Category[], resources: Resource[], id: string, name: string): boolean {
  const subs = categorySubtree(categories, id).size - 1;
  const items = itemsOnlyIn(categories, resources, id).length;
  const parts = [
    subs ? `${subs} subcategor${subs === 1 ? 'y' : 'ies'}` : '',
    items ? `${items} saved item${items === 1 ? '' : 's'}` : '',
  ].filter(Boolean);
  return confirm(parts.length
    ? `Delete “${name}” with its ${parts.join(' and ')}? Items that are also in another category are kept there.`
    : `Delete “${name}”?`);
}
