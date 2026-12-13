// Panjika (F8): types and pure helpers (unit-tested).
import type { LocalizedText } from './i18n';

type L = Partial<LocalizedText> & { bn: string };
export type Span = { number: number; name: L; endsAt: string | null };
export type Festival = {
  id: string;
  slug: string;
  name: L;
  description: L | null;
  kind: string;
  tradition: string;
  imageUrl: string | null;
  date: string;
  endDate: string | null;
  note: L | null;
};
export type SpecialKey = 'ekadashi' | 'purnima' | 'amavasya';
export type PanjikaDay = {
  date: string;
  regionId: string | null;
  source: string;
  sunrise: string | null;
  sunset: string | null;
  moonrise: string | null;
  moonset: string | null;
  tithi: { number: number; name: L; paksha: 'shukla' | 'krishna'; pakshaName: L; endsAt: string | null };
  tithis: Span[];
  nakshatra: { number: number; name: L; endsAt: string | null };
  nakshatras: Span[];
  rahuKaal: { start: string; end: string } | null;
  special: { key: SpecialKey; name: L }[];
  note: L | null;
  festivals: Festival[];
};
export type UpcomingEvent = { date: string; type: 'festival' | 'special'; key: string; name: L; festival?: Festival };
export type FestivalListItem = { id: string; slug: string; name: L; description: L | null; kind: string; tradition: string; imageUrl: string | null; nextDate: string | null };
export type PanjikaSettings = { festivals: 'all' | 'subscribed' | 'none'; ekadashi: boolean; purnima: boolean; amavasya: boolean; daysBefore: number; reminderTime: string };
export type Subscription = { id: string; slug: string; name: L; subscribedAt: string };

/** Where the panjika is calculated for: the account/default region, a chosen region, or a custom place. */
export type PanjikaPlace = { kind: 'auto' } | { kind: 'region'; code: string } | { kind: 'location'; lat: number; lng: number; tz: string; label?: string };
export const PLACE_KEY = 'upasona-panjika-place';

export function parsePlace(raw: string | null | undefined): PanjikaPlace {
  try {
    const p = raw ? (JSON.parse(raw) as PanjikaPlace) : null;
    if (p?.kind === 'region' && typeof p.code === 'string' && p.code) return { kind: 'region', code: p.code };
    if (p?.kind === 'location' && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180 && typeof p.tz === 'string' && p.tz)
      return { kind: 'location', lat: round(p.lat), lng: round(p.lng), tz: p.tz, ...(p.label ? { label: String(p.label).slice(0, 80) } : {}) };
  } catch {
    /* fall through */
  }
  return { kind: 'auto' };
}

/** Coordinates kept to ~1 km: enough for sunrise times, less precise for privacy. */
export const round = (n: number) => Math.round(n * 100) / 100;

const pad = (n: number) => String(n).padStart(2, '0');
export const isoDate = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

export function addDays(date: string, n: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function monthOf(date: string) {
  return { year: Number(date.slice(0, 4)), month: Number(date.slice(5, 7)) };
}

export function shiftMonth(year: number, month: number, by: number) {
  const i = year * 12 + (month - 1) + by;
  return { year: Math.floor(i / 12), month: (i % 12) + 1 };
}

export function monthBounds(year: number, month: number) {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { from: isoDate(year, month, 1), to: isoDate(year, month, last) };
}

/** Calendar weeks (Sunday first) for a month; null pads the first and last week. */
export function monthGrid(year: number, month: number): (string | null)[][] {
  const { to } = monthBounds(year, month);
  const days = Number(to.slice(8));
  const lead = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const cells: (string | null)[] = [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, i) => isoDate(year, month, i + 1))];
  while (cells.length % 7) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

export type Marker = SpecialKey | 'festival';
/** Calendar markers for a day, in display order. */
export function markers(day: Pick<PanjikaDay, 'special' | 'festivals'> | undefined): Marker[] {
  if (!day) return [];
  const out: Marker[] = day.special.map((s) => s.key);
  if (day.festivals.length) out.push('festival');
  return out;
}

/** Query for the panjika routes; custom places go to /panjika/location. */
export function placeQuery(place: PanjikaPlace): { path: '/panjika/range' | '/panjika/location'; query: Record<string, string | number> } {
  if (place.kind === 'location') return { path: '/panjika/location', query: { lat: place.lat, lng: place.lng, tz: place.tz } };
  return { path: '/panjika/range', query: place.kind === 'region' ? { region: place.code } : {} };
}

export const placeKey = (place: PanjikaPlace) => (place.kind === 'auto' ? 'auto' : place.kind === 'region' ? `r:${place.code}` : `l:${place.lat},${place.lng},${place.tz}`);

/** Today's date in a time zone. */
export function todayIn(tz: string | undefined, now = new Date()) {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  } catch {
    return isoDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
  }
}

/** HH:MM for the settings time input (server returns HH:MM:SS). */
export const hhmm = (t: string | null | undefined) => (t ?? '07:00').slice(0, 5);

/** Festivals the user follows, by id. */
export const followedIds = (subs: readonly Subscription[] | undefined) => new Set((subs ?? []).map((s) => s.id));

/** Festivals and special days as a flat list (multi-day festivals once, on their first day in range). */
export function upcomingFrom(days: readonly PanjikaDay[], from: string): UpcomingEvent[] {
  const out: UpcomingEvent[] = [];
  for (const d of days) {
    if (d.date < from) continue;
    for (const s of d.special) out.push({ date: d.date, type: 'special', key: s.key, name: s.name });
    for (const f of d.festivals) if (f.date === d.date || d.date === from) out.push({ date: d.date, type: 'festival', key: f.slug, name: f.name, festival: f });
  }
  return out;
}
