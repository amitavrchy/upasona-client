import { describe, expect, it } from 'vitest';
import { answerFor, bestScore, blankParts, canCheck, completion, pairUp, recordingType, similarity, type Exercise } from './sanskrit';

const match: Exercise = { id: 'm', type: 'matching', prompt: { bn: '' }, xp: 5, data: { left: ['इ', 'ई'], right: ['ī', 'i'] } };
const fill: Exercise = { id: 'f', type: 'fill_blank', prompt: { bn: '' }, xp: 5, data: { text: 'अ, ___, इ', blanks: 1 } };

describe('sanskrit helpers', () => {
  it('pairs each left and right item once', () => {
    let p = pairUp({}, 'इ', 'ī');
    p = pairUp(p, 'ई', 'ī');
    expect(p).toEqual({ ई: 'ī' });
    p = pairUp(p, 'इ', 'i');
    expect(canCheck(match, p)).toBe(true);
    expect(answerFor(match, p)).toEqual({ pairs: [{ left: 'ई', right: 'ī' }, { left: 'इ', right: 'i' }] });
  });
  it('builds blanks and answers', () => {
    expect(blankParts('अ, ___, इ')).toEqual(['अ, ', ', इ']);
    expect(canCheck(fill, [''])).toBe(false);
    expect(canCheck(fill, ['आ'])).toBe(true);
    expect(answerFor(fill, ['आ'])).toEqual({ answers: ['आ'] });
    expect(answerFor({ ...fill, type: 'mcq', data: { options: [] } } as Exercise, 2)).toEqual({ choice: 2 });
    expect(canCheck(fill, undefined)).toBe(false);
  });
  it('scores spoken text', () => {
    expect(similarity('नमस्ते', 'नमस्ते।')).toBe(100);
    expect(similarity('', 'x')).toBe(0);
    expect(similarity('namaste', 'namaskar')).toBeGreaterThan(50);
    expect(bestScore(['xyz', 'नमस्ते'], 'नमस्ते')).toBe(100);
  });
  it('maps recording types and completion', () => {
    expect(recordingType('audio/webm;codecs=opus')).toBe('audio/webm');
    expect(recordingType('video/webm')).toBeNull();
    expect(completion({ completed: 1, total: 3 })).toBe(33);
    expect(completion({ completed: 0, total: 0 })).toBe(0);
  });
});
