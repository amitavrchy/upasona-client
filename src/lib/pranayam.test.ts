import { describe, expect, it } from 'vitest';
import { buildSteps, requiredAcks, roundsDone, stepAt, totalSeconds, type LevelConfig } from './pranayam';

const ratio: LevelConfig = { level: 'intermediate', inhale: 4, holdIn: 4, exhale: 8, holdOut: 0, rounds: 2, restSeconds: 0 };
const rapid: LevelConfig = { level: 'beginner', inhale: 0, holdIn: 0, exhale: 0, holdOut: 0, rounds: 3, restSeconds: 30, strokesPerRound: 20 };

describe('pranayam timer model', () => {
  it('builds ratio steps without zero-length phases', () => {
    const steps = buildSteps('ratio', ratio);
    expect(steps.map((s) => `${s.round}:${s.phase}:${s.seconds}`)).toEqual(['1:inhale:4', '1:holdIn:4', '1:exhale:8', '2:inhale:4', '2:holdIn:4', '2:exhale:8']);
    expect(totalSeconds(steps)).toBe(32);
  });

  it('builds rapid rounds with rest between them only', () => {
    const steps = buildSteps('rapid', rapid);
    expect(steps.map((s) => s.phase)).toEqual(['stroke', 'rest', 'stroke', 'rest', 'stroke']);
    expect(steps[0]!.strokes).toBe(20);
    expect(totalSeconds(steps)).toBe(3 * 20 + 2 * 30);
    expect(buildSteps('rapid', rapid, 1)).toHaveLength(1);
  });

  it('finds the current step and seconds left', () => {
    const steps = buildSteps('ratio', ratio);
    expect(stepAt(steps, 0)).toMatchObject({ index: 0, remaining: 4, done: false });
    expect(stepAt(steps, 5.2)).toMatchObject({ index: 1, remaining: 3 });
    expect(stepAt(steps, 16)).toMatchObject({ index: 3, step: { round: 2, phase: 'inhale' } });
    expect(stepAt(steps, 32)).toMatchObject({ done: true, remaining: 0 });
  });

  it('counts finished rounds', () => {
    const steps = buildSteps('rapid', rapid);
    expect(roundsDone(steps, 10)).toBe(0);
    expect(roundsDone(steps, 25)).toBe(1); // resting after round 1
    expect(roundsDone(steps, 200)).toBe(3);
    expect(roundsDone(buildSteps('ratio', ratio), 17)).toBe(1);
  });

  it('needs a separate acknowledgement for strong techniques', () => {
    expect(requiredAcks({ id: 'k', warningLevel: 'strong' })).toEqual(['general', 'k']);
    expect(requiredAcks({ id: 'a', warningLevel: 'normal' })).toEqual(['general']);
  });
});
