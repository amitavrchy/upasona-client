'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { recordingType, type AnswerResult, type Card, type Certificate, type Course, type CourseDetail, type Lesson, type Progress, type Test, type TestResult, type Verification, type Word } from '@/lib/sanskrit';
import { useSession } from '../session';

export const SK = {
  courses: ['sanskrit', 'courses'] as const,
  course: (slug: string) => ['sanskrit', 'course', slug] as const,
  lesson: (id: string) => ['sanskrit', 'lesson', id] as const,
  test: (id: string) => ['sanskrit', 'test', id] as const,
  progress: ['sanskrit', 'progress'] as const,
  word: ['sanskrit', 'word'] as const,
  due: ['sanskrit', 'due'] as const,
  summary: ['sanskrit', 'summary'] as const,
  certificates: ['sanskrit', 'certificates'] as const,
};

const LONG = 30 * 60_000;
export const useCourses = () => useQuery({ queryKey: SK.courses, queryFn: () => api<Course[]>('/sanskrit/courses'), staleTime: LONG });
export const useCourse = (slug: string) => useQuery({ queryKey: SK.course(slug), queryFn: () => api<CourseDetail>(`/sanskrit/courses/${encodeURIComponent(slug)}`), staleTime: LONG });
export const useWordOfDay = () => useQuery({ queryKey: SK.word, queryFn: () => api<Word>('/sanskrit/word-of-the-day'), staleTime: LONG });
export const useVerify = (code: string) => useQuery({ queryKey: ['sanskrit', 'verify', code], queryFn: () => api<Verification>(`/sanskrit/certificates/${encodeURIComponent(code)}/verify`) });

function useAuthed<T>(key: readonly unknown[], path: string, extra: { staleTime?: number } = {}) {
  const { signedIn } = useSession();
  return useQuery({ queryKey: key, queryFn: () => api<T>(path), enabled: signedIn, ...extra });
}
export const useLesson = (id: string) => useAuthed<Lesson>(SK.lesson(id), `/sanskrit/lessons/${id}`, { staleTime: LONG });
export const useTest = (id: string) => useAuthed<Test>(SK.test(id), `/sanskrit/tests/${id}`, { staleTime: LONG });
export const useLearnProgress = () => useAuthed<Progress>(SK.progress, '/sanskrit/progress');
export const useDueCards = () => useAuthed<{ today: string; cards: Card[] }>(SK.due, '/sanskrit/srs/due', { staleTime: Infinity });
export const useSrsSummary = () => useAuthed<{ total: number; due: number; mature: number }>(SK.summary, '/sanskrit/srs/summary');
export const useCertificates = () => useAuthed<Certificate[]>(SK.certificates, '/sanskrit/certificates');

/** Upload a pronunciation recording to the user's folder; null if storage refuses it. */
export async function uploadRecording(blob: Blob): Promise<string | null> {
  const type = recordingType(blob.type);
  if (!type || blob.size > 5_000_000 || !blob.size) return null;
  try {
    const { key, upload } = await api<{ key: string; upload: { url: string; method: string; headers: Record<string, string> } }>('/sanskrit/recordings/upload-url', {
      method: 'POST',
      body: { contentType: type, size: blob.size },
    });
    const res = await fetch(upload.url, { method: upload.method, headers: { 'content-type': type }, body: blob });
    return res.ok ? key : null;
  } catch {
    return null;
  }
}

export function useAnswer() {
  return useMutation({
    mutationFn: (a: { exerciseId: string; answer: unknown; recordingKey?: string | null }) =>
      api<AnswerResult>(`/sanskrit/exercises/${a.exerciseId}/answer`, { method: 'POST', body: { answer: a.answer, ...(a.recordingKey ? { recordingKey: a.recordingKey } : {}) } }),
  });
}

export function useCompleteLesson() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<{ lessonId: string; score: number; xp: number; next: { id: string; title: Lesson['title'] } | null }>(`/sanskrit/lessons/${id}/complete`, { method: 'POST' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: SK.progress });
      void qc.invalidateQueries({ queryKey: SK.summary });
    },
  });
}

export function useSubmitTest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (a: { id: string; answers: { exerciseId: string; answer: unknown }[] }) => api<TestResult>(`/sanskrit/tests/${a.id}/submit`, { method: 'POST', body: { answers: a.answers } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: SK.progress });
      void qc.invalidateQueries({ queryKey: SK.certificates });
    },
  });
}

export function useReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (a: { cardId: string; grade: number }) => api<{ applied: boolean; xp: number }>('/sanskrit/srs/review', { method: 'POST', body: { ...a, clientUpdatedAt: new Date().toISOString() } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: SK.summary }),
  });
}
