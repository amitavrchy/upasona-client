'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useDeferredValue, useState } from 'react';
import { pick } from '@/lib/i18n';
import { chapterNav, verseAnchor, verseRef, type Enrollment, type Text } from '@/lib/scripture';
import { Icon } from '../icons';
import { useIsOffline } from '../connectivity';
import { useFormat, useLocale, useT } from '../locale-provider';
import { useSession } from '../session';
import { Dialog, Empty, ErrorState, Loading, PageHeader, useHydrated } from '../ui';
import { useBookmarkList, useBookmarks, useChapter, useEnrollmentAction, useEnrollments, useMarkRead, useNotes, usePlans, useProgress, useReading, useSearch, useText, useTexts } from './data';
import { ReaderOptions, useReaderPrefs, VerseCard } from './verse';

// ---- /scripture ------------------------------------------------------------------------

export function ScriptureHome() {
  const t = useT();
  const { signedIn } = useSession();
  return (
    <div className="page">
      <PageHeader title={t('scripture.title')} subtitle={t('scripture.subtitle')} back="/learn" />
      <div className="stack-lg">
        <SearchBox />
        {signedIn ? <ContinueReading /> : null}
        {signedIn ? <MyPlans /> : null}
        <TextList />
        <nav className="list" aria-label={t('scripture.title')}>
          <Link href="/scripture/plans" className="list-item">
            <Icon name="calendar" />
            <span style={{ flex: 1 }}>{t('scripture.plans')}</span>
            <Icon name="chevron" size={18} />
          </Link>
          {signedIn ? (
            <Link href="/scripture/saved" className="list-item">
              <Icon name="scripture" />
              <span style={{ flex: 1 }}>
                {t('scripture.bookmarks')} · {t('scripture.notes')}
              </span>
              <Icon name="chevron" size={18} />
            </Link>
          ) : null}
        </nav>
      </div>
    </div>
  );
}

function SearchBox() {
  const t = useT();
  const locale = useLocale();
  const [q, setQ] = useState('');
  const deferred = useDeferredValue(q);
  const res = useSearch(deferred);
  const texts = useTexts();
  const slugOf = (id: string) => texts.data?.find((x) => x.id === id)?.slug;
  const titleOf = (id: string) => {
    const x = texts.data?.find((y) => y.id === id);
    return x ? pick(x.title, locale) : '';
  };
  return (
    <section className="stack" role="search" aria-label={t('scripture.searchPlaceholder')}>
      <input className="input" type="search" value={q} placeholder={t('scripture.searchPlaceholder')} aria-label={t('scripture.searchPlaceholder')} onChange={(e) => setQ(e.target.value)} />
      {deferred.trim().length >= 2 ? (
        res.isPending ? (
          <Loading lines={2} />
        ) : res.error ? (
          <ErrorState error={res.error} onRetry={() => void res.refetch()} />
        ) : !res.data.length ? (
          <Empty>{t('scripture.noResults')}</Empty>
        ) : (
          <ul className="list" style={{ listStyle: 'none', padding: 0, margin: 0 }} aria-live="polite">
            {res.data.map((h) => {
              const slug = slugOf(h.textId);
              return (
                <li key={h.id}>
                  <Link href={slug ? `/scripture/${slug}/${h.chapter}#${verseAnchor(h.chapter, h.number)}` : '/scripture'} className="list-item" style={{ alignItems: 'flex-start' }}>
                    <span className="chip chip-accent" style={{ flex: 'none' }}>
                      {verseRef(h)}
                    </span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span className="muted tiny" style={{ display: 'block' }}>
                        {titleOf(h.textId)}
                      </span>
                      <span className="small">{h.translation ? pick(h.translation, locale) : h.devanagari}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )
      ) : null}
    </section>
  );
}

function ContinueReading() {
  const t = useT();
  const locale = useLocale();
  const hydrated = useHydrated();
  const p = useProgress();
  const texts = useTexts();
  const last = p.data?.lastRead;
  const text = last ? texts.data?.find((x) => x.id === last.textId) : null;
  if (!hydrated || !last || !text) return null;
  return (
    <Link href={`/scripture/${text.slug}/${last.chapter}#${verseAnchor(last.chapter, last.number)}`} className="card card-link tile">
      <span className="hub-icon" aria-hidden="true">
        <Icon name="scripture" />
      </span>
      <span className="tile-label">
        <span className="eyebrow" style={{ display: 'block' }}>
          {t('home.continue')}
        </span>
        {pick(text.title, locale)} {verseRef(last)}
      </span>
      <Icon name="chevron" size={18} className="muted" />
    </Link>
  );
}

function MyPlans() {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const hydrated = useHydrated();
  const q = useEnrollments();
  if (!hydrated || !q.data?.length) return null;
  return (
    <section className="stack" aria-labelledby="myplans-h">
      <h2 id="myplans-h" className="eyebrow">
        {t('scripture.myPlans')}
      </h2>
      {q.data.map((e) => (
        <Link key={e.id} href={`/scripture/reading/${e.id}`} className="card card-link stack" style={{ gap: 6 }}>
          <span className="row" style={{ justifyContent: 'space-between' }}>
            <strong>{pick(e.plan.title, locale)}</strong>
            {e.status === 'paused' ? <span className="chip">{t('scripture.paused')}</span> : e.todayDone ? <span className="chip chip-success">✓</span> : null}
          </span>
          <span className="muted small">{t('scripture.day', { n: f.number(Math.min(e.currentDay, e.plan.days)), total: f.number(e.plan.days) })}</span>
          <span className="progress" aria-hidden="true">
            <span style={{ width: `${Math.round(e.progress * 100)}%` }} />
          </span>
        </Link>
      ))}
    </section>
  );
}

function TextList() {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const hydrated = useHydrated();
  const q = useTexts();
  const progress = useProgress();
  if (!hydrated || q.isPending) return <Loading lines={3} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  if (!q.data.length) return <Empty />;
  return (
    <ul className="grid-cards" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
      {q.data.map((x) => {
        const p = progress.data?.texts.find((y) => y.textId === x.id);
        return (
          <li key={x.id}>
            <Link href={`/scripture/${x.slug}`} className="card card-link stack" style={{ gap: 6, height: '100%' }}>
              <strong style={{ fontSize: '1.05rem' }}>{pick(x.title, locale)}</strong>
              {x.description ? <span className="muted small">{pick(x.description, locale)}</span> : null}
              <span className="row" style={{ gap: 6 }}>
                <span className="chip">{t(x.kind === 'gita' ? 'scripture.kind.gita' : x.kind === 'upanishad' ? 'scripture.kind.upanishad' : 'scripture.kind.other')}</span>
                <span className="chip">{t('scripture.verses', { n: f.number(x.verseCount) })}</span>
              </span>
              {p?.read ? (
                <>
                  <span className="progress" aria-hidden="true">
                    <span style={{ width: `${Math.round(p.share * 100)}%` }} />
                  </span>
                  <span className="muted tiny">{t('scripture.progress', { read: f.number(p.read), total: f.number(p.total) })}</span>
                </>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

// ---- /scripture/[slug] -----------------------------------------------------------------

export function TextPage({ slug }: { slug: string }) {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const hydrated = useHydrated();
  const q = useText(slug);
  return (
    <div className="page">
      <PageHeader title={q.data ? pick(q.data.title, locale) : t('scripture.title')} back="/scripture" />
      {!hydrated || q.isPending ? (
        <Loading lines={4} />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <div className="stack-lg">
          {q.data.description ? <p>{pick(q.data.description, locale)}</p> : null}
          <section className="stack" aria-labelledby="ch-h">
            <h2 id="ch-h" className="eyebrow">
              {t('scripture.chapters')}
            </h2>
            {!q.data.chapters.length ? (
              <Empty />
            ) : (
              <ul className="list" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                {q.data.chapters.map((c) => (
                  <li key={c.id}>
                    <Link href={`/scripture/${slug}/${c.number}`} className="list-item">
                      <span className="chip chip-accent" style={{ flex: 'none' }}>
                        {f.number(c.number)}
                      </span>
                      <span style={{ flex: 1 }}>
                        {c.title ? pick(c.title, locale) : t('scripture.chapterN', { n: f.number(c.number) })}
                        <span className="muted small" style={{ display: 'block' }}>
                          {t('scripture.verses', { n: f.number(c.verseCount) })}
                        </span>
                      </span>
                      <Icon name="chevron" size={18} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {q.data.plans.length ? (
            <Link href="/scripture/plans" className="btn" style={{ alignSelf: 'flex-start' }}>
              {t('scripture.plans')}
            </Link>
          ) : null}
          <Attribution text={q.data} />
        </div>
      )}
    </div>
  );
}

function Attribution({ text }: { text: Pick<Text, 'attribution' | 'license' | 'sourceName'> }) {
  const t = useT();
  if (!text.attribution && !text.license) return null;
  return (
    <p className="muted tiny">
      {text.attribution}
      {text.license ? ` · ${t('common.license')}: ${text.license}` : ''}
    </p>
  );
}

// ---- /scripture/[slug]/[chapter] -------------------------------------------------------

export function ChapterPage({ slug, number }: { slug: string; number: number }) {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const hydrated = useHydrated();
  const offline = useIsOffline();
  const q = useChapter(slug, number);
  const text = useText(slug);
  const [prefs] = useReaderPrefs();
  const bookmarks = useBookmarks();
  const notes = useNotes();
  const markRead = useMarkRead();
  const nav = text.data ? chapterNav(text.data.chapters, number) : { prev: null, next: null };
  const title = q.data ? `${pick(q.data.text.title, locale)} · ${q.data.chapter.title ? pick(q.data.chapter.title, locale) : t('scripture.chapterN', { n: f.number(number) })}` : t('scripture.title');
  return (
    <div className="page">
      <PageHeader title={title} back={`/scripture/${slug}`} />
      {!hydrated || q.isPending ? (
        <Loading lines={5} />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <div className="stack-lg">
          <ReaderOptions />
          {q.data.chapter.summary ? <p className="muted">{pick(q.data.chapter.summary, locale)}</p> : null}
          {!q.data.verses.length ? <Empty /> : null}
          {q.data.verses.map((v) => (
            <VerseCard
              key={v.id}
              verse={v}
              prefs={prefs}
              bookmarked={bookmarks.marked.has(v.id)}
              onBookmark={() => void bookmarks.toggle(v.id)}
              note={notes.byVerse.get(v.id)?.body}
              onSaveNote={(body) => notes.save(v.id, body)}
              observe={(el) => markRead(el, v.id)}
              offline={offline}
            />
          ))}
          <nav className="row" style={{ justifyContent: 'space-between' }} aria-label={t('scripture.chapters')}>
            {nav.prev !== null ? (
              <Link href={`/scripture/${slug}/${nav.prev}`} className="btn">
                ‹ {t('scripture.chapterN', { n: f.number(nav.prev) })}
              </Link>
            ) : (
              <span />
            )}
            {nav.next !== null ? (
              <Link href={`/scripture/${slug}/${nav.next}`} className="btn">
                {t('scripture.chapterN', { n: f.number(nav.next) })} ›
              </Link>
            ) : null}
          </nav>
          {q.data.verses[0] ? <Attribution text={q.data.verses[0]} /> : null}
        </div>
      )}
    </div>
  );
}

// ---- /scripture/plans ------------------------------------------------------------------

export function PlansPage() {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const hydrated = useHydrated();
  const router = useRouter();
  const { signedIn } = useSession();
  const plans = usePlans();
  const enrollments = useEnrollments();
  const action = useEnrollmentAction();
  const [picked, setPicked] = useState<string | null>(null);
  const [reminder, setReminder] = useState('');
  const enrolledIn = (planId: string) => enrollments.data?.find((e) => e.planId === planId && e.status !== 'completed');
  const enroll = (planId: string) =>
    action.mutate(
      { kind: 'enroll', planId, reminderTime: reminder || null },
      { onSuccess: (e) => router.push(`/scripture/reading/${(e as Enrollment).id}`) },
    );
  return (
    <div className="page">
      <PageHeader title={t('scripture.plans')} subtitle={t('scripture.plansSubtitle')} back="/scripture" />
      {!hydrated || plans.isPending ? (
        <Loading lines={3} />
      ) : plans.error ? (
        <ErrorState error={plans.error} onRetry={() => void plans.refetch()} />
      ) : !plans.data.length ? (
        <Empty />
      ) : (
        <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {plans.data.map((p) => {
            const mine = enrolledIn(p.id);
            return (
              <li key={p.id} className="card stack" style={{ gap: 8 }}>
                <span className="row" style={{ justifyContent: 'space-between' }}>
                  <strong>{pick(p.title, locale)}</strong>
                  <span className="chip">{t('scripture.days', { n: f.number(p.days) })}</span>
                </span>
                {p.description ? <span className="muted small">{pick(p.description, locale)}</span> : null}
                {mine ? (
                  <Link href={`/scripture/reading/${mine.id}`} className="btn" style={{ alignSelf: 'flex-start' }}>
                    {t('scripture.openPlan')}
                  </Link>
                ) : !signedIn ? (
                  <Link href={`/login?next=${encodeURIComponent('/scripture/plans')}`} className="btn" style={{ alignSelf: 'flex-start' }}>
                    {t('scripture.enroll')}
                  </Link>
                ) : picked === p.id ? (
                  <form
                    className="row"
                    style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}
                    onSubmit={(e) => {
                      e.preventDefault();
                      enroll(p.id);
                    }}
                  >
                    <label className="field" style={{ margin: 0 }}>
                      <span className="small">{t('scripture.reminder')}</span>
                      <input className="input" type="time" value={reminder} onChange={(e) => setReminder(e.target.value)} />
                    </label>
                    <button type="submit" className="btn btn-primary" disabled={action.isPending}>
                      {t('scripture.startPlan')}
                    </button>
                    <button type="button" className="btn btn-ghost" onClick={() => setPicked(null)}>
                      {t('common.cancel')}
                    </button>
                  </form>
                ) : (
                  <button type="button" className="btn btn-primary" style={{ alignSelf: 'flex-start' }} onClick={() => setPicked(p.id)}>
                    {t('scripture.enroll')}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {action.error ? <ErrorState error={action.error} /> : null}
    </div>
  );
}

// ---- /scripture/reading/[id] -----------------------------------------------------------

export function ReadingPage({ id }: { id: string }) {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const router = useRouter();
  const offline = useIsOffline();
  const [day, setDay] = useState<number | undefined>();
  const [left, setLeft] = useState(false);
  const q = useReading(id, day, !left);
  const action = useEnrollmentAction();
  const [prefs] = useReaderPrefs();
  const bookmarks = useBookmarks();
  const notes = useNotes();
  const markRead = useMarkRead();
  const [leaving, setLeaving] = useState(false);
  const e = q.data?.enrollment;
  const shown = q.data?.day ?? 1;
  const done = e?.completedDays.includes(shown) ?? false;
  return (
    <div className="page">
      <PageHeader title={e ? pick(e.plan.title, locale) : t('scripture.plans')} back="/scripture" />
      {q.isPending ? (
        <Loading lines={5} />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : e ? (
        <div className="stack-lg">
          <section className="card stack" style={{ gap: 8 }}>
            <span className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <strong>{t('scripture.day', { n: f.number(shown), total: f.number(e.plan.days) })}</strong>
              {e.status === 'paused' ? <span className="chip">{t('scripture.paused')}</span> : e.status === 'completed' ? <span className="chip chip-success">{t('scripture.finished')}</span> : null}
            </span>
            <span className="progress" aria-label={t('scripture.planProgress', { n: f.number(Math.round(e.progress * 100)) })} role="img">
              <span style={{ width: `${Math.round(e.progress * 100)}%` }} />
            </span>
            <span className="muted small">{t('scripture.expectedEnd', { date: f.date(e.expectedEnd) })}</span>
            <nav className="row" style={{ gap: 8 }} aria-label={t('scripture.day', { n: '', total: '' })}>
              <button type="button" className="btn btn-ghost" disabled={shown <= 1} onClick={() => setDay(shown - 1)}>
                ‹
              </button>
              <button type="button" className="btn btn-ghost" disabled={shown >= e.plan.days} onClick={() => setDay(shown + 1)}>
                ›
              </button>
              {day !== undefined ? (
                <button type="button" className="btn btn-ghost" onClick={() => setDay(undefined)}>
                  {t('scripture.today')}
                </button>
              ) : null}
            </nav>
          </section>
          {e.missedDays.length && e.status === 'active' ? (
            <section className="card card-warn stack" style={{ gap: 8 }} role="status">
              <span>{t('scripture.behind', { n: f.number(e.missedDays.length) })}</span>
              <span className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn" disabled={action.isPending} onClick={() => action.mutate({ kind: 'catchUp', id, strategy: 'shift' })}>
                  {t('scripture.catchUpShift')}
                </button>
                <button type="button" className="btn" disabled={action.isPending} onClick={() => action.mutate({ kind: 'catchUp', id, strategy: 'combine' })}>
                  {t('scripture.catchUpCombine')}
                </button>
              </span>
            </section>
          ) : null}
          <ReaderOptions />
          {q.data.parts.map((part, i) => (
            <section key={`${part.textId}-${i}`} className="stack-lg">
              {part.title ? <h2 className="eyebrow">{pick(part.title, locale)}</h2> : null}
              {part.verses.map((v) => (
                <VerseCard
                  key={v.id}
                  verse={v}
                  prefs={prefs}
                  bookmarked={bookmarks.marked.has(v.id)}
                  onBookmark={() => void bookmarks.toggle(v.id)}
                  note={notes.byVerse.get(v.id)?.body}
                  onSaveNote={(body) => notes.save(v.id, body)}
                  observe={(el) => markRead(el, v.id)}
                  offline={offline}
                />
              ))}
            </section>
          ))}
          {!q.data.parts.some((p) => p.verses.length) ? <Empty /> : null}
          {e.status !== 'completed' ? (
            <button type="button" className="btn btn-primary" disabled={done || action.isPending || e.status === 'paused'} onClick={() => action.mutate({ kind: 'complete', id, day: shown })}>
              {done ? `✓ ${t('scripture.dayDone')}` : t('scripture.markRead')}
            </button>
          ) : null}
          {action.error ? <ErrorState error={action.error} /> : null}
          <section className="card stack" style={{ gap: 10 }} aria-labelledby="plan-settings-h">
            <h2 id="plan-settings-h" className="eyebrow">
              {t('scripture.planSettings')}
            </h2>
            <ReminderField key={e.reminderTime ?? ''} value={e.reminderTime} onSave={(v) => action.mutate({ kind: 'reminder', id, reminderTime: v })} busy={action.isPending} />
            <span className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              {e.status === 'active' ? (
                <button type="button" className="btn" disabled={action.isPending} onClick={() => action.mutate({ kind: 'pause', id })}>
                  {t('scripture.pause')}
                </button>
              ) : e.status === 'paused' ? (
                <button type="button" className="btn" disabled={action.isPending} onClick={() => action.mutate({ kind: 'resume', id })}>
                  {t('scripture.resume')}
                </button>
              ) : null}
              <button type="button" className="btn btn-danger" onClick={() => setLeaving(true)}>
                {t('scripture.leavePlan')}
              </button>
            </span>
          </section>
          <Dialog open={leaving} onClose={() => setLeaving(false)} title={t('scripture.leavePlan')}>
            <p>{t('scripture.leaveConfirm')}</p>
            <div className="row" style={{ gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-ghost" onClick={() => setLeaving(false)}>
                {t('common.cancel')}
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={action.isPending}
                onClick={() => {
                  setLeft(true);
                  action.mutate({ kind: 'delete', id }, { onSuccess: () => router.replace('/scripture'), onError: () => setLeft(false) });
                }}
              >
                {t('scripture.leavePlan')}
              </button>
            </div>
          </Dialog>
        </div>
      ) : null}
    </div>
  );
}

function ReminderField({ value, onSave, busy }: { value: string | null; onSave: (v: string | null) => void; busy: boolean }) {
  const t = useT();
  const [v, setV] = useState(value?.slice(0, 5) ?? '');
  const changed = v !== (value?.slice(0, 5) ?? '');
  return (
    <form
      className="row"
      style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}
      onSubmit={(e) => {
        e.preventDefault();
        onSave(v || null);
      }}
    >
      <label className="field" style={{ margin: 0 }}>
        <span className="small">{t('scripture.reminder')}</span>
        <input className="input" type="time" value={v} onChange={(e) => setV(e.target.value)} />
      </label>
      <button type="submit" className="btn" disabled={!changed || busy}>
        {t('common.save')}
      </button>
    </form>
  );
}

// ---- /scripture/saved ------------------------------------------------------------------

export function SavedPage() {
  const t = useT();
  const locale = useLocale();
  const texts = useTexts();
  const list = useBookmarkList();
  const { marked } = useBookmarks();
  const notes = useNotes();
  const textOf = (id: string) => texts.data?.find((x) => x.id === id);
  const link = (textId: string, chapter: number, number: number) => {
    const x = textOf(textId);
    return x ? `/scripture/${x.slug}/${chapter}#${verseAnchor(chapter, number)}` : '/scripture';
  };
  const rows = (list.data ?? []).filter((b) => marked.has(b.verseId));
  const rowById = new Map((list.data ?? []).map((b) => [b.verseId, b]));
  return (
    <div className="page">
      <PageHeader title={`${t('scripture.bookmarks')} · ${t('scripture.notes')}`} back="/scripture" />
      <div className="stack-lg">
        <section className="stack" aria-labelledby="bm-h">
          <h2 id="bm-h" className="eyebrow">
            {t('scripture.bookmarks')}
          </h2>
          {list.isPending ? (
            <Loading lines={2} />
          ) : list.error ? (
            <ErrorState error={list.error} onRetry={() => void list.refetch()} />
          ) : !rows.length ? (
            <Empty>{t('scripture.noBookmarks')}</Empty>
          ) : (
            <ul className="list" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {rows.map((b) => (
                <li key={b.id}>
                  <Link href={link(b.textId, b.chapter, b.number)} className="list-item" style={{ alignItems: 'flex-start' }}>
                    <span className="chip chip-accent" style={{ flex: 'none' }}>
                      {verseRef(b)}
                    </span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span className="muted tiny" style={{ display: 'block' }}>
                        {textOf(b.textId) ? pick(textOf(b.textId)!.title, locale) : ''}
                      </span>
                      <span className="small">{b.translation ? pick(b.translation, locale) : b.devanagari}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="stack" aria-labelledby="nt-h">
          <h2 id="nt-h" className="eyebrow">
            {t('scripture.notes')}
          </h2>
          {!notes.all.length ? (
            <Empty>{t('scripture.noNotes')}</Empty>
          ) : (
            <ul className="list" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {notes.all.map((n) => {
                const b = rowById.get(n.verseId);
                return (
                  <li key={n.id} className="list-item" style={{ alignItems: 'flex-start' }}>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      {b ? (
                        <Link href={link(b.textId, b.chapter, b.number)} className="chip chip-accent">
                          {verseRef(b)}
                        </Link>
                      ) : null}
                      <span style={{ display: 'block', whiteSpace: 'pre-wrap' }}>{n.body}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
