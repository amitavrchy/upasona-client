// Temples (F14): types and pure helpers (unit-tested).
import type { LocalizedText } from './i18n';

type L = Partial<LocalizedText> & { bn: string };
export type Arati = { time: string; label: Partial<LocalizedText>; days?: number[] };
export type Temple = {
  id: string;
  slug: string;
  name: L;
  description: L | null;
  tradition: string;
  address: string;
  city: string | null;
  country: string;
  latitude: number;
  longitude: number;
  aratiTimes: Arati[];
  openingHours: L | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  coverUrl: string | null;
  photoUrls: string[];
  verified: boolean;
  license?: string;
  attribution?: string | null;
  distanceM?: number;
};
export type MapTemple = Pick<Temple, 'id' | 'slug' | 'name' | 'latitude' | 'longitude' | 'tradition' | 'verified'>;
export type Submission = { id: string; templeId: string | null; status: 'pending' | 'approved' | 'rejected'; data: { name?: Partial<LocalizedText> }; reviewNote: string | null; createdAt: string };

/** "850 m" / "4.2 km". */
export function distanceLabel(m: number | undefined, km = 'km', meter = 'm') {
  if (m == null) return '';
  return m < 1000 ? `${Math.round(m / 10) * 10} ${meter}` : `${(m / 1000).toFixed(m < 10_000 ? 1 : 0)} ${km}`;
}

/** Turn-by-turn directions in the user's map app (OpenStreetMap, no key needed). */
export const directionsUrl = (lat: number, lng: number) => `https://www.openstreetmap.org/directions?to=${lat.toFixed(5)}%2C${lng.toFixed(5)}`;

/** Bounding box query for /temples/map, rounded so small pans reuse the cache. */
export function boxQuery(b: { south: number; west: number; north: number; east: number }) {
  const r = (n: number, f: (x: number) => number) => f(n * 20) / 20;
  return {
    minLat: Math.max(-90, r(b.south, Math.floor)),
    maxLat: Math.min(90, r(b.north, Math.ceil)),
    minLng: Math.max(-180, r(b.west, Math.floor)),
    maxLng: Math.min(180, r(b.east, Math.ceil)),
  };
}

/** Arati times sorted by clock time; `days` (0 = Sunday) limits some to certain weekdays. */
export const sortedArati = (list: Arati[]) => [...list].sort((a, b) => a.time.localeCompare(b.time));

export const COUNTRY_RE = /^[A-Z]{2}$/;
export const PHONE_RE = /^\+?[0-9 ()-]{6,20}$/;

/** Default raster style: OpenStreetMap tiles (override with NEXT_PUBLIC_MAP_STYLE_URL). */
export const OSM_STYLE = {
  version: 8 as const,
  sources: {
    osm: { type: 'raster' as const, tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 19, attribution: '© OpenStreetMap contributors' },
  },
  layers: [{ id: 'osm', type: 'raster' as const, source: 'osm' }],
};
