'use client';

import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useDeferredValue, useState, type FormEvent } from 'react';
import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { canCancelBooking, formatMoney, freeSlots, ratingLabel, type Availability, type Booking, type BookingStatus, type Pandit } from '@/lib/community';
import { INTL_TAG, pick } from '@/lib/i18n';
import { PHONE_RE } from '@/lib/temples';
import { Icon } from '../icons';
import { useFormat, useLocale, useT } from '../locale-provider';
import { useSession } from '../session';
import { Empty, ErrorState, Loading, PageHeader, RequireAuth, SignInPrompt, useHydrated } from '../ui';
import { TraditionSelect, useGeo } from './temples';

const PAGE = 20;
const DAY = 86_400_000;
const isoDay = (d: Date) => d.toISOString().slice(0, 10);

function StatusChip({ status }: { status: BookingStatus }) {
  const t = useT();
  const cls = status === 'accepted' || status === 'completed' ? ' chip-success' : status === 'declined' || status === 'cancelled' ? ' chip-danger' : ' chip-warn';
  return <span className={`chip${cls}`}>{t(`pandits.status.${status}`)}</span>;
}

function PanditRow({ p }: { p: Pandit }) {
  const t = useT();
  const locale = useLocale();
  const rating = ratingLabel(p.ratingAvg, p.ratingCount);
  return (
    <Link href={`/pandits/${p.slug}`} className="list-item" style={{ alignItems: 'flex-start' }}>
      <span className="hub-icon" aria-hidden="true">
        {p.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.photoUrl} alt="" loading="lazy" width={40} height={40} style={{ borderRadius: '50%', objectFit: 'cover' }} />
        ) : (
          <Icon name="pandit" />
        )}
      </span>
      <span className="stack" style={{ gap: 2, flex: 1, minWidth: 0 }}>
        <strong>
          {pick(p.name, locale)} {p.verified ? <span className="chip chip-success tiny">✓ {t('temples.verified')}</span> : null}
        </strong>
        <span className="muted small">{[p.city, p.country].filter(Boolean).join(', ')}</span>
        <span className="muted tiny">
          {[rating, t(`tradition.${p.tradition}` as 'tradition.general'), p.languages.join(', ')].filter(Boolean).join(' · ')}
        </span>
      </span>
    </Link>
  );
}

// ---------- list ----------

export function PanditsHome() {
  const t = useT();
  const hydrated = useHydrated();
  const { signedIn } = useSession();
  const geo = useGeo();
  const [q, setQ] = useState('');
  const [city, setCity] = useState('');
  const [tradition, setTradition] = useState('');
  const [near, setNear] = useState(false);
  const term = useDeferredValue(q.trim().length >= 2 ? q.trim() : '');
  const cityTerm = useDeferredValue(city.trim().length >= 2 ? city.trim() : '');
  const point = near && geo.status === 'ok' ? { lat: geo.lat, lng: geo.lng } : {};
  const list = useInfiniteQuery({
    queryKey: ['pandits', 'list', term, cityTerm, tradition, point],
    queryFn: ({ pageParam }) => api<Pandit[]>('/pandits', { query: { q: term || undefined, city: cityTerm || undefined, tradition: tradition || undefined, ...point, limit: PAGE, offset: pageParam } }),
    initialPageParam: 0,
    getNextPageParam: (last, all) => (last.length === PAGE ? all.length * PAGE : undefined),
    placeholderData: keepPreviousData,
    staleTime: 10 * 60_000,
    enabled: hydrated,
  });
  const items = list.data?.pages.flat() ?? [];
  const toggleNear = () => {
    if (!near && geo.status !== 'ok') geo.locate();
    setNear((n) => !n);
  };
  return (
    <div className="page">
      <PageHeader
        title={t('pandits.title')}
        subtitle={t('pandits.subtitle')}
        back="/more"
        actions={
          hydrated && signedIn ? (
            <Link href="/pandits/bookings" className="btn btn-sm">
              {t('pandits.myBookings')}
            </Link>
          ) : null
        }
      />
      <div className="stack">
        <div className="row">
          <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('pandits.search')} aria-label={t('pandits.search')} style={{ flex: 2, minWidth: 180 }} />
          <input className="input" value={city} onChange={(e) => setCity(e.target.value)} placeholder={t('temples.city')} aria-label={t('temples.city')} style={{ flex: 1, minWidth: 120 }} />
          <TraditionSelect value={tradition} onChange={setTradition} />
          <button type="button" className={`btn btn-sm${near ? ' btn-primary' : ''}`} aria-pressed={near} onClick={toggleNear} disabled={geo.status === 'busy'}>
            {t('temples.nearMe')}
          </button>
        </div>
        {near && geo.status === 'denied' ? <p className="notice">{t('temples.locationDenied')}</p> : null}
        {!hydrated || list.isPending ? (
          <Loading lines={4} />
        ) : list.error ? (
          <ErrorState error={list.error} onRetry={() => void list.refetch()} />
        ) : !items.length ? (
          <Empty>{t('pandits.empty')}</Empty>
        ) : (
          <>
            <ul className="list" aria-live="polite">
              {items.map((p) => (
                <li key={p.id}>
                  <PanditRow p={p} />
                </li>
              ))}
            </ul>
            {list.hasNextPage ? (
              <button type="button" className="btn btn-ghost" onClick={() => void list.fetchNextPage()} disabled={list.isFetchingNextPage}>
                {list.isFetchingNextPage ? t('common.loading') : t('common.loadMore')}
              </button>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

// ---------- detail + booking ----------

export function PanditDetail({ id }: { id: string }) {
  const t = useT();
  const locale = useLocale();
  const f = useFormat();
  const hydrated = useHydrated();
  const q = useQuery({ queryKey: ['pandits', 'one', id], queryFn: () => api<Pandit>(`/pandits/${id}`), staleTime: 10 * 60_000 });
  const p = hydrated ? q.data : undefined;
  const DAYS = Array.from({ length: 7 }, (_, d) => f.date(new Date(Date.UTC(2026, 1, 1 + d)), { weekday: 'short' }));
  return (
    <div className="page">
      <PageHeader title={p ? pick(p.name, locale) : t('pandits.title')} subtitle={p ? [p.city, p.country].filter(Boolean).join(', ') : undefined} back="/pandits" />
      {!p && (!hydrated || q.isPending) ? (
        <Loading lines={5} />
      ) : q.error || !p ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <div className="stack-lg">
          <div className="row" style={{ alignItems: 'center' }}>
            {p.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.photoUrl} alt="" width={72} height={72} style={{ borderRadius: '50%', objectFit: 'cover' }} />
            ) : null}
            <div className="stack" style={{ gap: 4 }}>
              <span>{ratingLabel(p.ratingAvg, p.ratingCount) ?? t('pandits.noReviews')}</span>
              <span className="muted small">
                {t(`tradition.${p.tradition}` as 'tradition.general')} · {p.languages.join(', ')}
              </span>
              {p.verified ? <span className="chip chip-success">✓ {t('temples.verified')}</span> : null}
            </div>
          </div>
          {p.bio ? <p>{pick(p.bio, locale)}</p> : null}
          <section className="card stack" aria-labelledby="pd-sv-h">
            <h2 id="pd-sv-h" className="eyebrow">
              {t('pandits.services')}
            </h2>
            <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0, gap: 6 }}>
              {p.services.map((s) => (
                <li key={s.key} className="row" style={{ justifyContent: 'space-between' }}>
                  <span>
                    {pick(s.name, locale)} <span className="muted small">· {t('pandits.minutes', { n: s.durationMinutes })}</span>
                    {s.online ? <span className="chip tiny"> {t('pandits.online')}</span> : null}
                  </span>
                  {s.fee != null ? <strong>{formatMoney(s.fee, s.currency ?? 'BDT', INTL_TAG[locale])}</strong> : null}
                </li>
              ))}
            </ul>
          </section>
          {p.weeklyHours.length ? (
            <section className="card stack" aria-labelledby="pd-hr-h">
              <h2 id="pd-hr-h" className="eyebrow">
                {t('pandits.hours')} <span className="muted tiny">({p.timezone})</span>
              </h2>
              <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0, gap: 4 }}>
                {[...p.weeklyHours]
                  .sort((a, b) => a.day - b.day || a.start.localeCompare(b.start))
                  .map((h, i) => (
                    <li key={i} className="row" style={{ justifyContent: 'space-between' }}>
                      <span>{DAYS[h.day]}</span>
                      <span>
                        {h.start}–{h.end}
                      </span>
                    </li>
                  ))}
              </ul>
            </section>
          ) : null}
          {p.acceptingBookings && p.services.length ? <BookingForm pandit={p} /> : <p className="notice">{t('pandits.notAccepting')}</p>}
          <section className="stack" aria-labelledby="pd-rv-h">
            <h2 id="pd-rv-h" className="eyebrow">
              {t('pandits.reviews')}
            </h2>
            {p.reviews?.length ? (
              <ul className="list">
                {p.reviews.map((r, i) => (
                  <li key={i} className="list-item stack" style={{ alignItems: 'flex-start', gap: 2 }}>
                    <span>
                      <span aria-label={`${r.rating}/5`}>{'★'.repeat(r.rating) + '☆'.repeat(5 - r.rating)}</span> <span className="muted small">{r.name ?? ''}</span>
                    </span>
                    {r.comment ? <span className="small">{r.comment}</span> : null}
                    <span className="muted tiny">{f.date(r.createdAt)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted small">{t('pandits.noReviews')}</p>
            )}
          </section>
          {p.license || p.attribution ? (
            <p className="muted tiny">
              {p.license ? `${t('common.license')}: ${p.license}. ` : ''}
              {p.attribution}
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}

function BookingForm({ pandit }: { pandit: Pandit }) {
  const t = useT();
  const locale = useLocale();
  const { signedIn } = useSession();
  const qc = useQueryClient();
  const [service, setService] = useState(pandit.services[0].key);
  const [date, setDate] = useState(() => isoDay(new Date(Date.now() + DAY)));
  const [time, setTime] = useState('');
  const [mode, setMode] = useState<'in_person' | 'online'>('in_person');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [phone, setPhone] = useState('');
  const [key] = useState(newIdempotencyKey);
  const [now] = useState(Date.now);
  const svc = pandit.services.find((s) => s.key === service)!;
  const from = `${date}T00:00:00Z`;
  const avail = useQuery({
    queryKey: ['pandits', 'availability', pandit.id, date],
    queryFn: () => api<Availability>(`/pandits/${pandit.id}/availability`, { query: { from: new Date(Date.parse(from) - DAY).toISOString(), to: new Date(Date.parse(from) + 2 * DAY).toISOString() } }),
    enabled: signedIn && !!date,
  });
  const slots = avail.data ? freeSlots(avail.data, date, svc.durationMinutes) : [];
  const book = useMutation({
    mutationFn: () =>
      api<Booking>(`/pandits/${pandit.id}/bookings`, {
        method: 'POST',
        idempotencyKey: key,
        body: { serviceKey: service, date, startTime: time, mode, address: mode === 'in_person' ? address.trim() : undefined, notes: notes.trim() || undefined, contactPhone: phone.trim() || undefined },
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['pandits', 'bookings'] }),
  });
  if (!signedIn) return <SignInPrompt message="pandits.signInToBook" />;
  if (book.isSuccess)
    return (
      <div className="notice notice-success stack" role="status">
        <span>{t('pandits.requested')}</span>
        <Link href="/pandits/bookings">{t('pandits.myBookings')}</Link>
      </div>
    );
  const phoneOk = !phone.trim() || PHONE_RE.test(phone.trim());
  const valid = time && slots.includes(time) && (mode === 'online' || address.trim().length >= 5) && phoneOk;
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (valid) book.mutate();
  };
  return (
    <form className="card stack" onSubmit={onSubmit} aria-labelledby="pd-bk-h">
      <h2 id="pd-bk-h" className="eyebrow">
        {t('pandits.book')}
      </h2>
      <label className="field">
        <span>{t('pandits.service')}</span>
        <select
          className="select"
          value={service}
          onChange={(e) => {
            setService(e.target.value);
            setTime('');
            if (!pandit.services.find((s) => s.key === e.target.value)?.online) setMode('in_person');
          }}
        >
          {pandit.services.map((s) => (
            <option key={s.key} value={s.key}>
              {pick(s.name, locale)} ({t('pandits.minutes', { n: s.durationMinutes })})
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>{t('pandits.date')}</span>
        <input
          className="input"
          type="date"
          required
          value={date}
          min={isoDay(new Date(now))}
          max={isoDay(new Date(now + 179 * DAY))}
          onChange={(e) => {
            setDate(e.target.value);
            setTime('');
          }}
        />
      </label>
      <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 6 }}>
        <legend className="small">
          {t('pandits.time')} <span className="muted tiny">({pandit.timezone})</span>
        </legend>
        {avail.isPending ? (
          <Loading lines={1} />
        ) : avail.error ? (
          <ErrorState error={avail.error} onRetry={() => void avail.refetch()} />
        ) : !slots.length ? (
          <p className="muted small">{t('pandits.noSlots')}</p>
        ) : (
          <div className="chips-scroll row" style={{ flexWrap: 'wrap' }}>
            {slots.map((s) => (
              <button key={s} type="button" className={`chip chip-btn${time === s ? ' chip-accent' : ''}`} aria-pressed={time === s} onClick={() => setTime(s)}>
                {s}
              </button>
            ))}
          </div>
        )}
      </fieldset>
      {svc.online ? (
        <fieldset className="segmented" aria-label={t('pandits.mode')} style={{ alignSelf: 'flex-start' }}>
          {(['in_person', 'online'] as const).map((m) => (
            <label key={m} className="segmented-item">
              <input type="radio" name="pd-mode" checked={mode === m} onChange={() => setMode(m)} />
              <span>{t(m === 'online' ? 'pandits.online' : 'pandits.inPerson')}</span>
            </label>
          ))}
        </fieldset>
      ) : null}
      {mode === 'in_person' ? (
        <label className="field">
          <span>{t('pandits.address')}</span>
          <textarea className="textarea" rows={2} required minLength={5} maxLength={500} value={address} onChange={(e) => setAddress(e.target.value)} />
        </label>
      ) : null}
      <label className="field">
        <span>{t('pandits.phone')}</span>
        <input className="input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} aria-invalid={!phoneOk} placeholder={t('common.optional')} />
      </label>
      <label className="field">
        <span>{t('pandits.notes')}</span>
        <textarea className="textarea" rows={2} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t('common.optional')} />
      </label>
      {book.error ? <ErrorState error={book.error} /> : null}
      <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }} disabled={!valid || book.isPending}>
        {book.isPending ? t('common.loading') : t('pandits.book')}
      </button>
    </form>
  );
}

// ---------- my bookings (+ pandit dashboard) ----------

export function MyBookingsPage() {
  const t = useT();
  return (
    <div className="page">
      <PageHeader title={t('pandits.myBookings')} back="/pandits" />
      <RequireAuth>
        <div className="stack-lg">
          <UserBookings />
          <PanditDashboard />
        </div>
      </RequireAuth>
    </div>
  );
}

function UserBookings() {
  const t = useT();
  const q = useQuery({ queryKey: ['pandits', 'bookings', 'mine'], queryFn: () => api<Booking[]>('/me/pandit-bookings') });
  if (q.isPending) return <Loading lines={3} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  if (!q.data.length) return <Empty>{t('pandits.noBookings')}</Empty>;
  return (
    <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
      {q.data.map((b) => (
        <li key={b.id}>
          <UserBookingCard b={b} />
        </li>
      ))}
    </ul>
  );
}

function BookingSummary({ b, who }: { b: Booking; who: string }) {
  const t = useT();
  const locale = useLocale();
  const f = useFormat();
  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <strong>{pick(b.serviceName, locale)}</strong>
        <StatusChip status={b.status} />
      </div>
      <span className="small">{who}</span>
      <span className="muted small">
        {f.date(b.startsAt, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })} · {t(b.mode === 'online' ? 'pandits.online' : 'pandits.inPerson')}
      </span>
      {b.address ? <span className="small">{b.address}</span> : null}
      {b.notes ? <span className="muted small">{b.notes}</span> : null}
      {b.declineReason ? <span className="muted small">{b.declineReason}</span> : null}
    </>
  );
}

function UserBookingCard({ b }: { b: Booking }) {
  const t = useT();
  const locale = useLocale();
  const qc = useQueryClient();
  const [reviewing, setReviewing] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const done = () => void qc.invalidateQueries({ queryKey: ['pandits'] });
  const cancel = useMutation({ mutationFn: () => api(`/me/pandit-bookings/${b.id}/cancel`, { method: 'POST', body: {} }), onSuccess: done });
  const review = useMutation({
    mutationFn: () => api(`/me/pandit-bookings/${b.id}/review`, { method: 'POST', body: { rating, comment: comment.trim() || undefined } }),
    onSuccess: () => setReviewing(false),
  });
  const alreadyReviewed = review.error instanceof ApiError && review.error.status === 409;
  return (
    <article className="card stack" style={{ gap: 4 }}>
      <BookingSummary b={b} who={b.pandit ? pick(b.pandit.name, locale) : ''} />
      {b.pandit?.phone ? <a href={`tel:${b.pandit.phone.replace(/[^\d+]/g, '')}`}>{b.pandit.phone}</a> : null}
      {b.pandit?.email ? <a href={`mailto:${b.pandit.email}`}>{b.pandit.email}</a> : null}
      <div className="row">
        {canCancelBooking(b) ? (
          <button type="button" className="btn btn-sm btn-ghost" disabled={cancel.isPending} onClick={() => window.confirm(t('pandits.cancelConfirm')) && cancel.mutate()}>
            {t('common.cancel')}
          </button>
        ) : null}
        {b.status === 'completed' && !review.isSuccess && !alreadyReviewed && !reviewing ? (
          <button type="button" className="btn btn-sm" onClick={() => setReviewing(true)}>
            {t('pandits.review')}
          </button>
        ) : null}
      </div>
      {review.isSuccess || alreadyReviewed ? <p className="small muted">{t('pandits.reviewed')}</p> : null}
      {cancel.error ? <ErrorState error={cancel.error} /> : null}
      {reviewing ? (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            review.mutate();
          }}
        >
          <fieldset className="row" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="small">{t('pandits.rating')}</legend>
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className="chip chip-btn" style={{ cursor: 'pointer' }}>
                <input type="radio" name={`rv-${b.id}`} className="sr-only" checked={rating === n} onChange={() => setRating(n)} />
                <span aria-hidden="true">{n <= rating ? '★' : '☆'}</span>
                <span className="sr-only">{n}</span>
              </label>
            ))}
          </fieldset>
          <textarea className="textarea" rows={2} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} aria-label={t('pandits.comment')} placeholder={t('pandits.comment')} />
          {review.error && !alreadyReviewed ? <ErrorState error={review.error} /> : null}
          <div className="row">
            <button type="submit" className="btn btn-primary btn-sm" disabled={review.isPending}>
              {t('common.submit')}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReviewing(false)}>
              {t('common.cancel')}
            </button>
          </div>
        </form>
      ) : null}
    </article>
  );
}

/** Shown only when this account is linked to a pandit profile. */
function PanditDashboard() {
  const t = useT();
  const qc = useQueryClient();
  const me = useQuery({ queryKey: ['pandits', 'me'], queryFn: () => api<Pandit>('/me/pandit').catch((e) => (e instanceof ApiError && e.isNotFound ? null : Promise.reject(e))) });
  const list = useQuery({ queryKey: ['pandits', 'bookings', 'incoming'], queryFn: () => api<Booking[]>('/me/pandit/bookings'), enabled: !!me.data });
  const setAccepting = useMutation({
    mutationFn: (on: boolean) => api('/me/pandit', { method: 'PATCH', body: { acceptingBookings: on } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['pandits', 'me'] }),
  });
  if (!me.data) return null;
  return (
    <section className="stack" aria-labelledby="pd-dash-h">
      <h2 id="pd-dash-h" className="eyebrow">
        {t('pandits.dashboard')}
      </h2>
      <label className="row" style={{ gap: 8 }}>
        <input type="checkbox" checked={me.data.acceptingBookings} disabled={setAccepting.isPending} onChange={(e) => setAccepting.mutate(e.target.checked)} />
        <span>{t('pandits.accepting')}</span>
      </label>
      {list.isPending ? (
        <Loading lines={2} />
      ) : list.error ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : !list.data.length ? (
        <Empty>{t('pandits.noBookings')}</Empty>
      ) : (
        <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {list.data.map((b) => (
            <li key={b.id}>
              <IncomingCard b={b} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function IncomingCard({ b }: { b: Booking }) {
  const t = useT();
  const qc = useQueryClient();
  const act = useMutation({
    mutationFn: (action: 'accept' | 'decline' | 'cancel' | 'complete') => api(`/me/pandit/bookings/${b.id}/${action}`, { method: 'POST', body: {} }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['pandits', 'bookings', 'incoming'] }),
  });
  const [now] = useState(Date.now);
  const started = new Date(b.startsAt).getTime() <= now;
  return (
    <article className="card stack" style={{ gap: 4 }}>
      <BookingSummary b={b} who={b.userName ?? ''} />
      {b.contactPhone ? <a href={`tel:${b.contactPhone.replace(/[^\d+]/g, '')}`}>{b.contactPhone}</a> : null}
      <div className="row">
        {b.status === 'requested' ? (
          <>
            <button type="button" className="btn btn-sm btn-primary" disabled={act.isPending} onClick={() => act.mutate('accept')}>
              {t('pandits.accept')}
            </button>
            <button type="button" className="btn btn-sm" disabled={act.isPending} onClick={() => act.mutate('decline')}>
              {t('pandits.decline')}
            </button>
          </>
        ) : null}
        {b.status === 'accepted' && started ? (
          <button type="button" className="btn btn-sm btn-primary" disabled={act.isPending} onClick={() => act.mutate('complete')}>
            {t('pandits.complete')}
          </button>
        ) : null}
        {b.status === 'accepted' && !started ? (
          <button type="button" className="btn btn-sm btn-ghost" disabled={act.isPending} onClick={() => window.confirm(t('pandits.cancelConfirm')) && act.mutate('cancel')}>
            {t('common.cancel')}
          </button>
        ) : null}
      </div>
      {act.error ? <ErrorState error={act.error} /> : null}
    </article>
  );
}
