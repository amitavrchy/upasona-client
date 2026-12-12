import { describe, expect, it } from 'vitest';
import { shouldPersist } from './persist';

const q = (status: string, meta?: Record<string, unknown>) => ({ state: { status }, meta }) as never;

describe('query persistence', () => {
  it('keeps successful queries only', () => {
    expect(shouldPersist(q('success'))).toBe(true);
    expect(shouldPersist(q('error'))).toBe(false);
    expect(shouldPersist(q('pending'))).toBe(false);
  });

  it('honours the opt-out', () => {
    expect(shouldPersist(q('success', { persist: false }))).toBe(false);
  });
});
