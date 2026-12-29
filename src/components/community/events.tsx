'use client';

import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { byDay, EVENT_KINDS, eventEnded, type CommunityEvent, type MyEvent, type RsvpStatus } from '@/lib/community';
import { pick } from '@/lib/i18n';
import { directionsUrl } from '@/lib/temples';
import { useFormat, useLocale, useT } from '../locale-provider';
import { useSession } from '../session';
import { Empty, ErrorState, Loading, PageHeader, RequireAuth, SignInPrompt, useHydrated } from '../ui';
import { MapView } from './map-view';
import { InviteBox, MyInvites, TimelineSection, UpdatesSection } from './onusthan';
import { useGeo } from './temples';

const PAGE = 20;
const REMINDERS = [30, 120, 1440] as const;

function EventRow({ e }: { e: Pick<CommunityEvent, 'id' | 'slug' | 'title' | 'kind' | 'startsAt' | 'venue' | 'onlineUrl' | 'cancelledAt'> & { seatsLeft?: number | null; going?: number }; badge?: string }) {
  const t = useT();
  const locale = useLocale();
  const f = useFormat();
  return (
    <Link href={`/events/${e.slug}`} className="list-item" style={{ alignItems: 'flex-start' }}>
      <span className="stack" style={{ gap: 2, flex: 1, minWidth: 0 }}>
        <strong style={e.cancelledAt ? { textDecoration: 'line-through' } : undefined}>{pick(e.title, locale)}</strong>
        <span className="muted small">
          {f.time(e.startsAt)} · {e.venue ?? (e.onlineUrl ? t('events.onlineEvent') : '')}
        </span>
        <span className="muted tiny">
          {t(`events.kind.${e.kind}`)}
          {e.going ? ` · ${t('events.goingCount', { n: e.going })}` : ''}
        </span>
      </span>
      {e.cancelledAt ? <span className="chip chip-danger">{t('events.cancelled')}</span> : e.seatsLeft === 0 ? <span className="chip chip-warn">{t('events.fullShort')}</span> : null}
    </Link>
  );
}

// ---------- list ----------

export function EventsHome() {
  const t = useT();
  const f = useFormat();
  const hydrated = useHydrated();
  const { signedIn } = useSession();
  const geo = useGeo();
  const [kind, setKind] = useState('');
  const [near, setNear] = useState(false);
  const point = near && geo.status === 'ok' ? { lat: geo.lat, lng: geo.lng, radiusKm: 50 } : {};
  const list = useInfiniteQuery({
    queryKey: ['events', 'list', kind, point],
    queryFn: ({ pageParam }) => api<CommunityEvent[]>('/events', { query: { kind: kind || undefined, ...point, limit: PAGE, offset: pageParam } }),
    initialPageParam: 0,
    getNextPageParam: (last, all) => (last.length === PAGE ? all.length * PAGE : undefined),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
    enabled: hydrated,
  });
  const days = useMemo(() => byDay(list.data?.pages.flat() ?? []), [list.data]);
  return (
    <div className="page">
      <PageHeader
        title={t('events.title')}
        subtitle={t('events.subtitle')}
        back="/sangathan"
        actions={
          hydrated && signedIn ? (
            <Link href="/events/mine" className="btn btn-sm">
              {t('events.mine')}
            </Link>
          ) : null
        }
      />
      <div className="stack">
        <div className="row">
          <select className="select" value={kind} onChange={(e) => setKind(e.target.value)} aria-label={t('events.kindLabel')} style={{ flex: 1, minWidth: 140 }}>
            <option value="">{t('common.all')}</option>
            {EVENT_KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`events.kind.${k}`)}
              </option>
            ))}
          </select>
          <button
            type="button"
            className={`btn btn-sm${near ? ' btn-primary' : ''}`}
            aria-pressed={near}
            disabled={geo.status === 'busy'}
            onClick={() => {
              if (!near && geo.status !== 'ok') geo.locate();
              setNear((n) => !n);
            }}
          >
            {t('temples.nearMe')}
          </button>
        </div>
        {near && geo.status === 'denied' ? <p className="notice">{t('temples.locationDenied')}</p> : null}
        {!hydrated || list.isPending ? (
          <Loading lines={4} />
        ) : list.error ? (
          <ErrorState error={list.error} onRetry={() => void list.refetch()} />
        ) : !days.length ? (
          <Empty>{t('events.empty')}</Empty>
        ) : (
          <>
            {days.map((d) => (
              <section key={d.day} className="stack" style={{ gap: 6 }} aria-label={f.date(d.items[0].startsAt, { weekday: 'long', day: 'numeric', month: 'long' })}>
                <h2 className="eyebrow">{f.date(d.items[0].startsAt, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
                <ul className="list">
                  {d.items.map((e) => (
                    <li key={e.id}>
                      <EventRow e={e} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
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

// ---------- detail ----------

export function EventDetail({ id }: { id: string }) {
  const t = useT();
  const locale = useLocale();
  const f = useFormat();
  const hydrated = useHydrated();
  const { signedIn } = useSession();
  const q = useQuery({ queryKey: ['events', 'one', id, signedIn], queryFn: () => api<CommunityEvent>(`/events/${id}`), staleTime: 60_000, enabled: hydrated });
  const e = hydrated ? q.data : undefined;
  const points = useMemo(() => (e?.latitude != null && e.longitude != null ? [{ id: e.id, lat: e.latitude, lng: e.longitude, label: pick(e.title, locale) }] : []), [e, locale]);
  const when = e ? `${f.date(e.startsAt, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, ${f.time(e.startsAt)} – ${f.time(e.endsAt)}` : '';
  return (
    <div className="page">
      <PageHeader title={e ? pick(e.title, locale) : t('events.title')} subtitle={e ? t(`events.kind.${e.kind}`) : undefined} back="/events" />
      {!e && (!hydrated || q.isPending) ? (
        <Loading lines={5} />
      ) : q.error || !e ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <div className="stack-lg">
          {e.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={e.coverUrl} alt="" className="temple-cover" />
          ) : null}
          {e.cancelledAt ? (
            <p className="notice notice-error" role="status">
              {t('events.cancelled')}
              {e.cancelReason ? `: ${e.cancelReason}` : ''}
            </p>
          ) : null}
          <section className="card stack" style={{ gap: 6 }}>
            <span>
              <strong>{t('events.when')}:</strong> {when}
            </span>
            {e.venue || e.address ? (
              <span>
                <strong>{t('events.where')}:</strong> {[e.venue, e.address].filter(Boolean).join(', ')}
              </span>
            ) : null}
            {e.organizer ? (
              <span>
                <strong>{t('events.organizer')}:</strong> {e.organizer}
              </span>
            ) : null}
            <span className="muted small">
              {t('events.goingCount', { n: e.going })} · {t('events.interestedCount', { n: e.interested })}
              {e.seatsLeft != null ? ` · ${e.seatsLeft ? t('events.seatsLeft', { n: e.seatsLeft }) : t('events.fullShort')}` : ''}
            </span>
            <div className="row">
              <a className="btn btn-sm" href={`/api/proxy/events/${e.slug}/ics`} download>
                {t('events.calendar')}
              </a>
              {e.onlineUrl && !e.cancelledAt ? (
                <a className="btn btn-sm" href={e.onlineUrl} target="_blank" rel="noopener noreferrer">
                  {t('events.online')}
                </a>
              ) : null}
              {e.latitude != null && e.longitude != null ? (
                <a className="btn btn-sm" href={directionsUrl(e.latitude, e.longitude)} target="_blank" rel="noopener noreferrer">
                  {t('temples.directions')}
                </a>
              ) : null}
            </div>
          </section>
          {e.myInvite ? <InviteBox e={e} ended={eventEnded(e)} /> : null}
          {!e.myInvite && !e.cancelledAt && !eventEnded(e) ? signedIn ? <RsvpBox e={e} /> : <SignInPrompt message="events.signInToRsvp" /> : null}
          {eventEnded(e) ? <p className="muted">{t('events.ended')}</p> : null}
          {e.description ? <p style={{ whiteSpace: 'pre-line' }}>{pick(e.description, locale)}</p> : null}
          {e.timeline?.length ? <TimelineSection items={e.timeline} /> : null}
          {e.updates?.length ? <UpdatesSection updates={e.updates} /> : null}
          {points.length ? <MapView center={[points[0].lat, points[0].lng]} zoom={14} points={points} label={t('temples.map')} height={220} /> : null}
        </div>
      )}
    </div>
  );
}

function RsvpBox({ e }: { e: CommunityEvent }) {
  const t = useT();
  const qc = useQueryClient();
  const mine = e.myRsvp;
  const [guests, setGuests] = useState(mine?.guests ?? 0);
  const [reminder, setReminder] = useState<number | null>(mine ? mine.reminderMinutes : 120);
  const save = useMutation({
    mutationFn: (status: Exclude<RsvpStatus, 'waitlist'>) => api(`/events/${e.slug}/rsvp`, { method: 'PUT', body: { status, guests: status === 'going' ? guests : 0, reminderMinutes: reminder } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['events'] }),
  });
  const status = mine?.status;
  const full = e.seatsLeft != null && e.seatsLeft < 1 + guests && status !== 'going';
  return (
    <section className="card stack" aria-labelledby="ev-rsvp-h">
      <h2 id="ev-rsvp-h" className="eyebrow">
        {t('events.rsvp')}
      </h2>
      {status === 'waitlist' ? <p className="notice" role="status">{t('events.onWaitlist')}</p> : null}
      <div className="row" role="group" aria-label={t('events.rsvp')}>
        {(['going', 'interested', 'not_going'] as const).map((s) => {
          const on = status === s || (s === 'going' && status === 'waitlist');
          return (
            <button key={s} type="button" className={`btn btn-sm${on ? ' btn-primary' : ''}`} aria-pressed={on} disabled={save.isPending} onClick={() => save.mutate(s)}>
              {t(s === 'going' ? 'events.going' : s === 'interested' ? 'events.interested' : 'events.notGoing')}
            </button>
          );
        })}
      </div>
      {full ? <p className="small muted">{t('events.full')}</p> : null}
      <div className="row">
        <label className="field" style={{ minWidth: 120 }}>
          <span>{t('events.guests')}</span>
          <input className="input" type="number" min={0} max={10} value={guests} onChange={(ev) => setGuests(Math.max(0, Math.min(10, Number(ev.target.value) || 0)))} />
        </label>
        <label className="field" style={{ minWidth: 160 }}>
          <span>{t('events.reminder')}</span>
          <select className="select" value={reminder ?? ''} onChange={(ev) => setReminder(ev.target.value ? Number(ev.target.value) : null)}>
            {REMINDERS.map((m) => (
              <option key={m} value={m}>
                {m >= 1440 ? t('events.reminderDay') : m >= 60 ? t('events.reminderHours', { n: m / 60 }) : t('events.reminderMinutes', { n: m })}
              </option>
            ))}
            <option value="">{t('common.none')}</option>
          </select>
        </label>
      </div>
      {status === 'going' || status === 'interested' || status === 'waitlist' ? (
        <button type="button" className="btn btn-sm btn-ghost" style={{ alignSelf: 'flex-start' }} disabled={save.isPending} onClick={() => save.mutate(status === 'waitlist' ? 'going' : status)}>
          {t('common.save')}
        </button>
      ) : null}
      {save.isSuccess ? (
        <span className="small muted" role="status">
          {t('common.saved')}
        </span>
      ) : null}
      {save.error ? <ErrorState error={save.error} /> : null}
    </section>
  );
}

// ---------- mine ----------

export function MyEventsPage() {
  const t = useT();
  return (
    <div className="page">
      <PageHeader title={t('events.mine')} back="/events" />
      <RequireAuth>
        <div className="stack-lg">
          <MyInvites />
          <MyEvents />
        </div>
      </RequireAuth>
    </div>
  );
}

function MyEvents() {
  const t = useT();
  const f = useFormat();
  const q = useQuery({ queryKey: ['events', 'mine'], queryFn: () => api<MyEvent[]>('/me/events') });
  if (q.isPending) return <Loading lines={3} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  if (!q.data.length) return <Empty>{t('events.noMine')}</Empty>;
  return (
    <ul className="list">
      {q.data.map(({ rsvp, event }) => (
        <li key={event.id} className="stack" style={{ gap: 0 }}>
          <EventRow e={event} />
          <span className="muted tiny" style={{ paddingInline: 12 }}>
            {f.date(event.startsAt)} · {t(rsvp.status === 'going' ? 'events.going' : rsvp.status === 'waitlist' ? 'events.onWaitlist' : 'events.interested')}
          </span>
        </li>
      ))}
    </ul>
  );
}
