import { describe, expect, it } from 'vitest';
import { bookmarkOps, chapterNav, notesByVerse, verseAnchor, verseRef } from './scripture';

describe('scripture helpers', () => {
  it('finds neighbouring chapters even with gaps', () => {
    const ch = [{ number: 2 }, { number: 5 }, { number: 3 }];
    expect(chapterNav(ch, 2)).toEqual({ prev: null, next: 3 });
    expect(chapterNav(ch, 3)).toEqual({ prev: 2, next: 5 });
    expect(chapterNav(ch, 5)).toEqual({ prev: 3, next: null });
    expect(chapterNav(ch, 9)).toEqual({ prev: null, next: null });
  });

  it('toggles bookmarks through sync records', () => {
    expect(bookmarkOps([], 'v1', () => 'new')).toEqual([{ id: 'new', verseId: 'v1' }]);
    const recs = [
      { id: 'a', verseId: 'v1' },
      { id: 'b', verseId: 'v1' },
      { id: 'c', verseId: 'v2' },
    ];
    expect(bookmarkOps(recs, 'v1', () => 'x')).toEqual([
      { id: 'a', verseId: 'v1', deleted: true },
      { id: 'b', verseId: 'v1', deleted: true },
    ]);
  });

  it('keeps the newest note per verse', () => {
    const m = notesByVerse([
      { id: '1', verseId: 'v', body: 'old', clientUpdatedAt: '2026-01-01' },
      { id: '2', verseId: 'v', body: 'new', clientUpdatedAt: '2026-02-01' },
    ]);
    expect(m.get('v')?.body).toBe('new');
  });

  it('formats refs and anchors', () => {
    expect(verseRef({ chapter: 2, number: 47 })).toBe('2.47');
    expect(verseAnchor(2, 47)).toBe('v2-47');
  });
});
