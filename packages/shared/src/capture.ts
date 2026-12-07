import type { ResourceType } from './types';

export interface CaptureDraft {
  type: ResourceType;
  title: string;
  url: string | null;
  site_name: string | null;
  source: string | null;
  description: string;
}

const IMAGE_EXT = /\.(png|jpe?g|gif|webp|svg|avif)$/i;
const FILE_EXT = /\.(pdf|docx?|xlsx?|pptx?|csv|zip|txt|md)$/i;
const AUDIO_EXT = /\.(mp3|wav|flac|m4a|ogg)$/i;
const ARTICLE_PATH = /\/(blog|articles?|posts?|news|docs?|learn|guides?|tutorials?)(\/|$)/i;
const GITHUB_RESERVED = new Set(['orgs', 'topics', 'settings', 'marketplace', 'explore', 'features', 'about']);

/**
 * Turns user input into a URL. Accepts bare domains ("github.com/x/y").
 * Returns null for anything that is not a plausible http(s) URL.
 */
export function normalizeUrl(input: string): URL | null {
  const raw = input.trim();
  if (!raw || /\s/.test(raw)) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (!url.hostname.includes('.') && url.hostname !== 'localhost') return null;
    url.hash = '';
    return url;
  } catch {
    return null;
  }
}

function bareHost(url: URL): string {
  return url.hostname.replace(/^(www|m|mobile)\./, '');
}

function isHost(url: URL, host: string): boolean {
  const h = bareHost(url);
  return h === host || h.endsWith(`.${host}`);
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * Derives what can be known from the URL alone, without fetching it:
 * type, source platform and a provisional title. Everything stays editable.
 */
export function draftFromUrl(url: URL): CaptureDraft {
  const href = url.toString();
  const host = bareHost(url);
  const seg = url.pathname.split('/').filter(Boolean);
  const d = (type: ResourceType, title: string, source: string | null): CaptureDraft => ({
    type, title, url: href, site_name: source ?? host, source, description: '',
  });

  if (isHost(url, 'music.youtube.com')) return d('music', 'YouTube Music track', 'YouTube Music');
  if (isHost(url, 'youtube.com') || host === 'youtu.be') {
    const videoId = host === 'youtu.be' ? seg[0] : url.searchParams.get('v') ?? (seg[0] === 'shorts' ? seg[1] : null);
    const channel = seg[0]?.startsWith('@') ? seg[0] : null;
    if (channel) return d('website', `YouTube channel ${channel}`, 'YouTube');
    return d('video', videoId ? `YouTube video ${videoId}` : 'YouTube video', 'YouTube');
  }
  if (isHost(url, 'instagram.com')) {
    if (seg[0] === 'reel' || seg[0] === 'reels' || seg[0] === 'tv') return d('video', 'Instagram reel', 'Instagram');
    if (seg[0] === 'p') return d('post', 'Instagram post', 'Instagram');
    return d('website', seg[0] ? `Instagram @${seg[0]}` : 'Instagram', 'Instagram');
  }
  if (isHost(url, 'x.com') || isHost(url, 'twitter.com')) {
    if (seg[1] === 'status') return d('post', `Post by @${seg[0]}`, 'X');
    return d('website', seg[0] ? `@${seg[0]} on X` : 'X', 'X');
  }
  if (isHost(url, 'linkedin.com')) {
    if (seg[0] === 'posts' || seg[0] === 'feed' || seg[0] === 'pulse') return d('post', 'LinkedIn post', 'LinkedIn');
    if (seg[0] === 'in' && seg[1]) return d('website', `LinkedIn profile ${seg[1]}`, 'LinkedIn');
    if (seg[0] === 'jobs') return d('website', 'LinkedIn job', 'LinkedIn');
    return d('website', 'LinkedIn', 'LinkedIn');
  }
  if (isHost(url, 'tiktok.com')) return d('video', seg[0]?.startsWith('@') ? `TikTok by ${seg[0]}` : 'TikTok video', 'TikTok');
  if (isHost(url, 'reddit.com')) return d('post', seg[0] === 'r' && seg[1] ? `r/${seg[1]} post` : 'Reddit post', 'Reddit');
  if (isHost(url, 'spotify.com')) return d('music', seg[0] ? `Spotify ${seg[0]}` : 'Spotify', 'Spotify');
  if (isHost(url, 'pinterest.com')) return d('image', 'Pinterest pin', 'Pinterest');
  if (host === 'github.com' && seg.length >= 2 && !GITHUB_RESERVED.has(seg[0])) return d('repo', `${seg[0]}/${seg[1]}`, 'GitHub');
  if (host === 'github.com') return d('website', seg[0] ? `${seg[0]} on GitHub` : 'GitHub', 'GitHub');

  const last = seg.at(-1) ?? '';
  const pretty = decodeURIComponent(last).replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ').trim();
  for (const [h, name] of [['medium.com', 'Medium'], ['dev.to', 'DEV'], ['substack.com', 'Substack'], ['hashnode.dev', 'Hashnode']] as const) {
    if (isHost(url, h)) return { ...d('article', pretty ? capitalize(pretty) : name, name) };
  }
  if (IMAGE_EXT.test(url.pathname)) return { ...d('image', pretty || host, null) };
  if (AUDIO_EXT.test(url.pathname)) return { ...d('music', pretty || host, null) };
  if (FILE_EXT.test(url.pathname)) return { ...d('file', pretty || host, null) };

  const title = pretty && seg.length > 0 ? `${capitalize(pretty)} · ${host}` : host;
  return d(ARTICLE_PATH.test(url.pathname) ? 'article' : 'website', title, null);
}

/** Plain text capture. "idea:" prefix marks an idea; first line becomes the title. */
export function draftFromText(text: string): CaptureDraft | null {
  const body = text.trim();
  if (!body) return null;
  const isIdea = /^idea\s*:/i.test(body);
  const cleaned = isIdea ? body.replace(/^idea\s*:\s*/i, '') : body;
  const [firstLine, ...rest] = cleaned.split('\n');
  const title = firstLine.length > 80 ? `${firstLine.slice(0, 77).trimEnd()}…` : firstLine;
  const description = firstLine.length > 80 ? cleaned : rest.join('\n').trim();
  return { type: isIdea ? 'idea' : 'note', title, url: null, site_name: null, source: null, description };
}
