'use client';

import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { api, newIdempotencyKey } from '@/lib/api';
import { bookmarksFor, type Book, type BookDetail, type BookmarkRecord, type BookPage, type Category, type PositionRecord, type SearchResult } from '@/lib/library';
import { useSession } from '../session';
import { useEnqueue, useLocalRecords } from '../sync-provider';

// Keys start with 'library' so sync pulls of library_* refresh them.
const LONG = 30 * 60_000;
export const useCategories = () => useQuery({ queryKey: ['library', 'categories'], queryFn: () => api<Category[]>('/library/categories'), staleTime: LONG });

export function useBooks(f: { categoryId?: string; q?: string }) {
  return useInfiniteQuery({
    queryKey: ['library', 'books', f.categoryId ?? '', f.q ?? ''],
    queryFn: ({ pageParam }) => api<BookPage>('/library/books', { query: { categoryId: f.categoryId || undefined, q: f.q || undefined, limit: 20, cursor: pageParam || undefined } }),
    initialPageParam: '',
    getNextPageParam: (p) => p.nextCursor ?? undefined,
    staleTime: 5 * 60_000,
  });
}

/** Book detail; the signed PDF URLs expire after an hour, so refresh well before. */
export const useBook = (id: string) => useQuery({ queryKey: ['library', 'book', id], queryFn: () => api<BookDetail>(`/library/books/${id}`), staleTime: 20 * 60_000 });

export function useRecent() {
  const { signedIn } = useSession();
  return useQuery({ queryKey: ['library', 'recent'], queryFn: () => api<Book[]>('/library/recent'), enabled: signedIn });
}

export function useBookSearch(id: string, q: string) {
  const term = q.trim();
  return useQuery({ queryKey: ['library', 'search', id, term], queryFn: () => api<SearchResult>(`/library/books/${id}/search`, { query: { q: term } }), enabled: term.length >= 2, staleTime: LONG });
}

/** Last read position: local (outbox/mirror) first, so it works offline. */
export function usePosition(bookId: string) {
  const { signedIn } = useSession();
  const local = useLocalRecords<PositionRecord>('library_positions');
  const enqueue = useEnqueue();
  const mine = signedIn ? local.data?.find((r) => r.id === bookId) : undefined;
  return {
    ready: !signedIn || !local.isPending,
    page: mine?.page ?? null,
    zoom: mine?.zoom ?? null,
    save: (page: number, zoom: number) => (signedIn ? enqueue('library_positions', { id: bookId, bookId, page, zoom }) : Promise.resolve(null)),
  };
}

export function useBookmarks(bookId: string) {
  const { signedIn } = useSession();
  const local = useLocalRecords<BookmarkRecord>('library_bookmarks');
  const enqueue = useEnqueue();
  const all = signedIn ? (local.data ?? []) : [];
  const list = bookmarksFor(all, bookId);
  return {
    list,
    add: (page: number, label: string | null) => enqueue('library_bookmarks', { id: newIdempotencyKey(), bookId, page, label }),
    remove: (id: string) => enqueue('library_bookmarks', { id, bookId, deleted: true }),
  };
}
