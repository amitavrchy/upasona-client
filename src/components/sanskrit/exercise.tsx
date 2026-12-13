'use client';

import { useEffect, useRef, useState } from 'react';
import { pick } from '@/lib/i18n';
import { bestScore, blankParts, pairUp, SELF_SCORES, type AnswerResult, type Exercise } from '@/lib/sanskrit';
import { useLocale, useT } from '../locale-provider';

type Props<S> = { ex: Exercise; value: S | undefined; onChange: (v: S) => void; disabled?: boolean };

/** Controlled input for any exercise type; `value` is the type's answer state. */
export function ExerciseInput(p: Props<unknown> & { onRecording?: (b: Blob | null) => void }) {
  switch (p.ex.type) {
    case 'mcq':
      return <Mcq {...(p as Props<number>)} />;
    case 'matching':
      return <Matching {...(p as Props<Record<string, string>>)} />;
    case 'fill_blank':
      return <Fill {...(p as Props<string[]>)} />;
    case 'flashcard':
      return <Flashcard {...(p as Props<number>)} />;
    case 'pronunciation':
      return <Pronunciation {...(p as Props<number>)} onRecording={p.onRecording} />;
  }
}

function Mcq({ ex, value, onChange, disabled }: Props<number>) {
  const locale = useLocale();
  if (ex.type !== 'mcq') return null;
  return (
    <div role="radiogroup" className="stack" style={{ gap: 8 }}>
      {ex.data.options.map((o, i) => (
        <label key={i} className={`option${value === i ? ' option-on' : ''}`}>
          <input type="radio" name={`ex-${ex.id}`} checked={value === i} disabled={disabled} onChange={() => onChange(i)} />
          <span lang="sa">{pick(o, locale)}</span>
        </label>
      ))}
    </div>
  );
}

function Matching({ ex, value, onChange, disabled }: Props<Record<string, string>>) {
  const t = useT();
  const [left, setLeft] = useState<string | null>(null);
  if (ex.type !== 'matching') return null;
  const pairs = value ?? {};
  const usedRight = new Set(Object.values(pairs));
  return (
    <div className="stack" style={{ gap: 8 }}>
      <p className="muted small">{t('sanskrit.match')}</p>
      <div className="match-grid">
        <div className="stack" style={{ gap: 6 }}>
          {ex.data.left.map((l) => (
            <button key={l} type="button" lang="sa" className={`btn${left === l ? ' btn-primary' : ''}`} aria-pressed={left === l} disabled={disabled} onClick={() => setLeft(left === l ? null : l)}>
              {l}
              {pairs[l] ? <span className="muted"> → {pairs[l]}</span> : null}
            </button>
          ))}
        </div>
        <div className="stack" style={{ gap: 6 }}>
          {ex.data.right.map((r) => (
            <button
              key={r}
              type="button"
              className={`btn${usedRight.has(r) ? ' btn-ghost' : ''}`}
              disabled={disabled || !left}
              onClick={() => {
                if (!left) return;
                onChange(pairUp(pairs, left, r));
                setLeft(null);
              }}
            >
              {r}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function Fill({ ex, value, onChange, disabled }: Props<string[]>) {
  const t = useT();
  if (ex.type !== 'fill_blank') return null;
  const parts = blankParts(ex.data.text);
  const vals = value ?? Array.from({ length: ex.data.blanks }, () => '');
  return (
    <p lang="sa" className="sanskrit" style={{ lineHeight: 2.4 }}>
      {parts.map((part, i) => (
        <span key={i}>
          {part}
          {i < parts.length - 1 ? (
            <input
              className="input blank"
              aria-label={t('sanskrit.blank', { n: i + 1 })}
              value={vals[i] ?? ''}
              disabled={disabled}
              onChange={(e) => onChange(vals.map((v, j) => (j === i ? e.target.value : v)))}
            />
          ) : null}
        </span>
      ))}
    </p>
  );
}

const GRADES = [
  { grade: 0, key: 'sanskrit.grade0' },
  { grade: 3, key: 'sanskrit.grade3' },
  { grade: 4, key: 'sanskrit.grade4' },
  { grade: 5, key: 'sanskrit.grade5' },
] as const;

/** Front → reveal → self-grade; also used by the SRS review. */
export function CardFace({ front, translit, back, audioUrl, grade, onGrade, disabled }: { front: string; translit?: string | null; back: string; audioUrl?: string | null; grade?: number; onGrade: (g: number) => void; disabled?: boolean }) {
  const t = useT();
  const [shown, setShown] = useState(false);
  return (
    <div className="stack" style={{ gap: 10, alignItems: 'center', textAlign: 'center' }}>
      <p lang="sa" className="sanskrit" style={{ fontSize: '2rem', margin: 0 }}>
        {front}
      </p>
      {translit ? <p className="muted">{translit}</p> : null}
      {audioUrl ? <audio controls preload="none" src={audioUrl} /> : null}
      {shown ? (
        <>
          <p style={{ fontWeight: 600 }} aria-live="polite">
            {back}
          </p>
          <p className="small muted">{t('sanskrit.grade')}</p>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
            {GRADES.map((g) => (
              <button key={g.grade} type="button" className={`btn${grade === g.grade ? ' btn-primary' : ''}`} aria-pressed={grade === g.grade} disabled={disabled} onClick={() => onGrade(g.grade)}>
                {t(g.key)}
              </button>
            ))}
          </div>
        </>
      ) : (
        <button type="button" className="btn" onClick={() => setShown(true)}>
          {t('sanskrit.flashcardReveal')}
        </button>
      )}
    </div>
  );
}

function Flashcard({ ex, value, onChange, disabled }: Props<number>) {
  const locale = useLocale();
  if (ex.type !== 'flashcard') return null;
  return <CardFace front={ex.data.front} back={pick(ex.data.back, locale)} audioUrl={ex.data.audioUrl} grade={value} onGrade={onChange} disabled={disabled} />;
}

type Recognition = { lang: string; maxAlternatives: number; interimResults: boolean; start(): void; stop(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: (() => void) | null };
const recognitionCtor = () => (typeof window === 'undefined' ? undefined : ((window as unknown as Record<string, unknown>).SpeechRecognition ?? (window as unknown as Record<string, unknown>).webkitSpeechRecognition)) as (new () => Recognition) | undefined;

function Pronunciation({ ex, value, onChange, disabled, onRecording }: Props<number> & { onRecording?: (b: Blob | null) => void }) {
  const t = useT();
  const [recording, setRecording] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [heard, setHeard] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const rec = useRef<MediaRecorder | null>(null);
  const sr = useRef<Recognition | null>(null);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  if (ex.type !== 'pronunciation') return null;
  const { text, transliteration } = ex.data;
  const canRecord = typeof window !== 'undefined' && 'MediaRecorder' in window && !!navigator.mediaDevices;

  const start = async () => {
    setError(false);
    setHeard(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      mr.ondataavailable = (e) => chunks.push(e.data);
      mr.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunks, { type: mr.mimeType });
        setUrl(URL.createObjectURL(blob));
        onRecording?.(blob);
      };
      mr.start();
      rec.current = mr;
      setRecording(true);
      const Ctor = recognitionCtor();
      if (Ctor) {
        const r = new Ctor();
        r.lang = 'hi-IN';
        r.maxAlternatives = 5;
        r.interimResults = false;
        r.onresult = (e) => {
          const alts = Array.from(e.results[0] ?? [], (a) => a.transcript);
          setHeard(alts[0] ?? '');
          onChange(bestScore(alts, text, transliteration));
        };
        r.onerror = () => undefined;
        r.start();
        sr.current = r;
      }
    } catch {
      setError(true);
    }
  };
  const stop = () => {
    rec.current?.stop();
    sr.current?.stop();
    setRecording(false);
  };

  return (
    <div className="stack" style={{ gap: 10 }}>
      <p lang="sa" className="sanskrit" style={{ fontSize: '1.6rem', margin: 0 }}>
        {text}
      </p>
      {transliteration ? <p className="muted">{transliteration}</p> : null}
      {ex.data.audioUrl ? (
        <label className="stack small" style={{ gap: 4 }}>
          {t('sanskrit.playReference')}
          <audio controls preload="none" src={ex.data.audioUrl} />
        </label>
      ) : null}
      {canRecord ? (
        <button type="button" className={`btn ${recording ? 'btn-danger' : 'btn-primary'}`} style={{ alignSelf: 'flex-start' }} disabled={disabled} onClick={recording ? stop : () => void start()}>
          {recording ? `■ ${t('sanskrit.stopRecording')}` : `● ${t('sanskrit.record')}`}
        </button>
      ) : null}
      {error ? <p className="notice small">{t('sanskrit.micDenied')}</p> : null}
      {url ? (
        <label className="stack small" style={{ gap: 4 }}>
          {t('sanskrit.playMine')}
          <audio controls src={url} />
        </label>
      ) : null}
      {heard !== null && value !== undefined ? (
        <p className="small" aria-live="polite">
          {t('sanskrit.heard', { text: heard })} · {t('sanskrit.score', { n: value })}
        </p>
      ) : url || !canRecord ? (
        <div className="stack" style={{ gap: 6 }}>
          <p className="muted small">{t('sanskrit.selfScore')}</p>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            {SELF_SCORES.map((s) => (
              <button key={s.score} type="button" className={`btn btn-sm${value === s.score ? ' btn-primary' : ''}`} aria-pressed={value === s.score} disabled={disabled} onClick={() => onChange(s.score)}>
                {t(s.key)}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Correct/incorrect feedback with the expected answer. */
export function Feedback({ ex, result }: { ex: Exercise; result: Pick<AnswerResult, 'correct' | 'score' | 'expected' | 'explanation'> }) {
  const t = useT();
  const locale = useLocale();
  let expected: string | null = null;
  if (!result.correct) {
    if (ex.type === 'mcq' && typeof result.expected === 'number') expected = pick(ex.data.options[result.expected] ?? {}, locale);
    else if (ex.type === 'fill_blank' && Array.isArray(result.expected)) expected = (result.expected as string[]).join(', ');
    else if (ex.type === 'matching' && Array.isArray(result.expected)) expected = (result.expected as { left: string; right: string }[]).map((p) => `${p.left} → ${p.right}`).join(', ');
  }
  return (
    <div className={`notice ${result.correct ? 'notice-success' : 'notice-warn'} stack`} style={{ gap: 4 }} role="status">
      <strong>
        {result.correct ? `✓ ${t('sanskrit.correct')}` : `✗ ${t('sanskrit.incorrect')}`}
        {ex.type === 'pronunciation' ? ` · ${t('sanskrit.score', { n: result.score })}` : ''}
      </strong>
      {expected ? <span lang="sa">{t('sanskrit.expected', { answer: expected })}</span> : null}
      {result.explanation ? <span className="small">{pick(result.explanation, locale)}</span> : null}
    </div>
  );
}
