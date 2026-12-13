// Scripture (F4): API shapes and pure helpers (unit-tested).
import type { LocalizedText } from './i18n';

type L = Partial<LocalizedText>;
export type Text = { id: string; slug: string; kind: string; title: L; description: L | null; tradition: string; verseCount: number; chapterCount: number; coverUrl: string | null; license?: string | null; attribution?: string | null; sourceName?: string | null };
export type ChapterSummary = { id: string; number: number; title: L | null; summary: L | null; verseCount: number };
export type Plan = { id: string; slug: string; textId: string | null; title: L; description: L | null; days: number; isCustom?: boolean };
export type TextDetail = Text & { chapters: ChapterSummary[]; plans: Plan[] };
export type Commentary = { id: string; verseId: string; author: string; tradition: string; body: L; license?: string | null; attribution?: string | null; sourceName?: string | null; sourceUrl?: string | null };
export type Verse = {
  id: string;
  textId: string;
  chapter: number;
  number: number;
  sortKey?: number;
  ref?: string;
  devanagari: string;
  transliteration: L | null;
  wordMeanings: { word: string; meaning: L }[] | null;
  translation: L | null;
  audioUrl: string | null;
  commentaries?: Commentary[];
  license?: string | null;
  attribution?: string | null;
  sourceName?: string | null;
};
export type ChapterResponse = { text: Pick<Text, 'id' | 'slug' | 'title'>; chapter: { id: string; number: number; title: L | null; summary: L | null }; verses: Verse[] };
export type SearchHit = Pick<Verse, 'id' | 'textId' | 'chapter' | 'number' | 'devanagari' | 'translation'>;
export type Enrollment = {
  id: string;
  planId: string;
  startedOn: string;
  status: 'active' | 'paused' | 'completed' | string;
  completedDays: number[];
  reminderTime: string | null;
  plan: Pick<Plan, 'id' | 'title' | 'days' | 'textId'>;
  currentDay: number;
  missedDays: number[];
  todayDone: boolean;
  progress: number;
  expectedEnd: string;
};
export type Reading = { enrollment: Enrollment; day: number; parts: { textId: string; title: L | null; verses: Verse[] }[] };
export type Progress = { lastRead: { verseId: string; textId: string; readAt: string; chapter: number; number: number } | null; texts: { textId: string; slug: string; title: L; read: number; total: number; share: number }[] };
export type BookmarkRow = { id: string; verseId: string; createdAt: string; textId: string; chapter: number; number: number; devanagari: string; translation: L | null };

/** Sync records as this device knows them. */
export type BookmarkRecord = { id: string; verseId: string; deleted?: boolean };
export type NoteRecord = { id: string; verseId: string; body: string };

/** Anchor id for a verse inside a chapter page. */
export const verseAnchor = (chapter: number, number: number) => `v${chapter}-${number}`;

/** Previous / next chapter numbers around `current` (chapters may skip numbers). */
export function chapterNav(chapters: { number: number }[], current: number) {
  const nums = chapters.map((c) => c.number).sort((a, b) => a - b);
  const i = nums.indexOf(current);
  return { prev: i > 0 ? nums[i - 1]! : null, next: i >= 0 && i < nums.length - 1 ? nums[i + 1]! : null };
}

/**
 * What to queue to flip a verse's bookmark: delete every local record for the verse
 * (two devices may have created different ids), or add one with a new id.
 */
export function bookmarkOps(records: BookmarkRecord[], verseId: string, newId: () => string): BookmarkRecord[] {
  const existing = records.filter((r) => r.verseId === verseId && !r.deleted);
  if (existing.length) return existing.map((r) => ({ id: r.id, verseId, deleted: true }));
  return [{ id: newId(), verseId }];
}

/** Newest note per verse. */
export function notesByVerse(notes: (NoteRecord & { clientUpdatedAt?: string })[]) {
  const out = new Map<string, NoteRecord & { clientUpdatedAt?: string }>();
  for (const n of notes) {
    const cur = out.get(n.verseId);
    if (!cur || (n.clientUpdatedAt ?? '') > (cur.clientUpdatedAt ?? '')) out.set(n.verseId, n);
  }
  return out;
}

/** "2.47" style reference. */
export const verseRef = (v: Pick<Verse, 'chapter' | 'number'>) => `${v.chapter}.${v.number}`;
