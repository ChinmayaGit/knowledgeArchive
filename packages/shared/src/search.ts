import { typeLabel, type Category, type Resource } from './types';

export interface SearchHit {
  resource: Resource;
  score: number;
}

const WEIGHTS = { title: 4, tags: 3, tools: 3, category: 2, source: 2, type: 2, site: 1, fields: 1, description: 1, notes: 1, url: 1 } as const;

export function tokenize(query: string): string[] {
  return query
    .toLowerCase()
    .split(/[^\p{L}\p{N}#+.]+/u)
    .map((t) => t.replace(/^[.#]+|[.]+$/g, ''))
    .filter((t) => t.length > 1);
}

/**
 * Keyword search across titles, descriptions, notes, tags, tools, source, type,
 * custom fields, categories and URLs.
 * Every token must match somewhere; the score ranks by where it matched.
 * Kept pure so the same function can run in the browser or the API.
 */
export function searchResources(
  resources: Resource[],
  categories: Category[],
  query: string,
): SearchHit[] {
  const tokens = tokenize(query);
  if (tokens.length === 0) return [];
  const categoryName = new Map(categories.map((c) => [c.id, c.name.toLowerCase()]));

  const hits: SearchHit[] = [];
  for (const r of resources) {
    if (r.deleted_at) continue;
    const fields = {
      title: r.title.toLowerCase(),
      tags: r.tags.join(' ').toLowerCase(),
      category: r.category_ids.map((id) => categoryName.get(id) ?? '').join(' '),
      tools: (r.tools ?? []).join(' ').toLowerCase(),
      source: (r.source ?? '').toLowerCase(),
      type: typeLabel(r.type).toLowerCase(),
      site: (r.site_name ?? '').toLowerCase(),
      fields: (r.fields ?? []).map((f) => `${f.label} ${f.value}`).join(' ').toLowerCase(),
      description: r.description.toLowerCase(),
      notes: r.notes.toLowerCase(),
      url: (r.url ?? '').toLowerCase(),
    };
    let score = 0;
    let allMatched = true;
    for (const token of tokens) {
      let tokenScore = 0;
      for (const key of Object.keys(fields) as (keyof typeof fields)[]) {
        if (fields[key].includes(token)) tokenScore += WEIGHTS[key];
      }
      if (tokenScore === 0) {
        allMatched = false;
        break;
      }
      score += tokenScore;
    }
    if (allMatched) hits.push({ resource: r, score });
  }
  return hits.sort((a, b) => b.score - a.score || b.resource.updated_at.localeCompare(a.resource.updated_at));
}
