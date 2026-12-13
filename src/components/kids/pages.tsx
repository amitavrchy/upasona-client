'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api } from '@/lib/api';
import { pick } from '@/lib/i18n';
import { isLastPage, narrationFor, PIN_RE, type GatePass, type KidsSettings, type QuizResult, type Story } from '@/lib/kids';
import { useLocale, useT } from '../locale-provider';
import { useSession } from '../session';
import { Dialog, Empty, ErrorState, Loading, PageHeader, SignInPrompt, useHydrated } from '../ui';
import { useKidMode, useKidsProgress, useKidsSettings, useStories, useStory } from './data';
import { ParentalGate } from './gate';
import { KidsTimeLeft } from './kid-mode';

const ulReset = { listStyle: 'none', padding: 0, margin: 0 } as const;

// ---------- home ----------

export function KidsHome() {
  const t = useT();
  const locale = useLocale();
  const hydrated = useHydrated();
  const [kidMode] = useKidMode();
  const settings = useKidsSettings();
  const progress = useKidsProgress();
  const [age, setAge] = useState<number | null | undefined>(undefined);
  const childAge = age === undefined ? (settings.data?.childAge ?? null) : age;
  const q = useStories(childAge);
  return (
    <div className="page kids-page">
      <PageHeader
        title={t('kids.title')}
        subtitle={t('kids.subtitle')}
        back={kidMode ? undefined : '/more'}
        actions={
          <Link href="/kids/parents" className="btn btn-sm">
            {t('kids.parents')}
          </Link>
        }
      />
      {!hydrated ? (
        <Loading lines={4} />
      ) : (
        <div className="stack-lg">
          <KidsTimeLeft />
          <div className="row chips-scroll" role="group" aria-label={t('kids.ageFilter')}>
            <button type="button" className={`chip chip-btn${childAge == null ? ' chip-accent' : ''}`} aria-pressed={childAge == null} onClick={() => setAge(null)}>
              {t('common.all')}
            </button>
            {[4, 6, 8, 10, 12].map((a) => (
              <button key={a} type="button" className={`chip chip-btn${childAge === a ? ' chip-accent' : ''}`} aria-pressed={childAge === a} onClick={() => setAge(a)}>
                {t('kids.ageN', { n: a })}
              </button>
            ))}
          </div>
          {q.isPending ? (
            <Loading lines={4} />
          ) : q.error ? (
            <ErrorState error={q.error} onRetry={() => void q.refetch()} />
          ) : !q.data.length ? (
            <Empty>{t('kids.empty')}</Empty>
          ) : (
            <ul className="kids-grid" style={ulReset}>
              {q.data.map((s) => {
                const p = progress.get(s.id);
                return (
                  <li key={s.id}>
                    <Link href={`/kids/stories/${s.id}`} className="kids-card">
                      <span className="kids-cover" aria-hidden="true">
                        {s.coverUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={s.coverUrl} alt="" loading="lazy" />
                        ) : (
                          '📖'
                        )}
                      </span>
                      <strong>{pick(s.title, locale)}</strong>
                      {s.summary ? <span className="small muted">{pick(s.summary, locale)}</span> : null}
                      <span className="row tiny" style={{ gap: 4 }}>
                        <span className="chip">{t('kids.age', { min: s.ageMin, max: s.ageMax })}</span>
                        {s.readingMinutes ? <span className="chip">{t('kids.readMinutes', { n: s.readingMinutes })}</span> : null}
                        {s.hasAudio ? <span className="chip">🔊</span> : null}
                        {p?.completed ? <span className="chip chip-success">⭐ {t('kids.done')}</span> : p ? <span className="chip chip-info">{t('kids.continue')}</span> : null}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

// ---------- story ----------

export function StoryPage({ id }: { id: string }) {
  const t = useT();
  const locale = useLocale();
  const hydrated = useHydrated();
  const q = useStory(id);
  const s = hydrated ? q.data : undefined;
  return (
    <div className="page kids-page">
      <PageHeader title={s ? pick(s.title, locale) : t('kids.title')} back="/kids" />
      {hydrated ? <KidsTimeLeft /> : null}
      {!s && (!hydrated || q.isPending) ? <Loading lines={5} /> : q.error || !s ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : <Reader key={s.id} story={s} />}
    </div>
  );
}

function Reader({ story }: { story: Story }) {
  const t = useT();
  const locale = useLocale();
  const progress = useKidsProgress();
  const saved = progress.get(story.id);
  const [page, setPage] = useState(() => Math.min(saved?.lastPage ?? 0, story.pages.length - 1));
  const [stage, setStage] = useState<'read' | 'quiz'>('read');
  const audioSrc = narrationFor(story.audio, locale);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const go = (p: number) => {
    setPage(p);
    void progress.save(story.id, p);
    headingRef.current?.focus();
  };
  const p = story.pages[page];
  if (stage === 'quiz') return <StoryQuiz story={story} onBack={() => setStage('read')} />;
  return (
    <div className="stack-lg">
      {audioSrc ? (
        <section className="card stack" style={{ gap: 6 }}>
          <span className="small">🔊 {t('kids.listen')}</span>
          <audio controls preload="none" src={audioSrc} style={{ width: '100%' }} />
        </section>
      ) : null}
      <section className="card kids-page-card stack" aria-labelledby="kid-page-h">
        <h2 id="kid-page-h" ref={headingRef} tabIndex={-1} className="eyebrow">
          {t('kids.pageOf', { n: page + 1, total: story.pages.length })}
        </h2>
        {p?.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.imageUrl} alt="" className="kids-illustration" />
        ) : null}
        <p className="kids-text" aria-live="polite">
          {p ? pick(p.text, locale) : ''}
        </p>
        <div className="kids-dots" aria-hidden="true">
          {story.pages.map((_, i) => (
            <span key={i} className={i === page ? 'on' : undefined} />
          ))}
        </div>
      </section>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <button type="button" className="btn kids-btn" disabled={page === 0} onClick={() => go(page - 1)}>
          ← {t('common.previous')}
        </button>
        {isLastPage(story, page) ? (
          <button
            type="button"
            className="btn btn-primary kids-btn"
            onClick={() => {
              void progress.save(story.id, page, !story.quiz.length);
              setStage(story.quiz.length ? 'quiz' : 'read');
            }}
          >
            {story.quiz.length ? `${t('kids.quiz')} →` : `⭐ ${t('kids.done')}`}
          </button>
        ) : (
          <button type="button" className="btn btn-primary kids-btn" onClick={() => go(page + 1)}>
            {t('common.next')} →
          </button>
        )}
      </div>
      {story.moral && isLastPage(story, page) && !story.quiz.length ? <Moral text={pick(story.moral, locale)} /> : null}
      <p className="muted tiny">
        {story.sourceName ? `${t('common.source')}: ${story.sourceName}. ` : ''}
        {story.license ? `${t('common.license')}: ${story.license}. ` : ''}
        {story.attribution}
      </p>
    </div>
  );
}

function Moral({ text }: { text: string }) {
  const t = useT();
  return (
    <section className="card kids-moral" aria-labelledby="kid-moral-h">
      <h2 id="kid-moral-h">🌼 {t('kids.moral')}</h2>
      <p>{text}</p>
    </section>
  );
}

function StoryQuiz({ story, onBack }: { story: Story; onBack: () => void }) {
  const t = useT();
  const locale = useLocale();
  const qc = useQueryClient();
  const [answers, setAnswers] = useState<(number | undefined)[]>(() => story.quiz.map(() => undefined));
  const submit = useMutation({
    mutationFn: () => api<QuizResult>(`/kids/stories/${story.id}/quiz`, { method: 'POST', body: { answers: answers.map((a) => a ?? 0) } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['sync-local', 'kids_progress'] }),
  });
  const r = submit.data;
  const all = answers.every((a) => a !== undefined);
  return (
    <div className="stack-lg">
      <h2 style={{ fontSize: '1.3rem' }}>🧩 {t('kids.quiz')}</h2>
      <ol className="stack" style={{ ...ulReset, gap: 14 }}>
        {story.quiz.map((q, i) => {
          const res = r?.results[i];
          return (
            <li key={q.index} className="card stack" style={{ gap: 8 }}>
              <strong className="kids-text" style={{ fontSize: '1.1rem' }}>
                {pick(q.prompt, locale)}
              </strong>
              <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 8 }} disabled={!!r}>
                <legend className="sr-only">{pick(q.prompt, locale)}</legend>
                {q.options.map((o, k) => {
                  const mark = res ? (k === res.correctIndex ? ' kids-right' : answers[i] === k ? ' kids-wrong' : '') : '';
                  return (
                    <label key={k} className={`option kids-option${answers[i] === k ? ' option-on' : ''}${mark}`}>
                      <input type="radio" name={`kq-${i}`} checked={answers[i] === k} onChange={() => setAnswers((a) => a.map((x, j) => (j === i ? k : x)))} />
                      <span>{pick(o, locale)}</span>
                    </label>
                  );
                })}
              </fieldset>
            </li>
          );
        })}
      </ol>
      {submit.error ? <ErrorState error={submit.error} /> : null}
      {r ? (
        <section className="card stack kids-result" aria-live="polite" style={{ alignItems: 'center', textAlign: 'center' }}>
          <span style={{ fontSize: '2.5rem' }} aria-hidden="true">
            {r.score === r.total ? '🌟' : '👏'}
          </span>
          <strong style={{ fontSize: '1.3rem' }}>{t('kids.score', { n: r.score, total: r.total })}</strong>
          {r.moral ? <Moral text={pick(r.moral, locale)} /> : null}
          <Link href="/kids" className="btn btn-primary kids-btn">
            {t('kids.moreStories')}
          </Link>
        </section>
      ) : (
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <button type="button" className="btn kids-btn" onClick={onBack}>
            ← {t('kids.backToStory')}
          </button>
          <button type="button" className="btn btn-primary kids-btn" disabled={!all || submit.isPending} onClick={() => submit.mutate()}>
            {t('kids.check')}
          </button>
        </div>
      )}
    </div>
  );
}

// ---------- parents ----------

export function KidsParentsPage() {
  const t = useT();
  const router = useRouter();
  const hydrated = useHydrated();
  const { signedIn } = useSession();
  const [kidMode, setKidMode] = useKidMode();
  const [pass, setPass] = useState<GatePass | null>(null);
  return (
    <div className="page kids-page">
      <PageHeader title={t('kids.settings')} back="/kids" />
      {!hydrated ? (
        <Loading lines={3} />
      ) : !pass ? (
        <section className="card stack">
          <h2 style={{ fontSize: '1.1rem' }}>🔒 {t('kids.gate')}</h2>
          <ParentalGate onPass={setPass} />
        </section>
      ) : (
        <div className="stack-lg">
          <section className="card stack">
            <h2 style={{ fontSize: '1.1rem' }}>{t('kids.kidMode')}</h2>
            <p className="small">{t('kids.kidModeHelp')}</p>
            <div className="row">
              {kidMode ? (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setKidMode(false);
                    router.push('/more');
                  }}
                >
                  {t('kids.exitKidMode')}
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    setKidMode(true);
                    router.push('/kids');
                  }}
                >
                  {t('kids.startKidMode')}
                </button>
              )}
            </div>
          </section>
          {signedIn ? <SettingsForm pass={pass} onExpired={() => setPass(null)} /> : <SignInPrompt message="kids.signInForSettings" />}
        </div>
      )}
    </div>
  );
}

function SettingsForm({ pass, onExpired }: { pass: GatePass; onExpired: () => void }) {
  const q = useKidsSettings();
  if (q.isPending) return <Loading lines={3} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  return <SettingsFields initial={q.data} pass={pass} onExpired={onExpired} />;
}

function SettingsFields({ initial, pass, onExpired }: { initial: KidsSettings; pass: GatePass; onExpired: () => void }) {
  const t = useT();
  const qc = useQueryClient();
  const [childAge, setChildAge] = useState(initial.childAge?.toString() ?? '');
  const [limit, setLimit] = useState(initial.dailyLimitMinutes?.toString() ?? '');
  const [pin, setPin] = useState('');
  const [clearPin, setClearPin] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const save = useMutation({
    mutationFn: () =>
      api<KidsSettings>('/me/kids/settings', {
        method: 'PUT',
        headers: { 'x-parental-gate': pass.gateToken },
        body: {
          childAge: childAge ? Number(childAge) : null,
          dailyLimitMinutes: limit ? Number(limit) : null,
          ...(clearPin ? { pin: null } : pin ? { pin } : {}),
        },
      }),
    onSuccess: (row) => {
      qc.setQueryData(['kids', 'settings'], row);
      setPin('');
      setClearPin(false);
    },
    onError: (e) => {
      if ((e as { errorCode?: string }).errorCode === 'parental_gate_required') onExpired();
    },
  });
  useEffect(() => {
    // The gate pass lasts 10 minutes; ask again after that.
    const ms = new Date(pass.expiresAt).getTime() - Date.now();
    const id = window.setTimeout(onExpired, Math.max(0, ms));
    return () => window.clearTimeout(id);
  }, [pass, onExpired]);
  const pinOk = !pin || PIN_RE.test(pin);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (pinOk) save.mutate();
  };
  return (
    <form className="card stack" onSubmit={submit}>
      <div className="row">
        <label className="field" style={{ maxWidth: 160 }}>
          <span>{t('kids.childAge')}</span>
          <input className="input" type="number" min={2} max={16} value={childAge} onChange={(e) => setChildAge(e.target.value)} placeholder={t('common.optional')} />
        </label>
        <label className="field" style={{ maxWidth: 200 }}>
          <span>{t('kids.dailyLimit')}</span>
          <input className="input" type="number" min={5} max={600} step={5} value={limit} onChange={(e) => setLimit(e.target.value)} placeholder={t('kids.noLimit')} />
        </label>
      </div>
      <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="eyebrow">{t('kids.pin')}</legend>
        <p className="small muted">{initial.hasPin ? t('kids.pinSet') : t('kids.pinHelp')}</p>
        <label className="field" style={{ maxWidth: 200 }}>
          <span>{initial.hasPin ? t('kids.changePin') : t('kids.setPin')}</span>
          <input className="input" type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} value={pin} disabled={clearPin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} aria-invalid={!pinOk} aria-describedby="pin-h" />
          <span id="pin-h" className="hint">
            {t('kids.pinRule')}
          </span>
        </label>
        {initial.hasPin ? (
          <button type="button" className="btn btn-sm btn-ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setConfirmOpen(true)} disabled={clearPin}>
            {clearPin ? t('kids.pinWillClear') : t('kids.removePin')}
          </button>
        ) : null}
      </fieldset>
      {save.error ? <ErrorState error={save.error} /> : null}
      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={save.isPending || !pinOk}>
          {save.isPending ? t('common.loading') : t('common.save')}
        </button>
        {save.isSuccess ? (
          <span role="status" className="muted small">
            {t('common.saved')}
          </span>
        ) : null}
      </div>
      <Dialog open={confirmOpen} onClose={() => setConfirmOpen(false)} title={t('kids.removePin')}>
        <div className="stack">
          <p>{t('kids.removePinConfirm')}</p>
          <div className="row">
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                setClearPin(true);
                setPin('');
                setConfirmOpen(false);
              }}
            >
              {t('kids.removePin')}
            </button>
            <button type="button" className="btn" onClick={() => setConfirmOpen(false)}>
              {t('common.cancel')}
            </button>
          </div>
        </div>
      </Dialog>
    </form>
  );
}
