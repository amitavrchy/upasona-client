// The organisation behind the app, as admins edit it in the console (public settings).
import type { LocalizedText } from './i18n';

export type PoweredBy = { enabled: boolean; text: Partial<LocalizedText>; url: string };
export const LINK_KEYS = ['website', 'facebook', 'youtube', 'instagram', 'telegram', 'twitter'] as const;
export type LinkKey = (typeof LINK_KEYS)[number];
export type SangathanProfile = {
  name: Partial<LocalizedText>;
  tagline: Partial<LocalizedText>;
  mission: Partial<LocalizedText>;
  missionUrl: string;
  links: Partial<Record<LinkKey, string>>;
  contact: { phone?: string; email?: string; address?: string };
};
export type Site = { poweredBy: PoweredBy | null; sangathan: SangathanProfile | null; showCommittee: boolean };

export const LINK_NAMES: Record<Exclude<LinkKey, 'website'>, string> = { facebook: 'Facebook', youtube: 'YouTube', instagram: 'Instagram', telegram: 'Telegram', twitter: 'X (Twitter)' };

/** Only https links are ever rendered, whatever the server sends. */
export const safeUrl = (u: unknown): string | null => (typeof u === 'string' && /^https:\/\//i.test(u) ? u : null);

const hasText = (t: Partial<LocalizedText> | null | undefined) => !!t && Object.values(t).some((v) => typeof v === 'string' && v.trim());

/** Reads the public settings; an older API without these keys simply shows nothing. */
export function siteOf(settings: Record<string, unknown> | undefined): Site {
  const p = settings?.['branding.poweredBy'] as PoweredBy | undefined;
  const s = settings?.['sangathan.profile'] as SangathanProfile | undefined;
  return {
    poweredBy: p?.enabled && hasText(p.text) ? p : null,
    sangathan: s && hasText(s.name) ? s : null,
    showCommittee: settings?.['sangathan.showCommittee'] === true,
  };
}

/** The organisation's links in a fixed order, without the empty ones. */
export const siteLinks = (s: SangathanProfile | null) => LINK_KEYS.flatMap((key) => (safeUrl(s?.links?.[key]) ? [{ key, url: s!.links[key]! }] : []));
