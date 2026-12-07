import { describe, expect, it } from 'vitest';
import { draftFromText, draftFromUrl, normalizeUrl, searchResources, type Category, type Resource } from '@knowledge-archive/shared';

const draft = (s: string) => draftFromUrl(normalizeUrl(s)!);

describe('normalizeUrl', () => {
  it('adds https to bare domains and strips hashes', () => {
    expect(normalizeUrl('github.com/xyflow/xyflow#readme')?.toString()).toBe('https://github.com/xyflow/xyflow');
  });
  it('rejects text, unsupported schemes and dotless hosts', () => {
    expect(normalizeUrl('just some words')).toBeNull();
    expect(normalizeUrl('javascript:alert(1)')).toBeNull();
    expect(normalizeUrl('ftp://example.com')).toBeNull();
    expect(normalizeUrl('notaurl')).toBeNull();
    expect(normalizeUrl('')).toBeNull();
  });
});

describe('draftFromUrl', () => {
  it('detects YouTube videos, shorts and channels with source', () => {
    expect(draft('https://www.youtube.com/watch?v=abc123')).toMatchObject({ type: 'video', source: 'YouTube', title: 'YouTube video abc123' });
    expect(draft('https://youtu.be/xyz')).toMatchObject({ type: 'video', title: 'YouTube video xyz' });
    expect(draft('https://youtube.com/shorts/s1')).toMatchObject({ type: 'video', title: 'YouTube video s1' });
    expect(draft('https://m.youtube.com/@Fireship')).toMatchObject({ type: 'website', source: 'YouTube', title: 'YouTube channel @Fireship' });
  });
  it('detects Instagram reels, posts and profiles', () => {
    expect(draft('https://www.instagram.com/reel/C1abc/')).toMatchObject({ type: 'video', source: 'Instagram', title: 'Instagram reel' });
    expect(draft('instagram.com/p/xyz')).toMatchObject({ type: 'post', source: 'Instagram' });
    expect(draft('https://instagram.com/blender.daily')).toMatchObject({ type: 'website', title: 'Instagram @blender.daily' });
  });
  it('detects X / Twitter, LinkedIn, TikTok, Reddit and Spotify', () => {
    expect(draft('https://x.com/levelsio/status/123')).toMatchObject({ type: 'post', source: 'X', title: 'Post by @levelsio' });
    expect(draft('https://twitter.com/levelsio')).toMatchObject({ type: 'website', source: 'X' });
    expect(draft('https://www.linkedin.com/posts/someone_activity-1')).toMatchObject({ type: 'post', source: 'LinkedIn' });
    expect(draft('https://www.linkedin.com/in/jane-doe/')).toMatchObject({ type: 'website', title: 'LinkedIn profile jane-doe' });
    expect(draft('https://www.tiktok.com/@chef/video/1')).toMatchObject({ type: 'video', source: 'TikTok' });
    expect(draft('https://reddit.com/r/blender/comments/1')).toMatchObject({ type: 'post', title: 'r/blender post' });
    expect(draft('https://open.spotify.com/track/1')).toMatchObject({ type: 'music', source: 'Spotify' });
  });
  it('detects GitHub repositories but not reserved GitHub pages', () => {
    expect(draft('https://github.com/ollama/ollama/tree/main')).toMatchObject({ type: 'repo', source: 'GitHub', title: 'ollama/ollama' });
    expect(draft('https://github.com/topics/react').type).toBe('website');
    expect(draft('https://github.com/ollama').type).toBe('website');
  });
  it('classifies articles, images, audio and files; plain sites have no source', () => {
    expect(draft('https://medium.com/@a/some-post')).toMatchObject({ type: 'article', source: 'Medium' });
    expect(draft('https://example.com/blog/how-to-learn-rust')).toMatchObject({ type: 'article', title: 'How to learn rust · example.com' });
    expect(draft('https://example.com/a/photo.png').type).toBe('image');
    expect(draft('https://example.com/a/song.mp3').type).toBe('music');
    expect(draft('https://example.com/resume.pdf')).toMatchObject({ type: 'file', title: 'resume' });
    expect(draft('https://www.levels.fyi')).toMatchObject({ type: 'website', title: 'levels.fyi', source: null });
  });
});

describe('draftFromText', () => {
  it('uses the first line as title', () => {
    expect(draftFromText('Buy a bike\nCompare gravel bikes')).toMatchObject({ type: 'note', title: 'Buy a bike', description: 'Compare gravel bikes' });
  });
  it('marks idea: prefixes as ideas', () => {
    expect(draftFromText('Idea: app for receipts')).toMatchObject({ type: 'idea', title: 'app for receipts' });
  });
  it('truncates long single lines and keeps the full text', () => {
    const long = 'x'.repeat(120);
    const d = draftFromText(long)!;
    expect(d.title.length).toBeLessThanOrEqual(80);
    expect(d.description).toBe(long);
  });
  it('returns null for blank input', () => {
    expect(draftFromText('   ')).toBeNull();
  });
});

describe('searchResources', () => {
  const base = { created_at: '2026-01-01', deleted_at: null, revision: 1, notes: '', site_name: null, source: null, tools: [] as string[], fields: [] as Resource['fields'], url: null, last_opened_at: null, status: 'approved' as const, type: 'note' };
  const cats: Category[] = [{ id: 'c1', name: 'Interview Preparation', parent_id: null, color: 'violet', position: 0, created_at: '', updated_at: '', deleted_at: null, revision: 1 }];
  const resources: Resource[] = [
    { ...base, id: 'a', updated_at: '2026-01-02', title: 'STAR method', description: 'behavioural answers', tags: ['interviews'], category_ids: ['c1'] },
    { ...base, id: 'b', updated_at: '2026-01-03', title: 'React docs', description: 'learn react', tags: ['react'], category_ids: [] },
    { ...base, id: 'c', updated_at: '2026-01-04', title: 'React interview questions', description: '', tags: [], category_ids: [], deleted_at: '2026-02-01' },
  ];

  it('matches categories, tags and descriptions', () => {
    expect(searchResources(resources, cats, 'interview').map((h) => h.resource.id)).toEqual(['a']);
    expect(searchResources(resources, cats, 'behavioural').map((h) => h.resource.id)).toEqual(['a']);
  });
  it('requires every token and skips deleted resources', () => {
    expect(searchResources(resources, cats, 'react interview')).toEqual([]);
    expect(searchResources(resources, cats, 'react').map((h) => h.resource.id)).toEqual(['b']);
  });
  it('matches tools, source and custom fields', () => {
    const extra: Resource = { ...base, id: 'd', updated_at: '2026-01-05', title: 'City model', description: '', tags: [], category_ids: [], source: 'Instagram', tools: ['Blender'], fields: [{ id: 'f', label: 'Steps', value: 'extrude footprints' }] };
    const all = [...resources, extra];
    expect(searchResources(all, cats, 'blender').map((h) => h.resource.id)).toEqual(['d']);
    expect(searchResources(all, cats, 'instagram extrude').map((h) => h.resource.id)).toEqual(['d']);
  });
  it('returns nothing for empty queries', () => {
    expect(searchResources(resources, cats, ' ')).toEqual([]);
  });
});
