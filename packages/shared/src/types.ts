/** Fields every synced entity carries (see docs/DATABASE.md). */
export interface EntityBase {
  id: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  revision: number;
}

/** Built-in types. Users can add their own; any string is a valid type. */
export const BUILTIN_TYPES = ['website', 'video', 'repo', 'article', 'post', 'note', 'idea', 'image', 'file', 'music'] as const;
export type BuiltinType = (typeof BUILTIN_TYPES)[number];
export type ResourceType = string;

export const TYPE_LABELS: Record<BuiltinType, string> = {
  website: 'Website',
  video: 'Video',
  repo: 'Repository',
  article: 'Article',
  post: 'Post',
  note: 'Note',
  idea: 'Idea',
  image: 'Image',
  file: 'File',
  music: 'Music',
};

export function typeLabel(type: string): string {
  return (TYPE_LABELS as Record<string, string>)[type] ?? type;
}

/** Suggested sources. Users can type any other. */
export const SUGGESTED_SOURCES = ['Instagram', 'YouTube', 'X', 'LinkedIn', 'GitHub', 'Reddit', 'TikTok', 'Medium', 'Spotify', 'Pinterest', 'Friend', 'Book', 'Podcast'];

/** User-defined extra field, e.g. { label: 'Steps', value: 'Get map photo, build on map' }. */
export interface CustomField {
  id: string;
  label: string;
  value: string;
}

/** pending = captured but not yet reviewed in the Inbox. */
export type ResourceStatus = 'pending' | 'approved';

export const CATEGORY_COLORS = ['blue', 'violet', 'amber', 'pink', 'green', 'cyan', 'slate'] as const;
export type CategoryColor = (typeof CATEGORY_COLORS)[number];

export interface Category extends EntityBase {
  name: string;
  parent_id: string | null;
  color: CategoryColor;
  position: number;
  /** Set when this category was merged into another (duplicate from another device). */
  merged_into?: string | null;
}

export interface Resource extends EntityBase {
  type: ResourceType;
  status: ResourceStatus;
  title: string;
  url: string | null;
  site_name: string | null;
  /** Where it was found: Instagram, X, YouTube, a friend… */
  source: string | null;
  description: string;
  notes: string;
  tags: string[];
  /** Tools or software involved, e.g. Blender, Figma. */
  tools: string[];
  fields: CustomField[];
  /** A resource may live in many categories without being duplicated. */
  category_ids: string[];
  last_opened_at: string | null;
}

export const CONNECTION_TYPES = [
  'related_to',
  'inspired_by',
  'parent_of',
  'part_of',
  'alternative_to',
  'depends_on',
  'follow_up_to',
] as const;
export type ConnectionType = (typeof CONNECTION_TYPES)[number];

export const CONNECTION_LABELS: Record<ConnectionType, string> = {
  related_to: 'Related to',
  inspired_by: 'Inspired by',
  parent_of: 'Parent of',
  part_of: 'Part of',
  alternative_to: 'Alternative to',
  depends_on: 'Depends on',
  follow_up_to: 'Follow-up to',
};

/** Graph relationship, separate from the category hierarchy. */
export interface Connection extends EntityBase {
  source_id: string;
  target_id: string;
  type: ConnectionType;
  label: string | null;
}

export interface Attachment extends EntityBase {
  resource_id: string;
  name: string;
  mime: string;
  size: number;
  blob: Blob;
}
