// Quiz + gamification (F12): types and pure helpers (unit-tested).
import type { LocalizedText } from './i18n';

type L = Partial<LocalizedText> & { bn: string };
export type Category = { id: string; slug: string; name: L; description: L | null };
export type TopicQuiz = { id: string; slug: string; title: L; description: L | null; categoryId: string | null; difficulty: string | null; questionCount: number; timeLimitSeconds: number | null };
export type DailyQuiz = { id: string; slug: string; title: L; date: string; questionCount: number; timeLimitSeconds: number | null };
export type Question = { id: string; type: 'mcq' | 'true_false'; difficulty: string | null; question: L; options: L[]; license?: string; attribution?: string | null; sourceName?: string | null };
export type Attempt = { attemptId: string; quiz: { id: string; slug: string; kind: string; title: L; timeLimitSeconds: number | null; xpPerCorrect: number }; questions: Question[] };
export type Badge = { id: string; slug: string; name: L; description: L | null; iconUrl?: string | null; earned?: boolean; awardedAt?: string | null };
export type Result = {
  attemptId: string;
  correct: number;
  total: number;
  late: boolean;
  results: { questionId: string; choice: number | null; correctIndex: number; correct: boolean; explanation: L | null }[];
  xp: number;
  newBadges: Badge[];
  streak: Streak;
};
export type Streak = { current: number; longest: number };
export type HistoryItem = { id: string; quizId: string; title: L; kind: string; correct: number; total: number; xp: number; completedAt: string };
export type Profile = { xp: { total: number; quiz: number; sanskrit: number }; level: number; streaks: { quiz: Streak; sanskrit: Streak }; badges: Badge[] };
export type Board = { source: 'quiz' | 'sanskrit'; period: 'all' | 'week'; entries: { rank: number; name: string; xp: number; isMe: boolean }[]; me: { rank: number; xp: number } | null };

/** XP needed to reach a level (server: level = floor(sqrt(xp / 50)) + 1). */
export const levelStart = (level: number) => 50 * (level - 1) ** 2;
export const levelOf = (xp: number) => Math.floor(Math.sqrt(Math.max(0, xp) / 50)) + 1;

/** Progress inside the current level, 0..1, and XP still needed for the next. */
export function levelProgress(xp: number) {
  const level = levelOf(xp);
  const from = levelStart(level);
  const to = levelStart(level + 1);
  return { level, ratio: (xp - from) / (to - from), toNext: to - xp };
}

export const percent = (correct: number, total: number) => (total ? Math.round((correct / total) * 100) : 0);

/** Every question answered (null = skipped) in question order, for submit. */
export function answersPayload(questions: Pick<Question, 'id'>[], choices: Record<string, number | undefined>) {
  return questions.map((q) => ({ questionId: q.id, choice: choices[q.id] ?? null }));
}

/** Seconds left on a timed quiz (null when untimed). */
export function secondsLeft(startedAt: number, limit: number | null, now: number) {
  if (!limit) return null;
  return Math.max(0, Math.ceil(limit - (now - startedAt) / 1000));
}

export const answeredCount = (choices: Record<string, number | undefined>) => Object.values(choices).filter((v) => v != null).length;
