'use client';

import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useDeferredValue, useMemo, useState, type FormEvent } from 'react';
import { api } from '@/lib/api';
import { pick } from '@/lib/i18n';
import { boxQuery, COUNTRY_RE, directionsUrl, distanceLabel, PHONE_RE, sortedArati, type MapTemple, type Submission, type Temple } from '@/lib/temples';
import { Icon } from '../icons';
import { useFormat, useLocale, useT } from '../locale-provider';
import { useSession } from '../session';
import { Empty, ErrorState, Loading, PageHeader, RequireAuth, useHydrated } from '../ui';
import { MapView, type MapPoint } from './map-view';

const TRADITIONS = ['general', 'vaishnava', 'shaiva', 'shakta', 'smarta', 'advaita', 'dvaita', 'vishishtadvaita', 'other'] as const;
const DHAKA: [number, number] = [23.8103, 90.4125];
type Page = { items: Temple[]; nextCursor: string | null };

export function useGeo() {
  const [state, setState] = useState<{ status: 'idle' | 'busy' | 'ok' | 'denied'; lat?: number; lng?: number }>({ status: 'idle' });
  const locate = () => {
    if (!navigator.geolocation) return setState({ status: 'denied' });
    setState((s) => ({ ...s, status: 'busy' }));
    navigator.geolocation.getCurrentPosition(
      (p) => setState({ status: 'ok', lat: Math.round(p.coords.latitude * 1000) / 1000, lng: Math.round(p.coords.longitude * 1000) / 1000 }),
      () => setState({ status: 'denied' }),
      { maximumAge: 5 * 60_000, timeout: 15_000 },
    );
  };
  return { ...state, locate };
}

function TempleRow({ temple }: { temple: Temple }) {
  const t = useT();
  const locale = useLocale();
  return (
    <Link href={`/temples/${temple.id}`} className="list-item" style={{ alignItems: 'flex-start' }}>
      <span className="hub-icon" aria-hidden="true">
        {temple.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={temple.coverUrl} alt="" loading="lazy" width={40} height={40} style={{ borderRadius: 8, objectFit: 'cover' }} />
        ) : (
          <Icon name="temple" />
        )}
      </span>
      <span className="stack" style={{ gap: 2, flex: 1, minWidth: 0 }}>
        <strong>
          {pick(temple.name, locale)} {temple.verified ? <span className="chip chip-success tiny">✓ {t('temples.verified')}</span> : null}
        </strong>
        <span className="muted small">{[temple.address, temple.city, temple.country].filter(Boolean).join(', ')}</span>
        <span className="muted tiny">
          {t(`tradition.${temple.tradition}` as 'tradition.general')}
          {temple.distanceM != null ? ` · ${distanceLabel(temple.distanceM)}` : ''}
        </span>
      </span>
    </Link>
  );
}

// ---------- home: list / map / near me ----------

export function TemplesHome() {
  const t = useT();
  const hydrated = useHydrated();
  const { signedIn } = useSession();
  const [view, setView] = useState<'list' | 'map' | 'near'>('list');
  return (
    <div className="page">
      <PageHeader
        title={t('temples.title')}
        subtitle={t('temples.subtitle')}
        back="/more"
        actions={
          hydrated && signedIn ? (
            <Link href="/temples/submit" className="btn btn-sm">
              {t('temples.submit')}
            </Link>
          ) : null
        }
      />
      <div className="stack-lg">
        <fieldset className="segmented" aria-label={t('temples.view')} style={{ alignSelf: 'flex-start' }}>
          {(['list', 'map', 'near'] as const).map((v) => (
            <label key={v} className="segmented-item">
              <input type="radio" name="tp-view" checked={view === v} onChange={() => setView(v)} />
              <span>{t(v === 'list' ? 'temples.list' : v === 'map' ? 'temples.map' : 'temples.nearMe')}</span>
            </label>
          ))}
        </fieldset>
        {!hydrated ? <Loading lines={4} /> : view === 'list' ? <TempleList /> : view === 'map' ? <TempleMap /> : <Nearby />}
      </div>
    </div>
  );
}

function TempleList() {
  const t = useT();
  const [q, setQ] = useState('');
  const [tradition, setTradition] = useState('');
  const term = useDeferredValue(q.trim().length >= 2 ? q.trim() : '');
  const list = useInfiniteQuery({
    queryKey: ['temples', 'list', term, tradition],
    queryFn: ({ pageParam }) => api<Page>('/temples', { query: { q: term || undefined, tradition: tradition || undefined, limit: 20, cursor: pageParam || undefined } }),
    initialPageParam: '',
    getNextPageParam: (p) => p.nextCursor ?? undefined,
    staleTime: 10 * 60_000,
  });
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <div className="stack">
      <div className="row">
        <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('temples.search')} aria-label={t('temples.search')} style={{ flex: 2, minWidth: 180 }} />
        <TraditionSelect value={tradition} onChange={setTradition} />
      </div>
      {list.isPending ? (
        <Loading lines={4} />
      ) : list.error ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : !items.length ? (
        <Empty>{t('temples.empty')}</Empty>
      ) : (
        <>
          <ul className="list" aria-live="polite">
            {items.map((x) => (
              <li key={x.id}>
                <TempleRow temple={x} />
              </li>
            ))}
          </ul>
          {list.hasNextPage ? (
            <button type="button" className="btn" style={{ alignSelf: 'center' }} disabled={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
              {t('common.loadMore')}
            </button>
          ) : null}
        </>
      )}
    </div>
  );
}

export function TraditionSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const t = useT();
  return (
    <select className="select" value={value} onChange={(e) => onChange(e.target.value)} aria-label={t('chat.traditions')} style={{ flex: 1, minWidth: 140 }}>
      <option value="">{t('common.all')}</option>
      {TRADITIONS.map((x) => (
        <option key={x} value={x}>
          {t(`tradition.${x}`)}
        </option>
      ))}
    </select>
  );
}

function TempleMap() {
  const t = useT();
  const locale = useLocale();
  const geo = useGeo();
  const [box, setBox] = useState<ReturnType<typeof boxQuery> | null>(null);
  const q = useQuery({
    queryKey: ['temples', 'map', box],
    queryFn: () => api<MapTemple[]>('/temples/map', { query: box! }),
    enabled: !!box,
    staleTime: 10 * 60_000,
    placeholderData: keepPreviousData,
  });
  const points = useMemo<MapPoint[]>(() => (q.data ?? []).map((x) => ({ id: x.id, lat: x.latitude, lng: x.longitude, label: pick(x.name, locale), href: `/temples/${x.id}` })), [q.data, locale]);
  const center = useMemo<[number, number]>(() => (geo.status === 'ok' ? [geo.lat!, geo.lng!] : DHAKA), [geo.status, geo.lat, geo.lng]);
  return (
    <div className="stack">
      <div className="row">
        <button type="button" className="btn btn-sm" onClick={geo.locate} disabled={geo.status === 'busy'}>
          {geo.status === 'busy' ? t('common.loading') : t('temples.centerOnMe')}
        </button>
        <span className="muted small" aria-live="polite">
          {q.data ? t('temples.inView', { n: q.data.length }) : ''}
        </span>
      </div>
      {geo.status === 'denied' ? <p className="notice notice-warn small">{t('temples.locationDenied')}</p> : null}
      {q.error ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : null}
      <MapView center={center} zoom={geo.status === 'ok' ? 12 : 6} points={points} onBounds={(b) => setBox(boxQuery(b))} label={t('temples.map')} height={440} />
      {/* The same temples as a list, for keyboard and screen reader users. */}
      {points.length ? (
        <details>
          <summary className="small">{t('temples.listInView')}</summary>
          <ul className="list" style={{ marginTop: 8 }}>
            {points.map((p) => (
              <li key={p.id}>
                <Link href={p.href!} className="list-item">
                  {p.label}
                </Link>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

function Nearby() {
  const t = useT();
  const geo = useGeo();
  const [radius, setRadius] = useState(10);
  const [tradition, setTradition] = useState('');
  const q = useQuery({
    queryKey: ['temples', 'nearby', geo.lat, geo.lng, radius, tradition],
    queryFn: () => api<Temple[]>('/temples/nearby', { query: { lat: geo.lat!, lng: geo.lng!, radiusKm: radius, tradition: tradition || undefined, limit: 30 } }),
    enabled: geo.status === 'ok',
    staleTime: 5 * 60_000,
  });
  if (geo.status === 'idle' || geo.status === 'busy')
    return (
      <section className="card stack" style={{ alignItems: 'flex-start' }}>
        <p>{t('temples.nearHelp')}</p>
        <button type="button" className="btn btn-primary" onClick={geo.locate} disabled={geo.status === 'busy'}>
          {geo.status === 'busy' ? t('common.loading') : t('temples.useLocation')}
        </button>
      </section>
    );
  if (geo.status === 'denied') return <p className="notice notice-warn">{t('temples.locationDenied')}</p>;
  return (
    <div className="stack">
      <div className="row">
        <label className="row small" style={{ gap: 6 }}>
          <span>{t('temples.radius')}</span>
          <select className="select" value={radius} onChange={(e) => setRadius(Number(e.target.value))} style={{ width: 'auto' }}>
            {[2, 5, 10, 25, 50, 100].map((r) => (
              <option key={r} value={r}>
                {r} km
              </option>
            ))}
          </select>
        </label>
        <TraditionSelect value={tradition} onChange={setTradition} />
      </div>
      {q.isPending ? (
        <Loading lines={4} />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : !q.data.length ? (
        <Empty>{t('temples.noneNear', { n: radius })}</Empty>
      ) : (
        <ul className="list" aria-live="polite">
          {q.data.map((x) => (
            <li key={x.id}>
              <TempleRow temple={x} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------- detail ----------

function useTempleFavorites() {
  const { signedIn } = useSession();
  return useQuery({ queryKey: ['temples', 'favorites'], queryFn: () => api<Temple[]>('/me/temples/favorites'), enabled: signedIn });
}

export function TempleDetail({ id }: { id: string }) {
  const t = useT();
  const locale = useLocale();
  const hydrated = useHydrated();
  const { signedIn } = useSession();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['temples', 'one', id], queryFn: () => api<Temple>(`/temples/${id}`), staleTime: 10 * 60_000 });
  const favs = useTempleFavorites();
  const x = hydrated ? q.data : undefined;
  const fav = !!x && !!favs.data?.some((f) => f.id === x.id);
  const toggle = useMutation({
    mutationFn: (on: boolean) => api(`/me/temples/favorites/${x!.id}`, { method: on ? 'PUT' : 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['temples', 'favorites'] }),
  });
  const point = useMemo<MapPoint[]>(() => (x ? [{ id: x.id, lat: x.latitude, lng: x.longitude, label: pick(x.name, locale) }] : []), [x, locale]);
  const center = useMemo<[number, number]>(() => (x ? [x.latitude, x.longitude] : DHAKA), [x]);
  return (
    <div className="page">
      <PageHeader title={x ? pick(x.name, locale) : t('temples.title')} subtitle={x ? t(`tradition.${x.tradition}` as 'tradition.general') : undefined} back="/temples" />
      {!x && (!hydrated || q.isPending) ? (
        <Loading lines={5} />
      ) : q.error || !x ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <div className="stack-lg">
          {x.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={x.coverUrl} alt="" className="temple-cover" />
          ) : null}
          <div className="row">
            <a className="btn btn-primary btn-sm" href={directionsUrl(x.latitude, x.longitude)} target="_blank" rel="noopener noreferrer">
              {t('temples.directions')}
            </a>
            {signedIn ? (
              <button type="button" className={`btn btn-sm${fav ? ' btn-primary' : ''}`} aria-pressed={fav} disabled={toggle.isPending || favs.isPending} onClick={() => toggle.mutate(!fav)}>
                {fav ? `♥ ${t('common.unfavorite')}` : `♡ ${t('common.favorite')}`}
              </button>
            ) : null}
            {x.verified ? <span className="chip chip-success">✓ {t('temples.verified')}</span> : <span className="chip chip-warn">{t('temples.unverified')}</span>}
          </div>
          {x.description ? <p>{pick(x.description, locale)}</p> : null}
          <section className="card stack" aria-labelledby="tp-ad-h">
            <h2 id="tp-ad-h" className="eyebrow">
              {t('temples.address')}
            </h2>
            <p style={{ margin: 0 }}>{[x.address, x.city, x.country].filter(Boolean).join(', ')}</p>
            {x.openingHours ? <p className="small muted">{pick(x.openingHours, locale)}</p> : null}
            <MapView center={center} zoom={14} points={point} label={t('temples.map')} height={220} />
          </section>
          {x.aratiTimes.length ? (
            <section className="card stack" aria-labelledby="tp-ar-h">
              <h2 id="tp-ar-h" className="eyebrow">
                {t('temples.arati')}
              </h2>
              <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0, gap: 6 }}>
                {sortedArati(x.aratiTimes).map((a, i) => (
                  <li key={i} className="row" style={{ justifyContent: 'space-between' }}>
                    <span>{pick(a.label as never, locale)}</span>
                    <strong>{a.time}</strong>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {x.phone || x.email || x.website ? (
            <section className="card stack" aria-labelledby="tp-ct-h">
              <h2 id="tp-ct-h" className="eyebrow">
                {t('temples.contact')}
              </h2>
              {x.phone ? <a href={`tel:${x.phone.replace(/[^\d+]/g, '')}`}>{x.phone}</a> : null}
              {x.email ? <a href={`mailto:${x.email}`}>{x.email}</a> : null}
              {x.website ? (
                <a href={x.website} target="_blank" rel="noopener noreferrer">
                  {x.website}
                </a>
              ) : null}
            </section>
          ) : null}
          {signedIn ? (
            <Link href={`/temples/submit?templeId=${x.id}`} className="small">
              {t('temples.suggestEdit')}
            </Link>
          ) : null}
          <p className="muted tiny">
            {x.license ? `${t('common.license')}: ${x.license}. ` : ''}
            {x.attribution}
          </p>
        </div>
      )}
    </div>
  );
}

// ---------- submit ----------

export function TempleSubmitPage({ templeId }: { templeId?: string }) {
  const t = useT();
  return (
    <div className="page">
      <PageHeader title={templeId ? t('temples.suggestEdit') : t('temples.submit')} subtitle={t('temples.submitHelp')} back={templeId ? `/temples/${templeId}` : '/temples'} />
      <RequireAuth>
        <SubmitForm templeId={templeId} />
        <MySubmissions />
      </RequireAuth>
    </div>
  );
}

function SubmitForm({ templeId }: { templeId?: string }) {
  const t = useT();
  const locale = useLocale();
  const qc = useQueryClient();
  const geo = useGeo();
  const existing = useQuery({ queryKey: ['temples', 'one', templeId], queryFn: () => api<Temple>(`/temples/${templeId}`), enabled: !!templeId });
  const base = existing.data;
  const [f, setF] = useState({ name: '', address: '', city: '', country: '', tradition: '', phone: '', website: '', note: '' });
  const [loc, setLoc] = useState<{ lat: number; lng: number } | null>(null);
  const [arati, setArati] = useState<{ time: string; label: string }[]>([]);
  const [seeded, setSeeded] = useState(false);
  if (base && !seeded) {
    setSeeded(true);
    setF({ name: pick(base.name, locale), address: base.address, city: base.city ?? '', country: base.country, tradition: base.tradition, phone: base.phone ?? '', website: base.website ?? '', note: '' });
    setLoc({ lat: base.latitude, lng: base.longitude });
    setArati(base.aratiTimes.map((a) => ({ time: a.time, label: pick(a.label as never, locale) })));
  }
  if (geo.status === 'ok' && !loc && !templeId) setLoc({ lat: geo.lat!, lng: geo.lng! });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((o) => ({ ...o, [k]: e.target.value }));
  const submit = useMutation({
    mutationFn: () =>
      api('/me/temples/submissions', {
        method: 'POST',
        body: {
          templeId,
          note: f.note.trim() || undefined,
          data: {
            name: { [locale]: f.name.trim() },
            address: f.address.trim(),
            city: f.city.trim() || undefined,
            country: f.country.trim().toUpperCase(),
            tradition: f.tradition || undefined,
            latitude: loc!.lat,
            longitude: loc!.lng,
            phone: f.phone.trim() || undefined,
            website: f.website.trim() || undefined,
            aratiTimes: arati.filter((a) => a.time).map((a) => ({ time: a.time, label: { [locale]: a.label.trim() || a.time } })),
          },
        },
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['temples', 'submissions'] }),
  });
  const countryOk = COUNTRY_RE.test(f.country.trim().toUpperCase());
  const phoneOk = !f.phone.trim() || PHONE_RE.test(f.phone.trim());
  const valid = f.name.trim() && f.address.trim().length >= 3 && countryOk && phoneOk && loc;
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (valid) submit.mutate();
  };
  if (submit.isSuccess) return <p className="notice notice-success">{t('temples.submitted')}</p>;
  if (templeId && existing.isPending) return <Loading lines={4} />;
  const center: [number, number] = loc ? [loc.lat, loc.lng] : DHAKA;
  return (
    <form className="card stack" onSubmit={onSubmit}>
      <label className="field">
        <span>{t('temples.name')}</span>
        <input className="input" required maxLength={200} value={f.name} onChange={set('name')} />
      </label>
      <label className="field">
        <span>{t('temples.address')}</span>
        <input className="input" required minLength={3} maxLength={500} value={f.address} onChange={set('address')} />
      </label>
      <div className="row">
        <label className="field" style={{ flex: 2, minWidth: 140 }}>
          <span>{t('temples.city')}</span>
          <input className="input" maxLength={120} value={f.city} onChange={set('city')} />
        </label>
        <label className="field" style={{ flex: 1, minWidth: 120 }}>
          <span>{t('temples.country')}</span>
          <input className="input" required maxLength={2} value={f.country} onChange={set('country')} aria-invalid={!!f.country && !countryOk} style={{ textTransform: 'uppercase' }} />
        </label>
      </div>
      <label className="field">
        <span>{t('chat.traditions')}</span>
        <TraditionSelect value={f.tradition} onChange={(v) => setF((o) => ({ ...o, tradition: v }))} />
      </label>
      <div className="stack" style={{ gap: 6 }}>
        <div className="row">
          <span className="small">{t('temples.pickOnMap')}</span>
          <button type="button" className="btn btn-sm" onClick={geo.locate} disabled={geo.status === 'busy'}>
            {t('temples.useLocation')}
          </button>
        </div>
        <MapView center={center} zoom={loc ? 15 : 6} points={[]} picked={loc} onPick={(lat, lng) => setLoc({ lat: Math.round(lat * 1e5) / 1e5, lng: Math.round(lng * 1e5) / 1e5 })} label={t('temples.pickOnMap')} height={260} />
        <span className="muted tiny" aria-live="polite">
          {loc ? `${loc.lat}, ${loc.lng}` : t('temples.noLocation')}
        </span>
      </div>
      <div className="row">
        <label className="field" style={{ flex: 1, minWidth: 160 }}>
          <span>{t('temples.phone')}</span>
          <input className="input" type="tel" value={f.phone} onChange={set('phone')} aria-invalid={!phoneOk} />
        </label>
        <label className="field" style={{ flex: 1, minWidth: 160 }}>
          <span>{t('temples.website')}</span>
          <input className="input" type="url" value={f.website} onChange={set('website')} placeholder="https://" />
        </label>
      </div>
      <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 6 }}>
        <legend className="eyebrow">{t('temples.arati')}</legend>
        {arati.map((a, i) => (
          <div key={i} className="row">
            <input className="input" type="time" value={a.time} onChange={(e) => setArati((l) => l.map((x, j) => (j === i ? { ...x, time: e.target.value } : x)))} aria-label={t('pandits.time')} style={{ width: 130 }} />
            <input className="input" value={a.label} onChange={(e) => setArati((l) => l.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} aria-label={t('temples.aratiName')} placeholder={t('temples.aratiName')} style={{ flex: 1, minWidth: 120 }} />
            <button type="button" className="icon-btn" aria-label={t('common.delete')} onClick={() => setArati((l) => l.filter((_, j) => j !== i))}>
              <Icon name="close" size={18} />
            </button>
          </div>
        ))}
        <button type="button" className="btn btn-sm btn-ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setArati((l) => [...l, { time: '', label: '' }])} disabled={arati.length >= 20}>
          + {t('temples.addArati')}
        </button>
      </fieldset>
      <label className="field">
        <span>{t('temples.note')}</span>
        <textarea className="textarea" rows={2} maxLength={1000} value={f.note} onChange={set('note')} placeholder={t('common.optional')} />
      </label>
      {submit.error ? <ErrorState error={submit.error} /> : null}
      <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }} disabled={!valid || submit.isPending}>
        {submit.isPending ? t('common.loading') : t('common.submit')}
      </button>
    </form>
  );
}

function MySubmissions() {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const q = useQuery({ queryKey: ['temples', 'submissions'], queryFn: () => api<Submission[]>('/me/temples/submissions') });
  if (!q.data?.length) return null;
  return (
    <section className="stack" style={{ marginTop: 24 }} aria-labelledby="tp-sub-h">
      <h2 id="tp-sub-h" className="eyebrow">
        {t('temples.mySubmissions')}
      </h2>
      <ul className="list">
        {q.data.map((s) => (
          <li key={s.id} className="list-item">
            <span className="stack" style={{ gap: 2, flex: 1 }}>
              <strong>{s.data.name ? pick(s.data.name as never, locale) : '—'}</strong>
              <span className="muted tiny">{f.date(s.createdAt)}</span>
              {s.reviewNote ? <span className="small muted">{s.reviewNote}</span> : null}
            </span>
            <span className={`chip${s.status === 'approved' ? ' chip-success' : s.status === 'rejected' ? ' chip-danger' : ''}`}>{t(`temples.status.${s.status}`)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
