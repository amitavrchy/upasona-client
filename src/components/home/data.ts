'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { CommunityEvent } from '@/lib/community';
import type { Book } from '@/lib/library';
import type { Video } from '@/lib/videos';
import { useSession } from '../session';

/** The next events, soonest first (shared by the headlines, the hero, the feed and the songothon tab). */
export function useUpcomingEvents() {
  const { signedIn } = useSession();
  return useQuery({ queryKey: ['events', 'upcoming', signedIn], queryFn: () => api<CommunityEvent[]>('/events', { query: { limit: 6 } }), staleTime: 5 * 60_000 });
}

export const useLatestBooks = () => useQuery({ queryKey: ['library', 'latest'], queryFn: () => api<{ items: Book[] }>('/library/books', { query: { limit: 4 } }), staleTime: 10 * 60_000 });

/** Videos may be premium-only: the feed simply leaves them out then. */
export function useLatestVideos() {
  const { signedIn } = useSession();
  return useQuery({ queryKey: ['videos', 'latest', signedIn], queryFn: () => api<Video[]>('/videos', { query: { limit: 4 } }), staleTime: 10 * 60_000, retry: false });
}
