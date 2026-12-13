import { describe, expect, it } from 'vitest';
import { boxQuery, COUNTRY_RE, directionsUrl, distanceLabel, PHONE_RE, sortedArati } from './temples';

describe('temple helpers', () => {
  it('formats distances', () => {
    expect(distanceLabel(843)).toBe('840 m');
    expect(distanceLabel(4210)).toBe('4.2 km');
    expect(distanceLabel(25_400)).toBe('25 km');
    expect(distanceLabel(undefined)).toBe('');
  });
  it('builds map queries and links', () => {
    expect(boxQuery({ south: 22.51, west: 88.31, north: 22.58, east: 88.42 })).toEqual({ minLat: 22.5, maxLat: 22.6, minLng: 88.3, maxLng: 88.45 });
    expect(boxQuery({ south: -95, west: -200, north: 95, east: 200 })).toEqual({ minLat: -90, maxLat: 90, minLng: -180, maxLng: 180 });
    expect(directionsUrl(22.5203, 88.3426)).toBe('https://www.openstreetmap.org/directions?to=22.52030%2C88.34260');
  });
  it('sorts arati times and validates fields', () => {
    expect(sortedArati([{ time: '18:30', label: { bn: 'স' } }, { time: '05:30', label: { bn: 'ম' } }]).map((a) => a.time)).toEqual(['05:30', '18:30']);
    expect(COUNTRY_RE.test('BD')).toBe(true);
    expect(COUNTRY_RE.test('bd')).toBe(false);
    expect(PHONE_RE.test('+880 1711-000000')).toBe(true);
  });
});
