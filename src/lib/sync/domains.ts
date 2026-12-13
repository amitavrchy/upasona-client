/** Sync domains the client works with (names registered by the API's SyncRegistry). */
export const SYNC_DOMAINS = [
  'upasona_logs',
  'upasona_settings',
  'pranayam_sessions',
  'ashtanga_days',
  'ashtanga_journal',
  'scripture_enrollments',
  'scripture_bookmarks',
  'scripture_notes',
  'scripture_reads',
  'library_positions',
  'library_bookmarks',
  'audio_playlists',
  'audio_favorites',
  'video_favorites',
  'name_favorites',
  'sanskrit_srs',
  'kids_progress',
] as const;
export type SyncDomain = (typeof SYNC_DOMAINS)[number];

const ROOT: Record<string, string> = { name: 'names', video: 'videos' };

/** First React Query key segment for a domain's screens (`scripture_bookmarks` → `scripture`). */
export function queryRootFor(domain: string) {
  const head = domain.split('_')[0]!;
  return ROOT[head] ?? head;
}
