// Kids corner (F13): types and pure helpers (unit-tested).
import type { LocalizedText } from './i18n';

type L = Partial<LocalizedText> & { bn: string };
export type StorySummary = { id: string; slug: string; title: L; summary: L | null; coverUrl: string | null; ageMin: number; ageMax: number; readingMinutes: number | null; tags: string[]; hasAudio: boolean; questions: number };
export type Story = Omit<StorySummary, 'hasAudio' | 'questions'> & {
  pages: { text: L; imageUrl: string | null }[];
  audio: Record<string, string | null>;
  moral: L | null;
  quiz: { index: number; prompt: L; options: L[] }[];
  license?: string;
  attribution?: string | null;
  sourceName?: string | null;
};
export type QuizResult = { score: number; total: number; results: { index: number; correct: boolean; correctIndex: number }[]; moral: L | null };
export type KidsProgress = { id: string; storyId?: string; lastPage: number; completed: boolean; quizScore?: number | null; quizTotal?: number | null };
export type KidsSettings = { hasPin: boolean; childAge: number | null; dailyLimitMinutes: number | null };
export type Challenge = { challengeId: string; question: L; expiresIn: number };
export type GatePass = { gateToken: string; expiresAt: string };

export const KIDS_MODE_KEY = 'upasona-kids-mode';
export const KIDS_TIME_KEY = 'upasona-kids-time';
export type TimeUsed = { date: string; seconds: number };

/** Add screen time for today, starting over on a new day. */
export function addTime(used: TimeUsed | null, today: string, seconds: number): TimeUsed {
  return !used || used.date !== today ? { date: today, seconds } : { date: today, seconds: used.seconds + seconds };
}

export function parseTime(raw: string | null): TimeUsed | null {
  try {
    const v = raw ? (JSON.parse(raw) as TimeUsed) : null;
    return v && typeof v.date === 'string' && Number.isFinite(v.seconds) ? v : null;
  } catch {
    return null;
  }
}

/** Minutes left today (null when there is no limit). */
export function minutesLeft(used: TimeUsed | null, today: string, limit: number | null) {
  if (!limit) return null;
  const spent = used && used.date === today ? used.seconds : 0;
  return Math.max(0, Math.ceil(limit - spent / 60));
}

/** A gate pass is used for one settings change within its lifetime (with 10 s margin). */
export const passValid = (p: GatePass | null, now = Date.now()) => !!p && new Date(p.expiresAt).getTime() - 10_000 > now;

/** Audio narration for the reader's language, falling back to Bangla. */
export const narrationFor = (audio: Story['audio'], locale: string) => audio[locale] ?? audio.bn ?? null;

/** Pages are 0-based; the quiz comes after the last page. */
export const isLastPage = (story: Pick<Story, 'pages'>, page: number) => page >= story.pages.length - 1;

export const PIN_RE = /^\d{4,6}$/;
