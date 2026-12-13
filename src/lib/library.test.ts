import { describe, expect, it } from 'vitest';
import { bookmarksFor, clampPage, fileSize, fitScale, stepZoom } from './library';

describe('library helpers', () => {
  it('clamps pages and steps zoom', () => {
    expect(clampPage(0, 3)).toBe(1);
    expect(clampPage(9, 3)).toBe(3);
    expect(clampPage(NaN, 3)).toBe(1);
    expect(stepZoom(1, 1)).toBe(1.25);
    expect(stepZoom(1, -1)).toBe(0.75);
    expect(stepZoom(3, 1)).toBe(3);
    expect(stepZoom(0.5, -1)).toBe(0.5);
    expect(stepZoom(1.1, -1)).toBe(1);
  });
  it('lists live bookmarks by page', () => {
    const r = [
      { id: 'a', bookId: 'b', page: 5, label: null },
      { id: 'c', bookId: 'b', page: 2, label: 'x' },
      { id: 'd', bookId: 'b', page: 1, label: null, deleted: true },
      { id: 'e', bookId: 'z', page: 1, label: null },
    ];
    expect(bookmarksFor(r, 'b').map((x) => x.id)).toEqual(['c', 'a']);
  });
  it('formats sizes and scales', () => {
    expect(fileSize(2234)).toBe('2 KB');
    expect(fileSize(3 * 1024 * 1024)).toBe('3.0 MB');
    expect(fileSize(null)).toBe('');
    expect(fitScale(600, 300, 1)).toBe(0.5);
    expect(fitScale(600, 1800, 2)).toBe(3);
  });
});
