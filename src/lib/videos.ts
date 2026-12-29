// Video library (F15): types and pure helpers (unit-tested).
import type { LocalizedText } from './i18n';

type L = Partial<LocalizedText> & { bn: string };
export const VIDEO_CATEGORIES = ['discourse', 'guided_practice', 'pranayam', 'yoga', 'scripture', 'sanskrit', 'bhajan', 'festival', 'kids', 'sadhay_class', 'other'] as const;
export type VideoCategory = (typeof VIDEO_CATEGORIES)[number];
export type VideoProvider = 'upload' | 'youtube' | 'vimeo' | 'url';
export type Video = {
  id: string;
  slug: string;
  title: L;
  description: L | null;
  category: VideoCategory;
  tradition: string;
  language: string | null;
  provider: VideoProvider;
  externalUrl: string | null;
  durationSeconds: number | null;
  speaker: string | null;
  tags: string[];
  license: string;
  attribution: string | null;
  publishedAt: string | null;
  thumbnailUrl: string | null;
  embedUrl: string | null;
};
export type VideoDetail = Video & { streamUrl: string | null; downloadUrl: string | null; sourceName: string | null; sourceUrl: string | null; related: Video[] };

/** 75 → "1:15", 3725 → "1:02:05". */
export function duration(s: number | null | undefined) {
  if (!s || s < 0) return '';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(Math.floor(s % 60)).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

/** How to play a video: embedded iframe (YouTube/Vimeo), native <video>, or an external link. */
export function playback(v: Pick<VideoDetail, 'embedUrl' | 'streamUrl' | 'externalUrl'>): { kind: 'embed' | 'native' | 'link' | 'none'; src: string | null } {
  if (v.embedUrl) return { kind: 'embed', src: v.embedUrl };
  if (v.streamUrl) return { kind: 'native', src: v.streamUrl };
  if (v.externalUrl) return { kind: 'link', src: v.externalUrl };
  return { kind: 'none', src: null };
}

/** Adds autoplay-safe params to an embed URL (no related videos from other channels). */
export function embedSrc(url: string) {
  const u = new URL(url);
  if (u.hostname.includes('youtube')) {
    u.searchParams.set('rel', '0');
    u.searchParams.set('modestbranding', '1');
  } else if (u.hostname.includes('vimeo')) {
    u.searchParams.set('dnt', '1');
  }
  return u.toString();
}
