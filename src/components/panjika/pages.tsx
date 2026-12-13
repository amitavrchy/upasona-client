'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { INTL_TAG, pick, type Locale } from '@/lib/i18n';
import {
  addDays,
  followedIds,
  hhmm,
  markers,
  monthBounds,
  monthGrid,
  monthOf,
  round,
  shiftMonth,
  todayIn,
  upcomingFrom,
  type Festival,
  type Marker,
  type PanjikaDay,
  type PanjikaPlace,
  type PanjikaSettings,
} from '@/lib/panjika';
import { deviceTimeZone, timeZones } from '@/lib/profile';
import { Icon } from '../icons';
import { useFormat, useLocale, useT } from '../locale-provider';
import { useSession } from '../session';
import { Dialog, Empty, ErrorState, Loading, PageHeader, RequireAuth, SignInPrompt, useHydrated } from '../ui';
import { useFestivalList, useFollow, usePanjikaRange, usePanjikaSettings, usePlace, useRegions, useResolvedRegion, useSavePanjikaSettings, useSubscriptions } from './data';

type View = 'day' | 'month' | 'festivals' | 'reminders';
const VIEWS: View[] = ['day', 'month', 'festivals', 'reminders'];
const VIEW_LABEL = { day: 'panjika.dayView', month: 'panjika.month', festivals: 'panjika.festivals', reminders: 'panjika.reminders' } as const;
const MARKER_CLASS: Record<Marker, string> = { ekadashi: 'mk-ekadashi', purnima: 'mk-purnima', amavasya: 'mk-amavasya', festival: 'mk-festival' };

function timeFmt(locale: Locale, tz: string | undefined) {
  let f: Intl.DateTimeFormat;
  try {
    f = new Intl.DateTimeFormat(INTL_TAG[locale], { hour: 'numeric', minute: '2-digit', timeZone: tz });
  } catch {
    f = new Intl.DateTimeFormat(INTL_TAG[locale], { hour: 'numeric', minute: '2-digit' });
  }
  return (iso: string | null | undefined) => (iso ? f.format(new Date(iso)) : '—');
}

export function PanjikaPage() {
  const t = useT();
  const locale = useLocale();
  const hydrated = useHydrated();
  const [place, setPlace] = usePlace();
  const region = useResolvedRegion(place);
  const tz = place.kind === 'location' ? place.tz : (region?.timezone ?? undefined);
  // Dates depend on the clock: only after hydration (prerender must stay deterministic).
  const today = hydrated ? todayIn(tz) : '';
  const [view, setView] = useState<View>('day');
  const [picked, setPicked] = useState<string | null>(null);
  const date = picked ?? today;
  const [placeOpen, setPlaceOpen] = useState(false);
  const placeName =
    place.kind === 'location' ? (place.label ?? t('panjika.customPlace', { lat: place.lat, lng: place.lng })) : region ? pick(region.name, locale) : t('panjika.placeAuto');

  return (
    <div className="page">
      <PageHeader
        title={t('panjika.title')}
        subtitle={t('panjika.subtitle')}
        back="/more"
        actions={
          <button type="button" className="btn btn-sm" onClick={() => setPlaceOpen(true)}>
            <Icon name="calendar" size={16} /> {t('panjika.computed', { region: hydrated ? placeName : '…' })}
          </button>
        }
      />
      <div className="stack-lg">
        <fieldset className="segmented" aria-label={t('panjika.view')} style={{ alignSelf: 'flex-start' }}>
          {VIEWS.map((v) => (
            <label key={v} className="segmented-item">
              <input type="radio" name="panjika-view" checked={view === v} onChange={() => setView(v)} />
              <span>{t(VIEW_LABEL[v])}</span>
            </label>
          ))}
        </fieldset>
        {!hydrated ? (
          <Loading lines={5} />
        ) : view === 'day' ? (
          <DayView place={place} date={date} today={today} tz={tz} onDate={setPicked} />
        ) : view === 'month' ? (
          <MonthView
            place={place}
            date={date}
            today={today}
            onPick={(d) => {
              setPicked(d);
              setView('day');
            }}
            onMonth={setPicked}
          />
        ) : view === 'festivals' ? (
          <FestivalsView place={place} />
        ) : (
          <RequireAuth message="panjika.followHint">
            <SettingsLoader />
          </RequireAuth>
        )}
      </div>
      <PlaceDialog
        open={placeOpen}
        place={place}
        onClose={() => setPlaceOpen(false)}
        onSave={(p) => {
          setPlace(p);
          setPicked(null);
          setPlaceOpen(false);
        }}
      />
    </div>
  );
}

// ---------- day ----------

function DayView({ place, date, today, tz, onDate }: { place: PanjikaPlace; date: string; today: string; tz?: string; onDate: (d: string | null) => void }) {
  const t = useT();
  const { year, month } = monthOf(date);
  const { from, to } = monthBounds(year, month);
  const q = usePanjikaRange(place, from, to);
  const day = q.data?.find((d) => d.date === date);
  return (
    <div className="stack-lg">
      <div className="row" role="group" aria-label={t('panjika.pickDate')}>
        <button type="button" className="icon-btn" onClick={() => onDate(addDays(date, -1))} aria-label={t('panjika.prevDay')}>
          <Icon name="back" />
        </button>
        <input className="input" type="date" value={date} onChange={(e) => e.target.value && onDate(e.target.value)} aria-label={t('panjika.pickDate')} style={{ maxWidth: 180 }} />
        <button type="button" className="icon-btn" onClick={() => onDate(addDays(date, 1))} aria-label={t('panjika.nextDay')}>
          <Icon name="chevron" />
        </button>
        {date !== today ? (
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => onDate(null)}>
            {t('common.today')}
          </button>
        ) : null}
      </div>
      {q.isPending ? <Loading lines={5} /> : q.error ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : !day ? <Empty>{t('panjika.empty')}</Empty> : <DayCard day={day} tz={tz} />}
      <Upcoming place={place} from={today} />
    </div>
  );
}

function DayCard({ day, tz }: { day: PanjikaDay; tz?: string }) {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const time = timeFmt(locale, tz);
  const rows: [string, string][] = [
    [t('panjika.sunrise'), time(day.sunrise)],
    [t('panjika.sunset'), time(day.sunset)],
    [t('panjika.moonrise'), time(day.moonrise)],
    [t('panjika.moonset'), time(day.moonset)],
  ];
  return (
    <section className="card stack" aria-labelledby="pj-day-h">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2 id="pj-day-h" style={{ fontSize: '1.15rem' }}>
          {f.date(`${day.date}T12:00:00Z`, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}
        </h2>
        {day.source !== 'computed' ? <span className="chip chip-success">{t('panjika.verified')}</span> : null}
      </div>
      {day.special.length ? (
        <div className="row">
          {day.special.map((s) => (
            <span key={s.key} className={`chip ${MARKER_CLASS[s.key]}`}>
              {pick(s.name, locale)}
            </span>
          ))}
        </div>
      ) : null}
      <dl className="pj-facts">
        <div>
          <dt>{t('panjika.tithi')}</dt>
          <dd>
            <strong>{pick(day.tithi.name, locale)}</strong> <span className="muted small">({pick(day.tithi.pakshaName, locale)})</span>
            {day.tithi.endsAt ? <span className="muted small"> · {t('panjika.until', { time: time(day.tithi.endsAt) })}</span> : null}
            {day.tithis.length > 1 ? (
              <span className="muted tiny" style={{ display: 'block' }}>
                {t('panjika.then', { name: pick(day.tithis[day.tithis.length - 1].name, locale) })}
              </span>
            ) : null}
          </dd>
        </div>
        <div>
          <dt>{t('panjika.nakshatra')}</dt>
          <dd>
            <strong>{pick(day.nakshatra.name, locale)}</strong>
            {day.nakshatra.endsAt ? <span className="muted small"> · {t('panjika.until', { time: time(day.nakshatra.endsAt) })}</span> : null}
          </dd>
        </div>
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
        <div>
          <dt>{t('panjika.rahuKaal')}</dt>
          <dd>{day.rahuKaal ? `${time(day.rahuKaal.start)} – ${time(day.rahuKaal.end)}` : '—'}</dd>
        </div>
      </dl>
      {day.note ? <p className="notice small">{pick(day.note, locale)}</p> : null}
      <h3 className="eyebrow">{t('panjika.festivals')}</h3>
      {day.festivals.length ? (
        <ul className="list">
          {day.festivals.map((fe) => (
            <li key={fe.id}>
              <FestivalRow festival={fe} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted small">{t('panjika.noFestivals')}</p>
      )}
    </section>
  );
}

function FestivalRow({ festival, nextDate }: { festival: Pick<Festival, 'id' | 'slug' | 'name' | 'description' | 'imageUrl'> & { note?: Festival['note']; date?: string; endDate?: string | null }; nextDate?: string | null }) {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const span = festival.date && festival.endDate && festival.endDate !== festival.date;
  const when = nextDate !== undefined ? (nextDate ? t('panjika.nextDate', { date: f.date(`${nextDate}T12:00:00Z`, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) }) : t('panjika.noDate')) : null;
  return (
    <div className="list-item" style={{ alignItems: 'flex-start' }}>
      {festival.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={festival.imageUrl} alt="" width={48} height={48} loading="lazy" style={{ borderRadius: 8, objectFit: 'cover', flexShrink: 0 }} />
      ) : (
        <span className="hub-icon" aria-hidden="true">
          <Icon name="calendar" />
        </span>
      )}
      <span className="stack" style={{ gap: 2, flex: 1, minWidth: 0 }}>
        <strong>{pick(festival.name, locale)}</strong>
        {when ? <span className="small">{when}</span> : null}
        {span ? (
          <span className="muted small">
            {f.date(`${festival.date}T12:00:00Z`, { day: 'numeric', month: 'short', timeZone: 'UTC' })} – {f.date(`${festival.endDate}T12:00:00Z`, { day: 'numeric', month: 'short', timeZone: 'UTC' })}
          </span>
        ) : null}
        {festival.note ? <span className="muted small">{pick(festival.note, locale)}</span> : null}
        {festival.description ? <span className="muted small">{pick(festival.description, locale)}</span> : null}
      </span>
      <FollowButton festival={festival} />
    </div>
  );
}

function FollowButton({ festival }: { festival: Pick<Festival, 'id' | 'slug' | 'name'> }) {
  const t = useT();
  const locale = useLocale();
  const { signedIn } = useSession();
  const subs = useSubscriptions();
  const follow = useFollow();
  if (!signedIn) return null;
  const on = followedIds(subs.data).has(festival.id);
  return (
    <button
      type="button"
      className={`btn btn-sm${on ? ' btn-primary' : ''}`}
      aria-pressed={on}
      aria-label={`${on ? t('panjika.following') : t('panjika.follow')}: ${pick(festival.name, locale)}`}
      disabled={subs.isPending || follow.isPending}
      onClick={() => follow.mutate({ festival, follow: !on })}
    >
      {on ? t('panjika.following') : t('panjika.follow')}
    </button>
  );
}

function Upcoming({ place, from }: { place: PanjikaPlace; from: string }) {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const q = usePanjikaRange(place, from, addDays(from, 29));
  const events = useMemo(() => upcomingFrom(q.data ?? [], from), [q.data, from]);
  return (
    <section className="card stack" aria-labelledby="pj-up-h">
      <h2 id="pj-up-h" style={{ fontSize: '1.05rem' }}>
        {t('panjika.upcoming')}
      </h2>
      {q.isPending ? (
        <Loading lines={3} />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : !events.length ? (
        <p className="muted small">{t('panjika.noUpcoming')}</p>
      ) : (
        <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0, gap: 8 }}>
          {events.map((e) => (
            <li key={`${e.date}-${e.type}-${e.key}`} className="row" style={{ flexWrap: 'nowrap' }}>
              <span className={`pj-dot ${MARKER_CLASS[e.type === 'festival' ? 'festival' : (e.key as Marker)]}`} aria-hidden="true" />
              <span className="muted small" style={{ minWidth: 92 }}>
                {f.date(`${e.date}T12:00:00Z`, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })}
              </span>
              <span>{pick(e.name, locale)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ---------- month ----------

function MonthView({ place, date, today, onPick, onMonth }: { place: PanjikaPlace; date: string; today: string; onPick: (d: string) => void; onMonth: (d: string) => void }) {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const { year, month } = monthOf(date);
  const { from, to } = monthBounds(year, month);
  const q = usePanjikaRange(place, from, to);
  const byDate = useMemo(() => new Map((q.data ?? []).map((d) => [d.date, d])), [q.data]);
  const weeks = monthGrid(year, month);
  const go = (by: number) => {
    const m = shiftMonth(year, month, by);
    onMonth(`${m.year}-${String(m.month).padStart(2, '0')}-01`);
  };
  // 29 Nov 2026 is a Sunday.
  const weekdays = Array.from({ length: 7 }, (_, i) => addDays('2026-11-29', i));
  const title = f.date(`${from}T12:00:00Z`, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return (
    <section className="card stack" aria-labelledby="pj-month-h">
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
        <button type="button" className="icon-btn" onClick={() => go(-1)} aria-label={t('panjika.prevMonth')}>
          <Icon name="back" />
        </button>
        <h2 id="pj-month-h" style={{ fontSize: '1.1rem' }} aria-live="polite">
          {title}
        </h2>
        <button type="button" className="icon-btn" onClick={() => go(1)} aria-label={t('panjika.nextMonth')}>
          <Icon name="chevron" />
        </button>
      </div>
      {q.error ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : null}
      <table className="pj-month" aria-busy={q.isPending}>
        <thead>
          <tr>
            {weekdays.map((d) => (
              <th key={d} scope="col" abbr={f.date(`${d}T12:00:00Z`, { weekday: 'long', timeZone: 'UTC' })}>
                {f.date(`${d}T12:00:00Z`, { weekday: 'narrow', timeZone: 'UTC' })}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((w, i) => (
            <tr key={i}>
              {w.map((d, j) => {
                if (!d) return <td key={j} />;
                const day = byDate.get(d);
                const mk = markers(day);
                const label = [
                  f.date(`${d}T12:00:00Z`, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }),
                  day ? pick(day.tithi.name, locale) : '',
                  ...(day?.special.map((s) => pick(s.name, locale)) ?? []),
                  ...(day?.festivals.map((x) => pick(x.name, locale)) ?? []),
                ]
                  .filter(Boolean)
                  .join(', ');
                return (
                  <td key={d}>
                    <button
                      type="button"
                      className={`pj-cell${d === today ? ' pj-today' : ''}${d === date ? ' pj-selected' : ''}`}
                      onClick={() => onPick(d)}
                      aria-label={label}
                      aria-current={d === today ? 'date' : undefined}
                    >
                      <span className="pj-num">{f.number(Number(d.slice(8)))}</span>
                      {day ? <span className="pj-tithi">{pick(day.tithi.name, locale)}</span> : null}
                      <span className="pj-dots" aria-hidden="true">
                        {mk.map((m) => (
                          <span key={m} className={`pj-dot ${MARKER_CLASS[m]}`} />
                        ))}
                      </span>
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="row small muted" aria-label={t('panjika.legend')} style={{ listStyle: 'none', padding: 0, margin: 0, gap: 14 }}>
        {(['ekadashi', 'purnima', 'amavasya', 'festival'] as const).map((m) => (
          <li key={m} className="row" style={{ gap: 6 }}>
            <span className={`pj-dot ${MARKER_CLASS[m]}`} aria-hidden="true" />
            {m === 'festival' ? t('panjika.festival') : t(`panjika.special.${m}`)}
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---------- festivals ----------

function FestivalsView({ place }: { place: PanjikaPlace }) {
  const t = useT();
  const { signedIn } = useSession();
  const q = useFestivalList(place);
  if (q.isPending) return <Loading lines={4} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  return (
    <div className="stack">
      {!signedIn ? <SignInPrompt message="panjika.followHint" /> : null}
      {!q.data.length ? (
        <Empty>{t('panjika.noFestivalList')}</Empty>
      ) : (
        <ul className="list">
          {q.data.map((fe) => (
            <li key={fe.id}>
              <FestivalRow festival={fe} nextDate={fe.nextDate} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------- reminder settings ----------

function SettingsLoader() {
  const q = usePanjikaSettings();
  if (q.isPending) return <Loading lines={4} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  return <SettingsForm initial={q.data} />;
}

function SettingsForm({ initial }: { initial: PanjikaSettings }) {
  const t = useT();
  const [s, setS] = useState({ ...initial, reminderTime: hhmm(initial.reminderTime) });
  const save = useSavePanjikaSettings();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate(s);
  };
  return (
    <form className="card stack" onSubmit={submit}>
      <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="eyebrow">{t('panjika.festivalReminders')}</legend>
        {(['all', 'subscribed', 'none'] as const).map((v) => (
          <label key={v} className="check">
            <input type="radio" name="pj-fest" checked={s.festivals === v} onChange={() => setS({ ...s, festivals: v })} />
            <span>{t(v === 'all' ? 'panjika.festivalsAll' : v === 'subscribed' ? 'panjika.festivalsSubscribed' : 'panjika.festivalsNone')}</span>
          </label>
        ))}
      </fieldset>
      <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="eyebrow">{t('panjika.specialReminders')}</legend>
        {(['ekadashi', 'purnima', 'amavasya'] as const).map((k) => (
          <label key={k} className="check">
            <input type="checkbox" checked={s[k]} onChange={(e) => setS({ ...s, [k]: e.target.checked })} />
            <span>{t(`panjika.special.${k}`)}</span>
          </label>
        ))}
      </fieldset>
      <div className="row">
        <label className="field" style={{ maxWidth: 160 }}>
          <span>{t('panjika.daysBefore')}</span>
          <input className="input" type="number" min={0} max={7} value={s.daysBefore} onChange={(e) => setS({ ...s, daysBefore: Math.min(7, Math.max(0, Math.round(Number(e.target.value) || 0))) })} aria-describedby="pj-db-h" />
          <span id="pj-db-h" className="hint">
            {t('panjika.daysBeforeHelp')}
          </span>
        </label>
        <label className="field" style={{ maxWidth: 160 }}>
          <span>{t('panjika.reminderTime')}</span>
          <input className="input" type="time" required value={s.reminderTime} onChange={(e) => setS({ ...s, reminderTime: e.target.value })} />
        </label>
      </div>
      {save.error ? <ErrorState error={save.error} /> : null}
      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={save.isPending}>
          {save.isPending ? t('common.loading') : t('common.save')}
        </button>
        {save.isSuccess ? (
          <span role="status" className="muted small">
            {t('common.saved')}
          </span>
        ) : null}
      </div>
    </form>
  );
}

// ---------- place picker ----------

function PlaceDialog({ open, place, onClose, onSave }: { open: boolean; place: PanjikaPlace; onClose: () => void; onSave: (p: PanjikaPlace) => void }) {
  const t = useT();
  return (
    <Dialog open={open} onClose={onClose} title={t('panjika.changePlace')}>
      {open ? <PlaceForm initial={place} onSave={onSave} /> : null}
    </Dialog>
  );
}

function PlaceForm({ initial, onSave }: { initial: PanjikaPlace; onSave: (p: PanjikaPlace) => void }) {
  const t = useT();
  const locale = useLocale();
  const regions = useRegions();
  const [kind, setKind] = useState(initial.kind);
  const [code, setCode] = useState(initial.kind === 'region' ? initial.code : '');
  const [lat, setLat] = useState(initial.kind === 'location' ? String(initial.lat) : '');
  const [lng, setLng] = useState(initial.kind === 'location' ? String(initial.lng) : '');
  const [tz, setTz] = useState(initial.kind === 'location' ? initial.tz : (deviceTimeZone() ?? 'Asia/Dhaka'));
  const [geo, setGeo] = useState<'idle' | 'busy' | 'error'>('idle');
  const zones = useMemo(() => timeZones(tz), [tz]);
  const locate = () => {
    if (!navigator.geolocation) return setGeo('error');
    setGeo('busy');
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLat(String(round(p.coords.latitude)));
        setLng(String(round(p.coords.longitude)));
        setTz(deviceTimeZone() ?? tz);
        setGeo('idle');
      },
      () => setGeo('error'),
      { maximumAge: 10 * 60_000, timeout: 15_000 },
    );
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (kind === 'region' && code) onSave({ kind: 'region', code });
    else if (kind === 'location') onSave({ kind: 'location', lat: round(Number(lat)), lng: round(Number(lng)), tz });
    else onSave({ kind: 'auto' });
  };
  const opt = (k: PanjikaPlace['kind'], label: string) => (
    <label className="check">
      <input type="radio" name="pj-place" checked={kind === k} onChange={() => setKind(k)} />
      <span>{label}</span>
    </label>
  );
  return (
    <form className="stack" onSubmit={submit}>
      {opt('auto', t('panjika.placeAuto'))}
      {opt('region', t('panjika.placeRegion'))}
      {kind === 'region' ? (
        regions.error ? (
          <ErrorState error={regions.error} onRetry={() => void regions.refetch()} />
        ) : (
          <select className="select" required value={code} onChange={(e) => setCode(e.target.value)} aria-label={t('panjika.placeRegion')} disabled={regions.isPending}>
            <option value="" />
            {regions.data
              ?.filter((r) => r.active)
              .map((r) => (
                <option key={r.id} value={r.code}>
                  {pick(r.name, locale)} ({r.country})
                </option>
              ))}
          </select>
        )
      ) : null}
      {opt('location', t('panjika.placeCustom'))}
      {kind === 'location' ? (
        <div className="stack">
          <button type="button" className="btn btn-sm" onClick={locate} disabled={geo === 'busy'} style={{ alignSelf: 'flex-start' }}>
            {geo === 'busy' ? t('panjika.locating') : t('panjika.useMyLocation')}
          </button>
          {geo === 'error' ? (
            <p className="notice notice-warn small" role="alert">
              {t('panjika.geoError')}
            </p>
          ) : null}
          <div className="row">
            <label className="field" style={{ maxWidth: 140 }}>
              <span>{t('panjika.latitude')}</span>
              <input className="input" type="number" step="0.01" min={-90} max={90} required value={lat} onChange={(e) => setLat(e.target.value)} />
            </label>
            <label className="field" style={{ maxWidth: 140 }}>
              <span>{t('panjika.longitude')}</span>
              <input className="input" type="number" step="0.01" min={-180} max={180} required value={lng} onChange={(e) => setLng(e.target.value)} />
            </label>
          </div>
          <label className="field">
            <span>{t('panjika.timezone')}</span>
            <select className="select" value={tz} onChange={(e) => setTz(e.target.value)}>
              {zones.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
          </label>
          <p className="hint">{t('panjika.placePrivacy')}</p>
        </div>
      ) : null}
      <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
        {t('common.save')}
      </button>
    </form>
  );
}
