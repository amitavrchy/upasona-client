'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';
import { api, newIdempotencyKey } from '@/lib/api';
import { bookmarkOps, notesByVerse, type BookmarkRecord, type BookmarkRow, type ChapterResponse, type Enrollment, type NoteRecord, type Plan, type Progress, type Reading, type SearchHit, type Text, type TextDetail } from '@/lib/scripture';
import { useSession } from '../session';
import { useEnqueue, useLocalRecords } from '../sync-provider';

// Keys start with 'scripture' so sync pulls of scripture_* refresh them.
export const SK = {
  texts: ['scripture', 'texts'] as const,
  text: (slug: string) => ['scripture', 'text', slug] as const,
  chapter: (slug: string, n: number) => ['scripture', 'chapter', slug, n] as const,
  search: (q: string) => ['scripture', 'search', q] as const,
  plans: ['scripture', 'plans'] as const,
  enrollments: ['scripture', 'enrollments'] as const,
  reading: (id: string, day?: number) => ['scripture', 'reading', id, day ?? 'current'] as const,
  progress: ['scripture', 'progress'] as const,
  bookmarks: ['scripture', 'bookmarks'] as const,
};

export const useTexts = () => useQuery({ queryKey: SK.texts, queryFn: () => api<Text[]>('/scripture/texts'), staleTime: 30 * 60_000 });
export const useText = (slug: string) => useQuery({ queryKey: SK.text(slug), queryFn: () => api<TextDetail>(`/scripture/texts/${encodeURIComponent(slug)}`), staleTime: 30 * 60_000 });
export const useChapter = (slug: string, n: number) =>
  useQuery({ queryKey: SK.chapter(slug, n), queryFn: () => api<ChapterResponse>(`/scripture/texts/${encodeURIComponent(slug)}/chapters/${n}`), staleTime: 30 * 60_000 });
export const usePlans = () => useQuery({ queryKey: SK.plans, queryFn: () => api<Plan[]>('/scripture/plans'), staleTime: 30 * 60_000 });

export function useSearch(q: string) {
  const term = q.trim();
  return useQuery({ queryKey: SK.search(term), queryFn: () => api<SearchHit[]>('/scripture/search', { query: { q: term, limit: 30 } }), enabled: term.length >= 2, staleTime: 5 * 60_000, meta: { persist: false } });
}

export function useProgress() {
  const { signedIn } = useSession();
  return useQuery({ queryKey: SK.progress, queryFn: () => api<Progress>('/scripture/progress'), enabled: signedIn });
}

export function useBookmarkList() {
  const { signedIn } = useSession();
  return useQuery({ queryKey: SK.bookmarks, queryFn: () => api<BookmarkRow[]>('/scripture/bookmarks'), enabled: signedIn });
}

export function useEnrollments() {
  const { signedIn } = useSession();
  return useQuery({ queryKey: SK.enrollments, queryFn: () => api<Enrollment[]>('/scripture/enrollments'), enabled: signedIn });
}

export function useReading(id: string, day?: number, active = true) {
  const { signedIn } = useSession();
  return useQuery({ queryKey: SK.reading(id, day), queryFn: () => api<Reading>(`/scripture/enrollments/${id}/reading`, { query: { day } }), enabled: signedIn && active, placeholderData: (p) => p });
}

/** Enrollment actions (online). Every success refreshes plans, progress and readings. */
export function useEnrollmentAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (a: { kind: 'enroll'; planId: string; reminderTime?: string | null } | { kind: 'complete'; id: string; day: number } | { kind: 'pause' | 'resume' | 'delete'; id: string } | { kind: 'catchUp'; id: string; strategy: 'shift' | 'combine' } | { kind: 'reminder'; id: string; reminderTime: string | null }) => {
      switch (a.kind) {
        case 'enroll':
          return api<Enrollment>('/scripture/enrollments', { method: 'POST', body: { planId: a.planId, ...(a.reminderTime ? { reminderTime: a.reminderTime } : {}) } });
        case 'complete':
          return api<Enrollment>(`/scripture/enrollments/${a.id}/days/${a.day}/complete`, { method: 'POST' });
        case 'pause':
        case 'resume':
          return api<Enrollment>(`/scripture/enrollments/${a.id}/${a.kind}`, { method: 'POST' });
        case 'delete':
          return api(`/scripture/enrollments/${a.id}`, { method: 'DELETE' });
        case 'catchUp':
          return api<Enrollment>(`/scripture/enrollments/${a.id}/catch-up`, { method: 'POST', body: { strategy: a.strategy } });
        case 'reminder':
          return api<Enrollment>(`/scripture/enrollments/${a.id}`, { method: 'PATCH', body: { reminderTime: a.reminderTime } });
      }
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: SK.enrollments });
      void qc.invalidateQueries({ queryKey: ['scripture', 'reading'] });
    },
  });
}

// ---- Bookmarks, notes and reads: through the sync outbox, so they work offline ----

export function useBookmarks() {
  const { signedIn } = useSession();
  const enqueue = useEnqueue();
  const local = useLocalRecords<BookmarkRecord>('scripture_bookmarks');
  const records = signedIn ? (local.data ?? []) : [];
  const marked = new Set(records.filter((r) => !r.deleted).map((r) => r.verseId));
  const toggle = async (verseId: string) => {
    for (const op of bookmarkOps(records, verseId, newIdempotencyKey)) await enqueue('scripture_bookmarks', op);
  };
  return { marked, toggle };
}

export function useNotes() {
  const { signedIn } = useSession();
  const enqueue = useEnqueue();
  const local = useLocalRecords<NoteRecord & { clientUpdatedAt?: string }>('scripture_notes');
  const byVerse = notesByVerse(signedIn ? (local.data ?? []) : []);
  const save = async (verseId: string, body: string) => {
    const existing = byVerse.get(verseId);
    const text = body.trim();
    if (!text) {
      if (existing) await enqueue('scripture_notes', { id: existing.id, verseId, deleted: true });
      return;
    }
    await enqueue('scripture_notes', { id: existing?.id ?? newIdempotencyKey(), verseId, body: text });
  };
  return { byVerse, save, all: [...byVerse.values()] };
}

/** Marks verses read once they have been on screen for a moment (batched through sync). */
export function useMarkRead() {
  const { signedIn } = useSession();
  const enqueue = useEnqueue();
  const seen = useRef(new Set<string>());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const t = timers.current;
    return () => t.forEach((id) => clearTimeout(id));
  }, []);
  return useCallback(
    (el: HTMLElement | null, verseId: string) => {
      if (!el || !signedIn || seen.current.has(verseId) || typeof IntersectionObserver === 'undefined') return;
      const io = new IntersectionObserver(
        ([entry]) => {
          if (entry?.isIntersecting) {
            timers.current.set(
              verseId,
              setTimeout(() => {
                if (seen.current.has(verseId)) return;
                seen.current.add(verseId);
                io.disconnect();
                void enqueue('scripture_reads', { id: verseId, verseId });
              }, 2500),
            );
          } else {
            clearTimeout(timers.current.get(verseId));
          }
        },
        { threshold: 0.6 },
      );
      io.observe(el);
    },
    [signedIn, enqueue],
  );
}
