import { describe, expect, it } from 'vitest';
import { answeredCount, answersPayload, levelOf, levelProgress, levelStart, percent, secondsLeft } from './quiz';

describe('quiz helpers', () => {
  it('matches the server level formula', () => {
    expect(levelOf(0)).toBe(1);
    expect(levelOf(49)).toBe(1);
    expect(levelOf(50)).toBe(2);
    expect(levelOf(200)).toBe(3);
    expect(levelStart(3)).toBe(200);
    expect(levelProgress(125)).toEqual({ level: 2, ratio: 0.5, toNext: 75 });
  });
  it('scores and builds submissions', () => {
    expect(percent(3, 4)).toBe(75);
    expect(percent(0, 0)).toBe(0);
    expect(answersPayload([{ id: 'a' }, { id: 'b' }], { a: 2 })).toEqual([
      { questionId: 'a', choice: 2 },
      { questionId: 'b', choice: null },
    ]);
    expect(answeredCount({ a: 0, b: undefined })).toBe(1);
  });
  it('counts down timed quizzes', () => {
    expect(secondsLeft(0, null, 5000)).toBeNull();
    expect(secondsLeft(0, 60, 15_500)).toBe(45);
    expect(secondsLeft(0, 10, 99_000)).toBe(0);
  });
});
