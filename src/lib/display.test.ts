import { describe, expect, it } from 'vitest';
import { DISPLAY_SCRIPT, parseTextSize, parseTheme, resolveTheme } from './display';

describe('display preferences', () => {
  it('parses stored values with safe defaults', () => {
    expect(parseTheme('dark')).toBe('dark');
    expect(parseTheme('blue')).toBe('system');
    expect(parseTheme(null)).toBe('system');
    expect(parseTextSize('xl')).toBe('xl');
    expect(parseTextSize('huge')).toBe('md');
  });

  it('resolves system to the OS preference', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
  });

  it('applies the saved theme and text size before paint', () => {
    const attrs: Record<string, string> = {};
    const store: Record<string, string> = { 'upasona-theme': 'system', 'upasona-text-size': 'lg' };
    const g = {
      document: { documentElement: { setAttribute: (k: string, v: string) => (attrs[k] = v) } },
      localStorage: { getItem: (k: string) => store[k] ?? null },
      window: { matchMedia: () => ({ matches: true }) },
    };
    new Function('document', 'localStorage', 'window', DISPLAY_SCRIPT)(g.document, g.localStorage, g.window);
    expect(attrs).toEqual({ 'data-theme': 'dark', 'data-text': 'lg' });
  });
});
