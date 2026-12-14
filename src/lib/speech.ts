// Read-aloud through the browser's own voices (Web Speech API). One utterance at a time; the id of
// what is being read is a tiny store so every button knows whether it is the one speaking.
import { INTL_TAG, type Locale } from './i18n';

export type SpeechLang = Locale | 'sa';

/** Voice language: Sanskrit (Devanagari) is read with a Hindi voice. */
export const speechTag = (lang: SpeechLang) => (lang === 'sa' ? 'hi-IN' : INTL_TAG[lang]);

let current: string | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

const synth = () => (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null);

export const speech = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
  current: () => current,
  supported: () => synth() !== null && typeof SpeechSynthesisUtterance !== 'undefined',
  /** Starts reading [text]; stops whatever was being read. False when speech is unavailable. */
  speak(id: string, text: string, lang: SpeechLang): boolean {
    const s = synth();
    if (!s || !text.trim() || typeof SpeechSynthesisUtterance === 'undefined') return false;
    try {
      s.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = speechTag(lang);
      u.rate = 0.9;
      u.onend = u.onerror = () => {
        if (current === id) {
          current = null;
          emit();
        }
      };
      current = id;
      emit();
      s.speak(u);
      return true;
    } catch {
      current = null;
      emit();
      return false;
    }
  },
  stop() {
    synth()?.cancel();
    current = null;
    emit();
  },
};
