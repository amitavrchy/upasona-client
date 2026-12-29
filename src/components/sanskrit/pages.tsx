'use client';

import Link from 'next/link';
import { useState } from 'react';
import { pick } from '@/lib/i18n';
import { answerFor, canCheck, completion, type AnswerResult, type Card, type Exercise, type Lesson } from '@/lib/sanskrit';
import { Icon } from '../icons';
import { useFormat, useLocale, useT } from '../locale-provider';
import { useSession } from '../session';
import { Empty, ErrorState, Loading, PageHeader, useHydrated } from '../ui';
import { uploadRecording, useAnswer, useCertificates, useCompleteLesson, useCourse, useCourses, useDueCards, useLearnProgress, useLesson, useReview, useSrsSummary, useSubmitTest, useTest, useVerify, useWordOfDay } from './data';
import { CardFace, ExerciseInput, Feedback } from './exercise';

// ---- /sanskrit -------------------------------------------------------------------------

/** Sanskrit by default; `subject="hindi"` (/hindi) lists the Hindi lessons on the same course engine. */
export function SanskritHome({ subject = 'sanskrit' }: { subject?: 'sanskrit' | 'hindi' }) {
  const t = useT();
  const { signedIn } = useSession();
  const hindi = subject === 'hindi';
  return (
    <div className="page">
      <PageHeader title={hindi ? t('hindi.title') : t('sanskrit.title')} subtitle={hindi ? t('hindi.subtitle') : t('sanskrit.subtitle')} back="/learn" />
      <div className="stack-lg">
        {hindi ? null : <WordOfDay />}
        {signedIn ? <LearnerStatus /> : null}
        <CourseList subject={subject} />
      </div>
    </div>
  );
}

export function WordOfDay() {
  const t = useT();
  const locale = useLocale();
  const hydrated = useHydrated();
  const q = useWordOfDay();
  if (!hydrated || q.isPending) return <Loading lines={2} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  const w = q.data;
  return (
    <section className="card stack" style={{ gap: 6 }} aria-labelledby="wotd-h">
      <h2 id="wotd-h" className="eyebrow">
        {t('sanskrit.wordOfDay')}
      </h2>
      <p lang="sa" className="sanskrit big-word">
        {w.devanagari}
      </p>
      {w.transliteration ? <p className="muted" style={{ margin: 0 }}>{w.transliteration}</p> : null}
      <p style={{ margin: 0, fontWeight: 600 }}>
        {pick(w.meaning, locale)}
        {w.partOfSpeech ? <span className="chip" style={{ marginInlineStart: 8 }}>{w.partOfSpeech}</span> : null}
      </p>
      {w.example ? <p lang="sa" className="sanskrit small">{w.example}</p> : null}
      {w.audioUrl ? <audio controls preload="none" src={w.audioUrl} aria-label={w.devanagari} /> : null}
    </section>
  );
}

function LearnerStatus() {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const hydrated = useHydrated();
  const p = useLearnProgress();
  const s = useSrsSummary();
  if (!hydrated) return null;
  const next = p.data?.courses.find((c) => c.next);
  return (
    <div className="stack">
      {next?.next ? (
        <Link href={`/sanskrit/lessons/${next.next.id}`} className="card card-link tile">
          <span className="hub-icon" aria-hidden="true">
            <Icon name="sanskrit" />
          </span>
          <span className="tile-label">
            <span className="eyebrow" style={{ display: 'block' }}>
              {t('sanskrit.continue')}
            </span>
            {pick(next.next.title, locale)}
          </span>
          <Icon name="chevron" size={18} className="muted" />
        </Link>
      ) : null}
      <nav className="list" aria-label={t('sanskrit.title')}>
        <Link href="/sanskrit/review" className="list-item">
          <Icon name="quiz" />
          <span style={{ flex: 1 }}>
            {t('sanskrit.srs')}
            <span className="muted small" style={{ display: 'block' }}>
              {s.data ? (s.data.due ? t('sanskrit.dueCards', { n: f.number(s.data.due) }) : t('sanskrit.cardsKnown', { n: f.number(s.data.total) })) : '…'}
            </span>
          </span>
          <Icon name="chevron" size={18} />
        </Link>
        <Link href="/sanskrit/certificates" className="list-item">
          <Icon name="library" />
          <span style={{ flex: 1 }}>{t('sanskrit.certificates')}</span>
          {p.data?.certificates.length ? <span className="chip chip-accent">{f.number(p.data.certificates.length)}</span> : null}
          <Icon name="chevron" size={18} />
        </Link>
      </nav>
    </div>
  );
}

function CourseList({ subject }: { subject: 'sanskrit' | 'hindi' }) {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const hydrated = useHydrated();
  const q = useCourses();
  const p = useLearnProgress();
  if (!hydrated || q.isPending) return <Loading lines={3} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  const courses = q.data.filter((c) => (c.subject ?? 'sanskrit') === subject);
  if (!courses.length) return <Empty />;
  return (
    <ul className="grid-cards" style={{ listStyle: 'none', padding: 0, margin: 0 }} aria-label={t('sanskrit.courses')}>
      {courses.map((c) => {
        const mine = p.data?.courses.find((x) => x.courseId === c.id);
        return (
          <li key={c.id}>
            <Link href={`/sanskrit/courses/${c.slug}`} className="card card-link stack" style={{ gap: 6, height: '100%' }}>
              <span className="chip" style={{ alignSelf: 'flex-start' }}>
                {t('sanskrit.level', { n: f.number(c.level) })}
              </span>
              <strong>{pick(c.title, locale)}</strong>
              {c.description ? <span className="muted small">{pick(c.description, locale)}</span> : null}
              <span className="muted tiny">{t('sanskrit.lessons', { n: f.number(c.lessons) })}</span>
              {mine?.completed ? (
                <span className="progress" role="img" aria-label={t('sanskrit.done', { n: f.number(completion(mine)) })}>
                  <span style={{ width: `${completion(mine)}%` }} />
                </span>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

// ---- /sanskrit/courses/[slug] ----------------------------------------------------------

export function CoursePage({ slug }: { slug: string }) {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const hydrated = useHydrated();
  const q = useCourse(slug);
  const p = useLearnProgress();
  const mine = q.data ? p.data?.courses.find((c) => c.courseId === q.data.id) : undefined;
  return (
    <div className="page">
      <PageHeader title={q.data ? pick(q.data.title, locale) : t('sanskrit.title')} back="/sanskrit" />
      {!hydrated || q.isPending ? (
        <Loading lines={4} />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <div className="stack-lg">
          {q.data.description ? <p>{pick(q.data.description, locale)}</p> : null}
          {mine ? (
            <div className="stack" style={{ gap: 4 }}>
              <span className="progress" aria-hidden="true">
                <span style={{ width: `${completion(mine)}%` }} />
              </span>
              <span className="muted small">{t('sanskrit.lessonsDone', { done: f.number(mine.completed), total: f.number(mine.total) })}</span>
            </div>
          ) : null}
          {q.data.units.map((u) => (
            <section key={u.id} className="stack" aria-labelledby={`unit-${u.id}`}>
              <h2 id={`unit-${u.id}`} className="eyebrow">
                {pick(u.title, locale)}
              </h2>
              <ol className="list" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                {u.lessons.map((l) => (
                  <li key={l.id}>
                    <Link href={`/sanskrit/lessons/${l.id}`} className="list-item">
                      <span style={{ flex: 1 }}>{pick(l.title, locale)}</span>
                      {mine?.next?.id === l.id ? <span className="chip chip-accent">{t('sanskrit.next')}</span> : null}
                      <span className="muted tiny">{t('sanskrit.xp', { n: f.number(l.xp) })}</span>
                      <Icon name="chevron" size={18} />
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          ))}
          {q.data.tests.length ? (
            <section className="stack" aria-labelledby="tests-h">
              <h2 id="tests-h" className="eyebrow">
                {t('sanskrit.test')}
              </h2>
              {q.data.tests.map((x) => (
                <Link key={x.id} href={`/sanskrit/tests/${x.id}`} className="card card-link stack" style={{ gap: 4 }}>
                  <strong>{pick(x.title, locale)}</strong>
                  <span className="muted small">
                    {t('sanskrit.passScore', { n: f.number(x.passingScore) })}
                    {x.certificate ? ` · ${t('sanskrit.withCertificate')}` : ''}
                  </span>
                </Link>
              ))}
            </section>
          ) : null}
          {q.data.attribution ? <p className="muted tiny">{q.data.attribution}{q.data.license ? ` · ${t('common.license')}: ${q.data.license}` : ''}</p> : null}
        </div>
      )}
    </div>
  );
}

// ---- /sanskrit/lessons/[id] ------------------------------------------------------------

export function LessonPage({ id }: { id: string }) {
  const t = useT();
  const locale = useLocale();
  const q = useLesson(id);
  const [step, setStep] = useState(0);
  return (
    <div className="page">
      <PageHeader title={q.data ? pick(q.data.title, locale) : t('sanskrit.title')} back={q.data ? '/sanskrit' : '/sanskrit'} />
      {q.isPending ? (
        <Loading lines={5} />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <div className="stack-lg">
          <Blocks lesson={q.data} />
          {q.data.exercises.length ? (
            <>
              <p className="muted small" aria-live="polite">
                {t('sanskrit.exerciseN', { n: Math.min(step + 1, q.data.exercises.length), total: q.data.exercises.length })}
              </p>
              <span className="progress" aria-hidden="true">
                <span style={{ width: `${(step / q.data.exercises.length) * 100}%` }} />
              </span>
            </>
          ) : null}
          {step < q.data.exercises.length ? (
            <LessonExercise key={q.data.exercises[step]!.id} ex={q.data.exercises[step]!} onNext={() => setStep(step + 1)} />
          ) : (
            <FinishLesson lesson={q.data} />
          )}
          {q.data.attribution ? <p className="muted tiny">{q.data.attribution}{q.data.license ? ` · ${t('common.license')}: ${q.data.license}` : ''}</p> : null}
        </div>
      )}
    </div>
  );
}

function Blocks({ lesson }: { lesson: Lesson }) {
  const locale = useLocale();
  if (!lesson.blocks.length) return null;
  return (
    <article className="card stack">
      {lesson.blocks.map((b, i) =>
        b.type === 'text' ? (
          <p key={i} style={{ margin: 0 }}>
            {pick(b.body, locale)}
          </p>
        ) : b.type === 'example' ? (
          <div key={i} className="card-flat stack" style={{ gap: 4 }}>
            <span lang="sa" className="sanskrit" style={{ fontSize: '1.4rem' }}>
              {b.devanagari}
            </span>
            {b.transliteration ? <span className="muted">{b.transliteration}</span> : null}
            <span>{pick(b.meaning, locale)}</span>
          </div>
        ) : b.url ? (
          <figure key={i} style={{ margin: 0 }}>
            {b.type === 'image' ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={b.url} alt={b.caption ? pick(b.caption, locale) : ''} style={{ maxWidth: '100%', borderRadius: 12 }} />
            ) : b.type === 'audio' ? (
              <audio controls preload="none" src={b.url} style={{ width: '100%' }} />
            ) : (
              <video controls preload="none" src={b.url} style={{ width: '100%', borderRadius: 12 }} />
            )}
            {b.caption ? <figcaption className="muted small">{pick(b.caption, locale)}</figcaption> : null}
          </figure>
        ) : null,
      )}
    </article>
  );
}

function LessonExercise({ ex, onNext }: { ex: Exercise; onNext: () => void }) {
  const t = useT();
  const locale = useLocale();
  const [value, setValue] = useState<unknown>();
  const [blob, setBlob] = useState<Blob | null>(null);
  const [result, setResult] = useState<AnswerResult | null>(null);
  const answer = useAnswer();
  const check = async () => {
    const recordingKey = ex.type === 'pronunciation' && blob ? await uploadRecording(blob) : null;
    answer.mutate({ exerciseId: ex.id, answer: answerFor(ex, value), recordingKey }, { onSuccess: setResult });
  };
  return (
    <section className="card stack" aria-labelledby={`ex-${ex.id}-h`}>
      <h2 id={`ex-${ex.id}-h`} style={{ fontSize: '1.05rem', margin: 0 }}>
        {pick(ex.prompt, locale)}
      </h2>
      <ExerciseInput ex={ex} value={value} onChange={setValue} onRecording={setBlob} disabled={!!result} />
      {result ? <Feedback ex={ex} result={result} /> : null}
      {answer.error ? <ErrorState error={answer.error} /> : null}
      {result ? (
        <button type="button" className="btn btn-primary" onClick={onNext} autoFocus>
          {t('common.next')}
        </button>
      ) : (
        <button type="button" className="btn btn-primary" disabled={!canCheck(ex, value) || answer.isPending} onClick={() => void check()}>
          {t('sanskrit.check')}
        </button>
      )}
    </section>
  );
}

function FinishLesson({ lesson }: { lesson: Lesson }) {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const done = useCompleteLesson();
  if (done.data)
    return (
      <section className="card stack" role="status">
        <strong>{t('sanskrit.lessonDone', { xp: f.number(done.data.xp) })}</strong>
        <span className="muted">{t('sanskrit.lessonScore', { n: f.number(done.data.score) })}</span>
        {done.data.next ? (
          <Link href={`/sanskrit/lessons/${done.data.next.id}`} className="btn btn-primary">
            {t('sanskrit.nextLesson')}: {pick(done.data.next.title, locale)}
          </Link>
        ) : (
          <Link href="/sanskrit" className="btn btn-primary">
            {t('sanskrit.title')}
          </Link>
        )}
      </section>
    );
  return (
    <>
      <button type="button" className="btn btn-primary" disabled={done.isPending} onClick={() => done.mutate(lesson.id)}>
        {t('sanskrit.completeLesson')}
      </button>
      {done.error ? <ErrorState error={done.error} /> : null}
    </>
  );
}

// ---- /sanskrit/tests/[id] --------------------------------------------------------------

export function TestPage({ id }: { id: string }) {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const q = useTest(id);
  const submit = useSubmitTest();
  const [values, setValues] = useState<Record<string, unknown>>({});
  const res = submit.data;
  return (
    <div className="page">
      <PageHeader title={q.data ? pick(q.data.title, locale) : t('sanskrit.test')} back="/sanskrit" />
      {q.isPending ? (
        <Loading lines={5} />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <form
          className="stack-lg"
          onSubmit={(e) => {
            e.preventDefault();
            submit.mutate({ id, answers: q.data.exercises.filter((x) => values[x.id] !== undefined).map((x) => ({ exerciseId: x.id, answer: answerFor(x, values[x.id]) })) });
          }}
        >
          <p className="muted">{t('sanskrit.passScore', { n: f.number(q.data.passingScore) })}</p>
          {q.data.exercises.map((ex, i) => {
            const r = res?.results.find((x) => x.exerciseId === ex.id);
            return (
              <fieldset key={ex.id} className="card stack" style={{ border: undefined }}>
                <legend className="eyebrow" style={{ padding: 0 }}>
                  {t('sanskrit.questionN', { n: f.number(i + 1) })}
                </legend>
                <p style={{ margin: 0, fontWeight: 600 }}>{pick(ex.prompt, locale)}</p>
                <ExerciseInput ex={ex} value={values[ex.id]} onChange={(v) => setValues((s) => ({ ...s, [ex.id]: v }))} disabled={!!res} />
                {r ? <Feedback ex={ex} result={r} /> : null}
              </fieldset>
            );
          })}
          {res ? (
            <section className={`card stack ${res.passed ? '' : 'card-warn'}`} role="status">
              <strong>{res.passed ? t('sanskrit.passed', { n: f.number(res.score) }) : t('sanskrit.failed', { n: f.number(res.score) })}</strong>
              {res.certificate?.downloadUrl ? (
                <a className="btn btn-primary" href={res.certificate.downloadUrl} download>
                  {t('sanskrit.certificate')}
                </a>
              ) : null}
              {res.certificate ? <Link href={`/certificates/${res.certificate.code}`}>{t('sanskrit.verifyLink')}</Link> : null}
              {!res.passed ? (
                <button type="button" className="btn" onClick={() => (setValues({}), submit.reset())}>
                  {t('sanskrit.retry')}
                </button>
              ) : null}
            </section>
          ) : (
            <button type="submit" className="btn btn-primary" disabled={submit.isPending || q.data.exercises.some((x) => !canCheck(x, values[x.id]))}>
              {t('sanskrit.submitTest')}
            </button>
          )}
          {submit.error ? <ErrorState error={submit.error} /> : null}
        </form>
      )}
    </div>
  );
}

// ---- /sanskrit/review ------------------------------------------------------------------

export function ReviewPage() {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const q = useDueCards();
  const review = useReview();
  const [i, setI] = useState(0);
  // Fix the deck on first load so refetches can't shift cards under the learner.
  const [deck, setDeck] = useState<Card[] | null>(null);
  if (q.data && !deck) setDeck(q.data.cards);
  const cards = deck ?? [];
  const card = cards[i];
  return (
    <div className="page">
      <PageHeader title={t('sanskrit.srs')} back="/sanskrit" />
      {q.isPending || (q.data && !deck) ? (
        <Loading lines={3} />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : !card ? (
        <div className="stack">
          <Empty>{cards.length ? t('sanskrit.reviewDone', { n: f.number(cards.length) }) : t('sanskrit.noDue')}</Empty>
          <Link href="/sanskrit" className="btn" style={{ alignSelf: 'center' }}>
            {t('sanskrit.title')}
          </Link>
        </div>
      ) : (
        <div className="stack-lg">
          <p className="muted small" aria-live="polite">
            {t('sanskrit.cardN', { n: f.number(i + 1), total: f.number(cards.length) })}
            {card.isNew ? <span className="chip chip-accent" style={{ marginInlineStart: 8 }}>{t('sanskrit.newCard')}</span> : null}
          </p>
          <section className="card">
            <CardFace
              key={card.cardId}
              front={card.front}
              translit={card.transliteration}
              back={pick(card.back, locale)}
              audioUrl={card.audioUrl}
              disabled={review.isPending}
              onGrade={(grade) => review.mutate({ cardId: card.cardId, grade }, { onSuccess: () => setI(i + 1) })}
            />
          </section>
          {review.error ? <ErrorState error={review.error} /> : null}
        </div>
      )}
    </div>
  );
}

// ---- /sanskrit/certificates and /certificates/[code] -----------------------------------

export function CertificatesPage() {
  const t = useT();
  const f = useFormat();
  const q = useCertificates();
  return (
    <div className="page">
      <PageHeader title={t('sanskrit.certificates')} back="/sanskrit" />
      {q.isPending ? (
        <Loading lines={2} />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : !q.data.length ? (
        <Empty>{t('sanskrit.noCertificates')}</Empty>
      ) : (
        <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {q.data.map((c) => (
            <li key={c.id} className="card stack" style={{ gap: 6 }}>
              <strong>{c.title}</strong>
              <span className="muted small">
                {c.recipientName} · {t('sanskrit.passed', { n: f.number(c.score) })} · {f.date(c.issuedAt)}
              </span>
              <span className="muted tiny">{t('sanskrit.code', { code: c.code })}</span>
              <span className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                {c.downloadUrl ? (
                  <a className="btn btn-primary btn-sm" href={c.downloadUrl} download>
                    {t('sanskrit.certificate')}
                  </a>
                ) : null}
                <Link className="btn btn-sm" href={`/certificates/${c.code}`}>
                  {t('sanskrit.verifyLink')}
                </Link>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function VerifyPage({ code }: { code: string }) {
  const t = useT();
  const f = useFormat();
  const q = useVerify(code);
  return (
    <div className="page">
      <PageHeader title={t('sanskrit.verifyTitle')} />
      {q.isPending ? (
        <Loading lines={2} />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.valid ? (
        <section className="card stack" role="status" style={{ gap: 6 }}>
          <span className="chip chip-success" style={{ alignSelf: 'flex-start' }}>
            ✓ {t('sanskrit.valid')}
          </span>
          <strong style={{ fontSize: '1.2rem' }}>{q.data.recipientName}</strong>
          <span>{q.data.title}</span>
          <span className="muted small">
            {t('sanskrit.passed', { n: f.number(q.data.score) })} · {f.date(q.data.issuedAt)}
          </span>
          <span className="muted tiny">{t('sanskrit.code', { code: q.data.code })}</span>
        </section>
      ) : (
        <section className="card card-warn" role="status">
          {t('sanskrit.invalid', { code })}
        </section>
      )}
    </div>
  );
}
