// Pranayam (F2): API shapes and the breathing-timer model (pure, unit-tested).
import type { LocalizedText } from './i18n';

export const LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
export type Level = (typeof LEVELS)[number];

export type LevelConfig = { level: Level; inhale: number; holdIn: number; exhale: number; holdOut: number; rounds: number; restSeconds: number; strokesPerRound?: number };
type L = Partial<LocalizedText> | null;
export type PranayamType = {
  id: string;
  slug: string;
  name: Partial<LocalizedText>;
  summary: L;
  instructions: L;
  benefits: L;
  safetyNotes: L;
  contraindications: L;
  warningLevel: 'normal' | 'strong';
  technique: 'ratio' | 'rapid';
  levels: LevelConfig[];
  voiceCues: Partial<Record<'inhale' | 'holdIn' | 'exhale' | 'holdOut' | 'rest' | 'finish' | 'stroke', Partial<LocalizedText>>> | null;
  audioUrl: string | null;
  videoUrl: string | null;
  imageUrl: string | null;
  license?: string | null;
  attribution?: string | null;
};
export type TypesResponse = { disclaimer: Partial<LocalizedText>; types: PranayamType[] };
export type Acknowledgement = { subject: string; acknowledgedAt: string };
export type PranayamSession = { id: string; typeId: string; typeSlug: string; level: Level; rounds: number; durationSeconds: number; startedAt: string; date: string; note: string | null };
export type PranayamStats = {
  currentStreak: number;
  longestStreak: number;
  totalSessions: number;
  totalMinutes: number;
  daysPracticed: number;
  byType: { typeSlug: string; sessions: number; minutes: number }[];
  byLevel: { level: Level; sessions: number }[];
  last30Days: { date: string; minutes: number; sessions: number }[];
};

export type Phase = 'inhale' | 'holdIn' | 'exhale' | 'holdOut' | 'stroke' | 'rest';
export type Step = { phase: Phase; seconds: number; round: number; strokes?: number };

/** Seconds per Kapalbhati-style stroke (one forceful exhale each). */
export const STROKE_SECONDS = 1;

/** The whole session as a list of timed steps. */
export function buildSteps(technique: PranayamType['technique'], cfg: LevelConfig, rounds = cfg.rounds): Step[] {
  const steps: Step[] = [];
  for (let r = 1; r <= rounds; r++) {
    if (technique === 'rapid') {
      const strokes = cfg.strokesPerRound ?? 20;
      steps.push({ phase: 'stroke', seconds: strokes * STROKE_SECONDS, round: r, strokes });
    } else {
      for (const phase of ['inhale', 'holdIn', 'exhale', 'holdOut'] as const) if (cfg[phase] > 0) steps.push({ phase, seconds: cfg[phase], round: r });
    }
    if (cfg.restSeconds > 0 && r < rounds) steps.push({ phase: 'rest', seconds: cfg.restSeconds, round: r });
  }
  return steps;
}

export const totalSeconds = (steps: Step[]) => steps.reduce((s, x) => s + x.seconds, 0);

/** Where the session is after `elapsed` seconds. `done` once every step has run. */
export function stepAt(steps: Step[], elapsed: number) {
  let t = 0;
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i]!;
    if (elapsed < t + s.seconds) return { index: i, step: s, intoStep: elapsed - t, remaining: Math.ceil(t + s.seconds - elapsed), done: false };
    t += s.seconds;
  }
  const last = steps[steps.length - 1];
  return { index: steps.length, step: last ?? null, intoStep: 0, remaining: 0, done: true };
}

/** Rounds fully finished after `elapsed` seconds (for the log). */
export function roundsDone(steps: Step[], elapsed: number) {
  const { index, done } = stepAt(steps, elapsed);
  if (done) return steps.reduce((m, s) => Math.max(m, s.round), 0);
  const current = steps[index]!;
  // A round is finished when every breathing step of it has passed (its rest does not count).
  const lastOfRound = steps.findLastIndex((s) => s.round === current.round && s.phase !== 'rest');
  return index > lastOfRound ? current.round : current.round - 1;
}

/** Subjects the API needs accepted before a session of this type is stored. */
export const requiredAcks = (t: Pick<PranayamType, 'id' | 'warningLevel'>) => ['general', ...(t.warningLevel === 'strong' ? [t.id] : [])];

/** Circle scale for the breathing animation (inhale grows, exhale shrinks, holds keep size). */
export function scaleFor(phase: Phase | undefined) {
  if (phase === 'inhale' || phase === 'holdIn') return 1;
  if (phase === 'stroke') return 0.8;
  return 0.6;
}
