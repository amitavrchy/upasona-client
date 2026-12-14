import { afterEach, describe, expect, it, vi } from 'vitest';
import { speech, speechTag } from './speech';

class FakeUtterance {
  lang = '';
  rate = 1;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public text: string) {}
}

describe('speech', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    speech.stop();
  });

  it('maps languages to voices', () => {
    expect(speechTag('bn')).toBe('bn-BD');
    expect(speechTag('sa')).toBe('hi-IN');
  });

  it('reads one thing at a time and tells listeners', () => {
    const spoken: FakeUtterance[] = [];
    const synth = { cancel: vi.fn(), speak: (u: FakeUtterance) => spoken.push(u) };
    vi.stubGlobal('window', { speechSynthesis: synth });
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
    const seen: (string | null)[] = [];
    const off = speech.subscribe(() => seen.push(speech.current()));

    expect(speech.speak('v1', 'Peace', 'en')).toBe(true);
    expect(spoken[0].lang).toBe('en-IN');
    expect(speech.current()).toBe('v1');
    expect(speech.speak('v2', 'ॐ', 'sa')).toBe(true);
    expect(synth.cancel).toHaveBeenCalledTimes(2);
    // The first utterance ending late must not clear the second.
    spoken[0].onend?.();
    expect(speech.current()).toBe('v2');
    spoken[1].onend?.();
    expect(speech.current()).toBeNull();
    off();
    expect(seen).toEqual(['v1', 'v2', null]);
  });

  it('does nothing without speech support or text', () => {
    vi.stubGlobal('window', {});
    expect(speech.supported()).toBe(false);
    expect(speech.speak('x', 'hello', 'en')).toBe(false);
  });
});
