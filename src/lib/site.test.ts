import { describe, expect, it } from 'vitest';
import { safeUrl, siteLinks, siteOf, type SangathanProfile } from './site';

const profile: SangathanProfile = { name: { bn: 'অগ্নিবীর' }, tagline: { bn: '' }, mission: { bn: '' }, missionUrl: '', links: { twitter: 'https://x.com/a', website: 'https://a.org', facebook: '' }, contact: {} };

describe('site settings', () => {
  it('shows the powered-by line only when it is on and has text', () => {
    const on = { enabled: true, text: { bn: 'Powered by আমরা' }, url: '' };
    expect(siteOf({ 'branding.poweredBy': on }).poweredBy).toEqual(on);
    expect(siteOf({ 'branding.poweredBy': { ...on, enabled: false } }).poweredBy).toBeNull();
    expect(siteOf({ 'branding.poweredBy': { ...on, text: { bn: ' ' } } }).poweredBy).toBeNull();
  });

  it('is empty while settings load or when the API is older', () => {
    for (const s of [undefined, {}]) expect(siteOf(s)).toEqual({ poweredBy: null, sangathan: null, showCommittee: false });
  });

  it('keeps links in order, drops empty ones and refuses anything but https', () => {
    expect(siteLinks(profile).map((l) => l.key)).toEqual(['website', 'twitter']);
    expect(siteLinks(null)).toEqual([]);
    expect(safeUrl('javascript:alert(1)')).toBeNull();
    expect(safeUrl('http://a.org')).toBeNull();
  });
});
