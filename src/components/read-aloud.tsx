'use client';

import { useSyncExternalStore } from 'react';
import { speech, type SpeechLang } from '@/lib/speech';
import { useT } from './locale-provider';
import { useHydrated } from './ui';

/** Read aloud / stop. Hidden when the browser has no speech synthesis. */
export function ReadAloud({ id, text, lang }: { id: string; text: string; lang: SpeechLang }) {
  const t = useT();
  const hydrated = useHydrated();
  const now = useSyncExternalStore(speech.subscribe, speech.current, () => null);
  if (!hydrated || !speech.supported() || !text.trim()) return null;
  const on = now === id;
  const label = on ? t('tts.stop') : t('tts.read');
  return (
    <button type="button" className="icon-btn" aria-pressed={on} aria-label={label} title={label} onClick={() => (on ? speech.stop() : speech.speak(id, text, lang))}>
      <span aria-hidden="true">{on ? '■' : '🔊'}</span>
    </button>
  );
}
