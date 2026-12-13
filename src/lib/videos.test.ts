import { describe, expect, it } from 'vitest';
import { duration, embedSrc, playback } from './videos';

describe('videos', () => {
  it('formats durations', () => {
    expect(duration(75)).toBe('1:15');
    expect(duration(3725)).toBe('1:02:05');
    expect(duration(null)).toBe('');
  });
  it('chooses playback', () => {
    expect(playback({ embedUrl: 'https://www.youtube-nocookie.com/embed/x', streamUrl: null, externalUrl: 'https://youtu.be/x' }).kind).toBe('embed');
    expect(playback({ embedUrl: null, streamUrl: 'https://s3/x.mp4', externalUrl: null })).toEqual({ kind: 'native', src: 'https://s3/x.mp4' });
    expect(playback({ embedUrl: null, streamUrl: null, externalUrl: 'https://example.org/v' }).kind).toBe('link');
    expect(playback({ embedUrl: null, streamUrl: null, externalUrl: null }).kind).toBe('none');
  });
  it('adds embed params', () => {
    expect(embedSrc('https://www.youtube-nocookie.com/embed/abc')).toContain('rel=0');
    expect(embedSrc('https://player.vimeo.com/video/123456')).toContain('dnt=1');
  });
});
