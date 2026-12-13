'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { pick } from '@/lib/i18n';
import { answeredCount, answersPayload, levelProgress, percent, secondsLeft, type Attempt, type Badge, type Board, type Category, type DailyQuiz, type HistoryItem, type Profile, type Result, type TopicQuiz } from '@/lib/quiz';
import { Icon } from '../icons';
import { useFormat, useLocale, useT } from '../locale-provider';
import { useSession } from '../session';
import { Empty, ErrorState, Loading, PageHeader, RequireAuth, SignInPrompt, useHydrated } from '../ui';

const ulReset = { listStyle: 'none', padding: 0, margin: 0 } as const;
const K = {
  categories: ['quiz', 'categories'] as const,
  topics: (c: string) => ['quiz', 'topics', c] as const,
  daily: ['quiz', 'daily'] as const,
  history: ['quiz', 'history'] as const,
  profile: ['quiz', 'profile'] as const,
  board: (s: string, p: string) => ['quiz', 'board', s, p] as const,
};
const useCategories = () => useQuery({ queryKey: K.categories, queryFn: () => api<Category[]>('/quiz/categories'), staleTime: 60 * 60_000 });
const useTopics = (categoryId: string) => useQuery({ queryKey: K.topics(categoryId), queryFn: () => api<TopicQuiz[]>('/quiz/topics', { query: { categoryId: categoryId || undefined } }), staleTime: 30 * 60_000 });
const useDaily = () => useQuery({ queryKey: K.daily, queryFn: () => api<DailyQuiz | null>('/quiz/daily'), staleTime: 30 * 60_000 });
function useProfile() {
  const { signedIn } = useSession();
  return useQuery({ queryKey: K.profile, queryFn: () => api<Profile>('/me/gamification'), enabled: signedIn, refetchOnMount: 'always' });
}
function useHistory() {
  const { signedIn } = useSession();
  return useQuery({ queryKey: K.history, queryFn: () => api<HistoryItem[]>('/quiz/history'), enabled: signedIn, refetchOnMount: 'always' });
}

// ---------- hub ----------

export function QuizHome() {
  const t = useT();
  const locale = useLocale();
  const hydrated = useHydrated();
  const { signedIn } = useSession();
  const daily = useDaily();
  const cats = useCategories();
  const history = useHistory();
  const [cat, setCat] = useState('');
  const topics = useTopics(cat);
  const dailyDone = !!daily.data && !!history.data?.some((h) => h.quizId === daily.data!.id);
  return (
    <div className="page">
      <PageHeader title={t('quiz.title')} subtitle={t('quiz.subtitle')} back="/learn" />
      {!hydrated ? (
        <Loading lines={5} />
      ) : (
        <div className="stack-lg">
          {signedIn ? <ProgressCard /> : <SignInPrompt message="quiz.signIn" />}
          <section className="card stack daily-quiz" aria-labelledby="qz-daily-h">
            <h2 id="qz-daily-h" style={{ fontSize: '1.1rem' }}>
              {t('quiz.daily')}
            </h2>
            {daily.isPending ? (
              <Loading lines={2} />
            ) : daily.error ? (
              <ErrorState error={daily.error} onRetry={() => void daily.refetch()} />
            ) : !daily.data ? (
              <p className="muted">{t('quiz.noDaily')}</p>
            ) : (
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <span className="stack" style={{ gap: 2 }}>
                  <strong>{pick(daily.data.title, locale)}</strong>
                  <span className="muted small">{t('quiz.questions', { n: daily.data.questionCount })}</span>
                </span>
                {dailyDone ? (
                  <span className="chip chip-success">{t('quiz.doneToday')}</span>
                ) : (
                  <Link href={`/quiz/${daily.data.id}`} className="btn btn-primary">
                    {t('quiz.start')}
                  </Link>
                )}
              </div>
            )}
          </section>
          <section className="stack" aria-labelledby="qz-top-h">
            <h2 id="qz-top-h" className="eyebrow">
              {t('quiz.topics')}
            </h2>
            {cats.data?.length ? (
              <div className="row chips-scroll" role="group" aria-label={t('quiz.categories')}>
                <button type="button" className={`chip chip-btn${!cat ? ' chip-accent' : ''}`} aria-pressed={!cat} onClick={() => setCat('')}>
                  {t('common.all')}
                </button>
                {cats.data.map((c) => (
                  <button key={c.id} type="button" className={`chip chip-btn${cat === c.id ? ' chip-accent' : ''}`} aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>
                    {pick(c.name, locale)}
                  </button>
                ))}
              </div>
            ) : null}
            {topics.isPending ? (
              <Loading lines={3} />
            ) : topics.error ? (
              <ErrorState error={topics.error} onRetry={() => void topics.refetch()} />
            ) : !topics.data.length ? (
              <Empty>{t('quiz.noTopics')}</Empty>
            ) : (
              <ul className="list">
                {topics.data.map((q) => {
                  const best = history.data?.filter((h) => h.quizId === q.id).reduce((m, h) => Math.max(m, percent(h.correct, h.total)), -1) ?? -1;
                  return (
                    <li key={q.id}>
                      <Link href={`/quiz/${q.id}`} className="list-item">
                        <Icon name="quiz" />
                        <span className="stack" style={{ gap: 2, flex: 1 }}>
                          <strong>{pick(q.title, locale)}</strong>
                          <span className="muted small">
                            {t('quiz.questions', { n: q.questionCount })}
                            {q.timeLimitSeconds ? ` · ${t('common.minutes', { n: Math.ceil(q.timeLimitSeconds / 60) })}` : ''}
                            {q.difficulty ? ` · ${t(`quiz.difficulty.${q.difficulty}` as 'quiz.difficulty.easy')}` : ''}
                          </span>
                        </span>
                        {best >= 0 ? <span className="chip">{t('quiz.best', { n: best })}</span> : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
          <nav className="row" aria-label={t('quiz.title')}>
            <Link href="/quiz/leaderboards" className="btn btn-sm">
              {t('quiz.leaderboards')}
            </Link>
            {signedIn ? (
              <>
                <Link href="/quiz/history" className="btn btn-sm">
                  {t('quiz.history')}
                </Link>
                <Link href="/quiz/badges" className="btn btn-sm">
                  {t('quiz.badges')}
                </Link>
              </>
            ) : null}
          </nav>
        </div>
      )}
    </div>
  );
}

function ProgressCard() {
  const t = useT();
  const f = useFormat();
  const q = useProfile();
  if (q.isPending) return <Loading lines={2} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  const p = q.data;
  const lp = levelProgress(p.xp.total);
  const earned = p.badges.filter((b) => b.earned).length;
  return (
    <section className="card stack" aria-labelledby="qz-prog-h">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2 id="qz-prog-h" style={{ fontSize: '1.1rem' }}>
          {t('quiz.level', { n: f.number(p.level) })}
        </h2>
        <strong>{t('quiz.xpTotal', { n: f.number(p.xp.total) })}</strong>
      </div>
      <div className="progress" role="progressbar" aria-label={t('quiz.toNext', { n: f.number(lp.toNext) })} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(lp.ratio * 100)}>
        <span style={{ width: `${Math.round(lp.ratio * 100)}%` }} />
      </div>
      <p className="muted small">{t('quiz.toNext', { n: f.number(lp.toNext) })}</p>
      <div className="row small">
        <span className="chip">🔥 {t('quiz.streak', { n: f.number(p.streaks.quiz.current) })}</span>
        <span className="chip">{t('quiz.longest', { n: f.number(p.streaks.quiz.longest) })}</span>
        <Link href="/quiz/badges" className="chip" style={{ textDecoration: 'none' }}>
          🏅 {t('quiz.badgeCount', { n: earned, total: p.badges.length })}
        </Link>
      </div>
    </section>
  );
}

// ---------- play ----------

export function QuizPlay({ id }: { id: string }) {
  const t = useT();
  return (
    <div className="page">
      <PageHeader title={t('quiz.title')} back="/quiz" />
      <RequireAuth message="quiz.signIn">
        <Play id={id} />
      </RequireAuth>
    </div>
  );
}

function Play({ id }: { id: string }) {
  const t = useT();
  const locale = useLocale();
  const qc = useQueryClient();
  const daily = useDaily();
  const topics = useTopics('');
  const info = daily.data?.id === id ? daily.data : topics.data?.find((x) => x.id === id);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [startedAt, setStartedAt] = useState(0);
  const [i, setI] = useState(0);
  const [choices, setChoices] = useState<Record<string, number | undefined>>({});
  const [result, setResult] = useState<Result | null>(null);
  const start = useMutation({
    mutationFn: () => api<Attempt>(`/quiz/${id}/start`, { method: 'POST' }),
    onSuccess: (a) => {
      setAttempt(a);
      setStartedAt(Date.now());
      setI(0);
      setChoices({});
      setResult(null);
    },
  });
  const submit = useMutation({
    mutationFn: () => api<Result>(`/quiz/attempts/${attempt!.attemptId}/submit`, { method: 'POST', body: { answers: answersPayload(attempt!.questions, choices) } }),
    onSuccess: (r) => {
      setResult(r);
      const a = attempt!;
      // Show it right away (the hub marks today's quiz done) until the refetch lands.
      qc.setQueryData<HistoryItem[]>(K.history, (old) => [
        { id: r.attemptId, quizId: a.quiz.id, title: a.quiz.title, kind: a.quiz.kind, correct: r.correct, total: r.total, xp: r.xp, completedAt: new Date().toISOString() },
        ...(old ?? []).filter((h) => h.id !== r.attemptId),
      ]);
      void qc.invalidateQueries({ queryKey: K.history });
      void qc.invalidateQueries({ queryKey: K.profile });
      void qc.invalidateQueries({ queryKey: ['quiz', 'board'] });
    },
  });
  const submitRef = useRef(submit.mutate);
  useEffect(() => {
    submitRef.current = submit.mutate;
  });

  if (result && attempt) return <Results attempt={attempt} result={result} choices={choices} onRetry={attempt.quiz.kind === 'daily' ? undefined : () => start.mutate()} />;

  if (!attempt) {
    const conflict = start.error instanceof ApiError && start.error.status === 409;
    return (
      <section className="card stack">
        <h2 style={{ fontSize: '1.2rem' }}>{info ? pick(info.title, locale) : t('quiz.title')}</h2>
        {info ? (
          <p className="muted">
            {t('quiz.questions', { n: info.questionCount })}
            {info.timeLimitSeconds ? ` · ${t('quiz.timed', { n: Math.ceil(info.timeLimitSeconds / 60) })}` : ''}
          </p>
        ) : null}
        <p className="small">{t('quiz.rules')}</p>
        {conflict ? <p className="notice notice-warn">{t('quiz.doneToday')}</p> : start.error ? <ErrorState error={start.error} /> : null}
        <button type="button" className="btn btn-primary" style={{ alignSelf: 'flex-start' }} disabled={start.isPending || conflict} onClick={() => start.mutate()}>
          {start.isPending ? t('common.loading') : t('quiz.start')}
        </button>
      </section>
    );
  }

  const q = attempt.questions[i]!;
  const total = attempt.questions.length;
  const last = i === total - 1;
  return (
    <section className="card stack" aria-labelledby="qz-q-h">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="eyebrow">{t('quiz.question', { n: i + 1, total })}</span>
        <Timer startedAt={startedAt} limit={attempt.quiz.timeLimitSeconds} onExpire={() => !submit.isPending && submitRef.current()} />
      </div>
      <div className="progress" aria-hidden="true">
        <span style={{ width: `${((i + 1) / total) * 100}%` }} />
      </div>
      <h2 id="qz-q-h" style={{ fontSize: '1.15rem' }}>
        {pick(q.question, locale)}
      </h2>
      <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 8 }}>
        <legend className="sr-only">{pick(q.question, locale)}</legend>
        {q.options.map((o, k) => (
          <label key={k} className={`option${choices[q.id] === k ? ' option-on' : ''}`}>
            <input type="radio" name={`q-${q.id}`} checked={choices[q.id] === k} onChange={() => setChoices((c) => ({ ...c, [q.id]: k }))} />
            <span>{pick(o, locale)}</span>
          </label>
        ))}
      </fieldset>
      {submit.error ? <ErrorState error={submit.error} /> : null}
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <button type="button" className="btn" disabled={i === 0} onClick={() => setI(i - 1)}>
          {t('common.previous')}
        </button>
        <span className="muted small">{t('quiz.answered', { n: answeredCount(choices), total })}</span>
        {last ? (
          <button type="button" className="btn btn-primary" disabled={submit.isPending} onClick={() => submit.mutate()}>
            {submit.isPending ? t('common.loading') : t('quiz.finish')}
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => setI(i + 1)}>
            {t('common.next')}
          </button>
        )}
      </div>
    </section>
  );
}

function Timer({ startedAt, limit, onExpire }: { startedAt: number; limit: number | null; onExpire: () => void }) {
  const t = useT();
  const [now, setNow] = useState(startedAt);
  const fired = useRef(false);
  useEffect(() => {
    if (!limit) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [limit]);
  const left = secondsLeft(startedAt, limit, now);
  useEffect(() => {
    if (left === 0 && !fired.current) {
      fired.current = true;
      onExpire();
    }
  }, [left, onExpire]);
  if (left == null) return null;
  return (
    <span className={`chip${left <= 10 ? ' chip-danger' : ''}`} role="timer" aria-live={left <= 10 ? 'assertive' : 'off'}>
      {t('quiz.timeLeft', { n: left })}
    </span>
  );
}

function Results({ attempt, result, choices, onRetry }: { attempt: Attempt; result: Result; choices: Record<string, number | undefined>; onRetry?: () => void }) {
  const t = useT();
  const locale = useLocale();
  const byId = new Map(result.results.map((r) => [r.questionId, r]));
  return (
    <div className="stack-lg">
      <section className="card stack" style={{ alignItems: 'center', textAlign: 'center' }} aria-live="polite">
        <span className="quiz-score">{percent(result.correct, result.total)}%</span>
        <h2 style={{ fontSize: '1.2rem' }}>{t('quiz.result', { correct: result.correct, total: result.total })}</h2>
        <div className="row" style={{ justifyContent: 'center' }}>
          {result.xp ? <span className="chip chip-accent">{t('quiz.xpEarned', { n: result.xp })}</span> : <span className="chip">{result.late ? t('quiz.late') : t('quiz.noXp')}</span>}
          <span className="chip">🔥 {t('quiz.streak', { n: result.streak.current })}</span>
        </div>
        {result.newBadges.length ? (
          <div className="stack" style={{ alignItems: 'center' }}>
            <strong>{t('quiz.newBadges')}</strong>
            <div className="row" style={{ justifyContent: 'center' }}>
              {result.newBadges.map((b) => (
                <span key={b.id} className="chip chip-success">
                  🏅 {pick(b.name, locale)}
                </span>
              ))}
            </div>
          </div>
        ) : null}
        <div className="row" style={{ justifyContent: 'center' }}>
          {onRetry ? (
            <button type="button" className="btn" onClick={onRetry}>
              {t('quiz.retry')}
            </button>
          ) : null}
          <Link href="/quiz" className="btn btn-primary">
            {t('quiz.more')}
          </Link>
        </div>
      </section>
      <section className="stack" aria-labelledby="qz-rev-h">
        <h2 id="qz-rev-h" className="eyebrow">
          {t('quiz.review')}
        </h2>
        <ol className="stack" style={{ ...ulReset, gap: 10 }}>
          {attempt.questions.map((q, k) => {
            const r = byId.get(q.id);
            const mine = choices[q.id];
            return (
              <li key={q.id} className={`card stack quiz-review ${r?.correct ? 'is-right' : 'is-wrong'}`} style={{ gap: 6 }}>
                <strong>
                  {k + 1}. {pick(q.question, locale)}
                </strong>
                <span className="small">
                  {r?.correct ? '✓ ' : '✗ '}
                  {mine != null ? t('quiz.yourAnswer', { a: pick(q.options[mine], locale) }) : t('quiz.skipped')}
                </span>
                {!r?.correct && r ? <span className="small">{t('quiz.correctAnswer', { a: pick(q.options[r.correctIndex], locale) })}</span> : null}
                {r?.explanation ? <span className="muted small">{pick(r.explanation, locale)}</span> : null}
                {q.sourceName ? <span className="muted tiny">{t('common.source')}: {q.sourceName}</span> : null}
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}

// ---------- history ----------

export function QuizHistoryPage() {
  const t = useT();
  return (
    <div className="page">
      <PageHeader title={t('quiz.history')} back="/quiz" />
      <RequireAuth>
        <History />
      </RequireAuth>
    </div>
  );
}

function History() {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const q = useHistory();
  if (q.isPending) return <Loading lines={4} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  if (!q.data.length) return <Empty>{t('quiz.noHistory')}</Empty>;
  return (
    <ul className="list">
      {q.data.map((h) => (
        <li key={h.id} className="list-item">
          <span className="stack" style={{ gap: 2, flex: 1 }}>
            <strong>{pick(h.title, locale)}</strong>
            <span className="muted small">{f.date(h.completedAt, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })}</span>
          </span>
          <span className="stack" style={{ gap: 2, alignItems: 'flex-end' }}>
            <strong>{t('quiz.result', { correct: h.correct, total: h.total })}</strong>
            {h.xp ? <span className="muted small">{t('quiz.xpEarned', { n: h.xp })}</span> : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

// ---------- badges ----------

export function BadgesPage() {
  const t = useT();
  return (
    <div className="page">
      <PageHeader title={t('quiz.badges')} back="/quiz" />
      <RequireAuth>
        <Badges />
      </RequireAuth>
    </div>
  );
}

function Badges() {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const q = useProfile();
  if (q.isPending) return <Loading lines={4} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  if (!q.data.badges.length) return <Empty>{t('quiz.noBadges')}</Empty>;
  const sorted = [...q.data.badges].sort((a, b) => Number(!!b.earned) - Number(!!a.earned));
  return (
    <ul className="badge-grid" style={ulReset}>
      {sorted.map((b: Badge) => (
        <li key={b.id} className={`card badge-card${b.earned ? '' : ' is-locked'}`}>
          <span className="badge-icon" aria-hidden="true">
            {b.iconUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={b.iconUrl} alt="" />
            ) : (
              '🏅'
            )}
          </span>
          <strong>{pick(b.name, locale)}</strong>
          {b.description ? <span className="muted small">{pick(b.description, locale)}</span> : null}
          <span className="tiny muted">{b.earned && b.awardedAt ? t('quiz.earnedOn', { date: f.date(b.awardedAt) }) : t('quiz.locked')}</span>
        </li>
      ))}
    </ul>
  );
}

// ---------- leaderboards ----------

export function LeaderboardsPage() {
  const t = useT();
  return (
    <div className="page">
      <PageHeader title={t('quiz.leaderboards')} subtitle={t('quiz.boardNote')} back="/quiz" />
      <RequireAuth>
        <Boards />
      </RequireAuth>
    </div>
  );
}

function Boards() {
  const t = useT();
  const f = useFormat();
  const [source, setSource] = useState<'quiz' | 'sanskrit'>('quiz');
  const [period, setPeriod] = useState<'week' | 'all'>('week');
  const q = useQuery({ queryKey: K.board(source, period), queryFn: () => api<Board>(`/leaderboards/${source}`, { query: { period } }), staleTime: 60_000 });
  return (
    <div className="stack-lg">
      <div className="row">
        <fieldset className="segmented" aria-label={t('quiz.boardSource')}>
          {(['quiz', 'sanskrit'] as const).map((s) => (
            <label key={s} className="segmented-item">
              <input type="radio" name="lb-source" checked={source === s} onChange={() => setSource(s)} />
              <span>{t(`leaderboard.${s}`)}</span>
            </label>
          ))}
        </fieldset>
        <fieldset className="segmented" aria-label={t('quiz.boardPeriod')}>
          {(['week', 'all'] as const).map((p) => (
            <label key={p} className="segmented-item">
              <input type="radio" name="lb-period" checked={period === p} onChange={() => setPeriod(p)} />
              <span>{t(`leaderboard.${p}`)}</span>
            </label>
          ))}
        </fieldset>
      </div>
      {q.isPending ? (
        <Loading lines={5} />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <>
          {q.data.me ? (
            <p className="notice small">{t('quiz.yourRank', { rank: f.number(q.data.me.rank), xp: f.number(q.data.me.xp) })}</p>
          ) : (
            <p className="muted small">{t('quiz.notRanked')}</p>
          )}
          {!q.data.entries.length ? (
            <Empty>{t('quiz.emptyBoard')}</Empty>
          ) : (
            <table className="board">
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">{t('quiz.player')}</th>
                  <th scope="col" style={{ textAlign: 'right' }}>
                    XP
                  </th>
                </tr>
              </thead>
              <tbody>
                {q.data.entries.map((e) => (
                  <tr key={e.rank} className={e.isMe ? 'is-me' : undefined} aria-current={e.isMe ? 'true' : undefined}>
                    <td>{e.rank <= 3 ? ['🥇', '🥈', '🥉'][e.rank - 1] : f.number(e.rank)}</td>
                    <td>
                      {e.name}
                      {e.isMe ? ` (${t('leaderboard.you')})` : ''}
                    </td>
                    <td style={{ textAlign: 'right' }}>{f.number(e.xp)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </div>
  );
}
