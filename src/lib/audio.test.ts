import { describe, expect, it } from 'vitest';
import { duration, inOrder, moveItem, nextIndex, playSeconds, prevIndex, shuffled, toQueueItem, withTrack } from './audio';

describe('audio helpers', () => {
  it('formats durations', () => {
    expect(duration(4)).toBe('0:04');
    expect(duration(754)).toBe('12:34');
    expect(duration(3725)).toBe('1:02:05');
    expect(duration(null)).toBe('–:––');
    expect(duration(NaN)).toBe('–:––');
  });
  it('moves through the queue with repeat modes', () => {
    expect(nextIndex(0, 3, 'off')).toBe(1);
    expect(nextIndex(2, 3, 'off')).toBeNull();
    expect(nextIndex(2, 3, 'all')).toBe(0);
    expect(nextIndex(1, 3, 'one', true)).toBe(1);
    expect(nextIndex(1, 3, 'one', false)).toBe(2);
    expect(nextIndex(0, 0, 'all')).toBeNull();
    expect(prevIndex(1, 3, 10, 'off')).toEqual({ index: 1, restart: true });
    expect(prevIndex(1, 3, 1, 'off')).toEqual({ index: 0, restart: false });
    expect(prevIndex(0, 3, 1, 'all')).toEqual({ index: 2, restart: false });
    expect(prevIndex(0, 3, 1, 'off')).toEqual({ index: 0, restart: true });
  });
  it('shuffles keeping the chosen track first', () => {
    const items = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
    const out = shuffled(items, 'c', () => 0);
    expect(out[0]!.id).toBe('c');
    expect(out.map((x) => x.id).sort()).toEqual(['a', 'b', 'c', 'd']);
  });
  it('edits playlists', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
    expect(moveItem(['a', 'b'], 0, 5)).toEqual(['a', 'b']);
    expect(withTrack(['a'], 'a')).toEqual(['a']);
    expect(withTrack(['a'], 'b')).toEqual(['a', 'b']);
    expect(inOrder(['b', 'x', 'a'], [{ id: 'a' }, { id: 'b' }])).toEqual([{ id: 'b' }, { id: 'a' }]);
  });
  it('reports plays only past the threshold', () => {
    expect(playSeconds(2)).toBeNull();
    expect(playSeconds(5.4)).toBe(5);
    expect(playSeconds(99_999)).toBe(36_000);
    expect(
      toQueueItem({
        id: 'i',
        slug: 's',
        title: { bn: 't' },
        artist: null,
        durationSeconds: 3,
        extra: 1,
      } as never),
    ).toEqual({
      id: 'i',
      slug: 's',
      title: { bn: 't' },
      artist: null,
      durationSeconds: 3,
      coverUrl: null,
    });
  });
});
