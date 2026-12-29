// Sanskrit (F5): API shapes and pure helpers (unit-tested).
import type { LocalizedText } from './i18n';

type L = Partial<LocalizedText>;
export type Course = { id: string; slug: string; subject?: 'sanskrit' | 'hindi' | null; title: L; description: L | null; level: number; lessons: number; coverUrl: string | null; license?: string | null; attribution?: string | null };
export type LessonRef = { id: string; unitId: string; title: L; position: number; xp: number };
export type CourseDetail = Course & { units: { id: string; title: L; position: number; lessons: LessonRef[] }[]; tests: { id: string; title: L; level: number; passingScore: number; certificate: boolean }[] };
export type Block =
  | { type: 'text'; body: L }
  | { type: 'example'; devanagari: string; transliteration?: string; meaning: L }
  | { type: 'video' | 'audio' | 'image'; key: string; url?: string | null; caption?: L | null };
export type Exercise =
  | { id: string; type: 'mcq'; prompt: L; xp: number; data: { options: L[] } }
  | { id: string; type: 'matching'; prompt: L; xp: number; data: { left: string[]; right: string[] } }
  | { id: string; type: 'fill_blank'; prompt: L; xp: number; data: { text: string; blanks: number } }
  | { id: string; type: 'pronunciation'; prompt: L; xp: number; data: { text: string; transliteration?: string; audioKey: string | null; audioUrl?: string | null; passScore: number } }
  | { id: string; type: 'flashcard'; prompt: L; xp: number; data: { front: string; back: L; audioUrl?: string | null } };
export type Lesson = { id: string; courseId: string; title: L; xp: number; blocks: Block[]; exercises: Exercise[]; license?: string | null; attribution?: string | null };
export type Test = { id: string; courseId: string; title: L; level: number; passingScore: number; certificate: boolean; timeLimitSeconds: number | null; xp: number; exercises: Exercise[] };
export type AnswerResult = { correct: boolean; score: number; expected: unknown; explanation: L | null; xp: number };
export type Certificate = { id: string; code: string; title: string; recipientName: string; score: number; issuedAt: string; downloadUrl: string | null };
export type TestResult = { score: number; passed: boolean; passingScore: number; results: ({ exerciseId: string } & Omit<AnswerResult, 'xp'>)[]; certificate: Certificate | null; xp: number };
export type Progress = {
  courses: { courseId: string; slug: string; title: L; completed: number; total: number; averageScore: number | null; next: { id: string; title: L } | null }[];
  testsPassed: unknown[];
  certificates: Certificate[];
};
export type Card = { cardId: string; isNew: boolean; intervalDays: number; reps: number; front: string; transliteration?: string | null; back: L; audioUrl: string | null };
export type Word = { date: string; id: string; devanagari: string; transliteration: string | null; meaning: L; partOfSpeech: string | null; example: string | null; audioUrl: string | null; license?: string | null; attribution?: string | null };
export type Verification = { valid: false } | { valid: true; code: string; recipientName: string; title: string; score: number; issuedAt: string };

/** Split fill-in-the-blank text into literal parts around each ___ . */
export const blankParts = (text: string) => text.split('___');

/** Matching state: pairs chosen so far, keyed by left item. */
export function pairUp(pairs: Record<string, string>, left: string, right: string): Record<string, string> {
  const next: Record<string, string> = {};
  for (const [l, r] of Object.entries(pairs)) if (l !== left && r !== right) next[l] = r;
  next[left] = right;
  return next;
}

/** The API answer body for each exercise type. */
export function answerFor(ex: Exercise, state: unknown): unknown {
  switch (ex.type) {
    case 'mcq':
      return { choice: state as number };
    case 'matching':
      return { pairs: Object.entries(state as Record<string, string>).map(([left, right]) => ({ left, right })) };
    case 'fill_blank':
      return { answers: state as string[] };
    case 'pronunciation':
      return { score: state as number };
    case 'flashcard':
      return { grade: state as number };
  }
}

/** Whether the learner has given enough input to check. */
export function canCheck(ex: Exercise, state: unknown): boolean {
  if (state === undefined || state === null) return false;
  if (ex.type === 'matching') return Object.keys(state as object).length === ex.data.left.length;
  if (ex.type === 'fill_blank') return (state as string[]).length === ex.data.blanks && (state as string[]).every((s) => s.trim());
  return true;
}

const strip = (s: string) => s.normalize('NFC').replace(/[\s।॥.,!?'"-]/g, '').toLowerCase();

/** 0–100 similarity (Levenshtein) between spoken text and the target. */
export function similarity(said: string, target: string): number {
  const a = strip(said);
  const b = strip(target);
  if (!a || !b) return 0;
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return Math.round((1 - d[b.length] / Math.max(a.length, b.length)) * 100);
}

/** Best similarity across recognition alternatives, against Devanagari and transliteration. */
export const bestScore = (alternatives: string[], text: string, translit?: string) => Math.max(0, ...alternatives.flatMap((s) => [similarity(s, text), translit ? similarity(s, translit) : 0]));

export const SELF_SCORES = [
  { score: 90, key: 'sanskrit.selfGood' },
  { score: 70, key: 'sanskrit.selfClose' },
  { score: 40, key: 'sanskrit.selfPractice' },
] as const;

export const RECORDING_TYPES = ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav'] as const;
/** Base content type the API accepts (drops codec params), or null. */
export function recordingType(mime: string): (typeof RECORDING_TYPES)[number] | null {
  const base = mime.split(';')[0]!.trim().toLowerCase();
  return (RECORDING_TYPES as readonly string[]).includes(base) ? (base as (typeof RECORDING_TYPES)[number]) : null;
}

export const completion = (c: { completed: number; total: number }) => (c.total ? Math.round((c.completed / c.total) * 100) : 0);
