'use client';

import { useState, useSyncExternalStore } from 'react';
import { pick } from '@/lib/i18n';
import { verseAnchor, verseRef, type Verse } from '@/lib/scripture';
import { useLocale, useT } from '../locale-provider';
import { useSession } from '../session';

// ---- Reader display options (saved on this device) ----

export type ReaderPrefs = { translit: boolean; words: boolean; commentary: boolean };
const PREFS_KEY = 'upasona-reader';
const PREFS_EVENT = 'upasona-reader';
const DEFAULT_PREFS: ReaderPrefs = { translit: true, words: false, commentary: false };
const DEFAULT_RAW = JSON.stringify(DEFAULT_PREFS);

function readRaw() {
  try {
    return localStorage.getItem(PREFS_KEY) ?? DEFAULT_RAW;
  } catch {
    return DEFAULT_RAW;
  }
}
function subscribe(fn: () => void) {
  window.addEventListener(PREFS_EVENT, fn);
  window.addEventListener('storage', fn);
  return () => {
    window.removeEventListener(PREFS_EVENT, fn);
    window.removeEventListener('storage', fn);
  };
}

export function useReaderPrefs(): [ReaderPrefs, (p: Partial<ReaderPrefs>) => void] {
  const raw = useSyncExternalStore(subscribe, readRaw, () => DEFAULT_RAW);
  let prefs = DEFAULT_PREFS;
  try {
    prefs = { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<ReaderPrefs>) };
  } catch {
    // keep defaults
  }
  const set = (p: Partial<ReaderPrefs>) => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({ ...prefs, ...p }));
    } catch {
      // storage blocked
    }
    window.dispatchEvent(new Event(PREFS_EVENT));
  };
  return [prefs, set];
}

export function ReaderOptions() {
  const t = useT();
  const [prefs, set] = useReaderPrefs();
  return (
    <fieldset className="row reader-options" style={{ border: 0, padding: 0, margin: 0, gap: 6 }}>
      <legend className="sr-only">{t('scripture.display')}</legend>
      {(
        [
          ['translit', 'scripture.transliteration'],
          ['words', 'scripture.wordMeanings'],
          ['commentary', 'scripture.commentary'],
        ] as const
      ).map(([k, label]) => (
        <label key={k} className={`chip day-chip${prefs[k] ? ' chip-accent' : ''}`}>
          <input type="checkbox" className="sr-only" checked={prefs[k]} onChange={(e) => set({ [k]: e.target.checked })} />
          {t(label)}
        </label>
      ))}
    </fieldset>
  );
}

// ---- One verse ----

export function VerseCard({
  verse,
  prefs,
  bookmarked,
  onBookmark,
  note,
  onSaveNote,
  observe,
  offline,
}: {
  verse: Verse;
  prefs: ReaderPrefs;
  bookmarked: boolean;
  onBookmark: () => void;
  note: string | undefined;
  onSaveNote: (body: string) => Promise<void>;
  observe?: (el: HTMLElement | null) => void;
  offline?: boolean;
}) {
  const t = useT();
  const locale = useLocale();
  const { signedIn } = useSession();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(note ?? '');
  const id = verseAnchor(verse.chapter, verse.number);
  const translit = verse.transliteration ? (locale === 'hi' ? verse.transliteration.hi || verse.transliteration.en : pick(verse.transliteration, locale)) : '';
  const translation = verse.translation ? pick(verse.translation, locale) : '';

  return (
    <article id={id} ref={observe} className="card stack verse" aria-labelledby={`${id}-ref`} style={{ gap: 10 }}>
      <header className="row" style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
        <h3 id={`${id}-ref`} className="chip chip-accent" style={{ fontSize: '0.8rem' }}>
          {verse.ref ?? verseRef(verse)}
        </h3>
        {signedIn ? (
          <div className="row" style={{ gap: 2 }}>
            <button type="button" className="icon-btn" aria-pressed={bookmarked} aria-label={bookmarked ? t('scripture.bookmarked') : t('scripture.bookmark')} title={bookmarked ? t('scripture.bookmarked') : t('scripture.bookmark')} onClick={onBookmark}>
              <span aria-hidden="true" style={{ color: bookmarked ? 'var(--accent)' : undefined }}>
                {bookmarked ? '★' : '☆'}
              </span>
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-expanded={editing}
              aria-label={t('scripture.note')}
              title={t('scripture.note')}
              onClick={() => {
                setDraft(note ?? '');
                setEditing(!editing);
              }}
            >
              <span aria-hidden="true">✎</span>
            </button>
          </div>
        ) : null}
      </header>
      <p lang="sa" className="sanskrit" style={{ whiteSpace: 'pre-line' }}>
        {verse.devanagari}
      </p>
      {prefs.translit && translit ? (
        <p className="muted" style={{ whiteSpace: 'pre-line', fontStyle: locale === 'en' ? 'italic' : undefined }}>
          {translit}
        </p>
      ) : null}
      {translation ? <p style={{ lineHeight: 1.75 }}>{translation}</p> : null}
      {prefs.words && verse.wordMeanings?.length ? (
        <dl className="word-meanings">
          {verse.wordMeanings.map((w) => (
            <div key={w.word}>
              <dt lang="sa-Latn">{w.word}</dt>
              <dd>{pick(w.meaning, locale)}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {verse.audioUrl ? <audio controls preload="none" src={verse.audioUrl} style={{ width: '100%' }} aria-label={`${t('upasona.audio')} ${verse.ref ?? verseRef(verse)}`} /> : null}
      {prefs.commentary && verse.commentaries?.length ? (
        <div className="stack" style={{ gap: 8 }}>
          {verse.commentaries.map((c) => (
            <section key={c.id} className="card-flat small">
              <p className="eyebrow" style={{ marginBottom: 4 }}>
                {t('scripture.commentary')} · {c.author}
              </p>
              <p>{pick(c.body, locale)}</p>
            </section>
          ))}
        </div>
      ) : null}
      {note && !editing ? (
        <p className="notice small" style={{ whiteSpace: 'pre-wrap' }}>
          <span>
            <strong>{t('scripture.note')}:</strong> {note}
          </span>
        </p>
      ) : null}
      {editing ? (
        <form
          className="stack"
          style={{ gap: 8 }}
          onSubmit={async (e) => {
            e.preventDefault();
            await onSaveNote(draft);
            setEditing(false);
          }}
        >
          <label className="field">
            <span>{t('scripture.note')}</span>
            <textarea className="textarea" value={draft} maxLength={10000} onChange={(e) => setDraft(e.target.value)} />
          </label>
          <div className="row">
            <button type="submit" className="btn btn-primary btn-sm">
              {t('common.save')}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>
              {t('common.cancel')}
            </button>
          </div>
          {offline ? <p className="muted tiny">{t('common.queued')}</p> : null}
        </form>
      ) : null}
    </article>
  );
}
