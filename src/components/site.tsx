'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { api } from '@/lib/api';
import { pick } from '@/lib/i18n';
import { PRIMARY_NAV } from '@/lib/nav';
import { LINK_NAMES, safeUrl, siteLinks, siteOf, type SangathanProfile } from '@/lib/site';
import { Icon } from './icons';
import { useLocale, useT } from './locale-provider';
import { useHydrated } from './ui';

/** What admins set about the organisation and the powered-by line (empty until loaded). */
export function useSite() {
  const hydrated = useHydrated();
  const q = useQuery({ queryKey: ['public', 'settings'], queryFn: () => api<Record<string, unknown>>('/settings'), staleTime: 5 * 60_000 });
  return siteOf(hydrated ? q.data : undefined);
}

/** The "Powered by" line; its text, link and visibility come from the admin console. */
export function PoweredBy({ className = '' }: { className?: string }) {
  const { poweredBy } = useSite();
  const locale = useLocale();
  if (!poweredBy) return null;
  const text = pick(poweredBy.text, locale);
  const url = safeUrl(poweredBy.url);
  return (
    <p className={`powered-by ${className}`}>
      {url ? (
        <a href={url} target="_blank" rel="noopener noreferrer">
          {text}
        </a>
      ) : (
        text
      )}
    </p>
  );
}

export function SocialLinks({ profile }: { profile: SangathanProfile }) {
  const t = useT();
  const links = siteLinks(profile);
  if (!links.length) return null;
  return (
    <ul className="social-links" aria-label={t('sangathan.follow')}>
      {links.map((l) => (
        <li key={l.key}>
          <a href={l.url} target="_blank" rel="noopener noreferrer">
            {l.key === 'website' ? t('sangathan.website') : LINK_NAMES[l.key]}
          </a>
        </li>
      ))}
    </ul>
  );
}

export function ContactLines({ profile }: { profile: SangathanProfile }) {
  const { phone, email, address } = profile.contact ?? {};
  if (!phone && !email && !address) return null;
  return (
    <address className="contact-lines">
      {address ? <span>{address}</span> : null}
      {phone ? <a href={`tel:${phone.replace(/[^+\d]/g, '')}`}>{phone}</a> : null}
      {email ? <a href={`mailto:${email}`}>{email}</a> : null}
    </address>
  );
}

/** Foot of every page: who runs this, the sections, how to reach them, and the powered-by line. */
export function SiteFooter() {
  const t = useT();
  const locale = useLocale();
  const { sangathan } = useSite();
  return (
    <footer className="site-foot">
      <div className="wrap foot-cols">
        {sangathan ? (
          <section className="foot-about">
            <h2>{pick(sangathan.name, locale)}</h2>
            <p>{pick(sangathan.mission, locale) || pick(sangathan.tagline, locale)}</p>
            <ContactLines profile={sangathan} />
          </section>
        ) : null}
        <nav className="foot-nav" aria-label={t('footer.sections')}>
          <h2>{t('footer.sections')}</h2>
          <ul>
            {PRIMARY_NAV.map((n) => (
              <li key={n.key}>
                <Link href={n.href}>{t(n.label)}</Link>
              </li>
            ))}
          </ul>
        </nav>
        {sangathan && siteLinks(sangathan).length ? (
          <section>
            <h2>{t('sangathan.follow')}</h2>
            <SocialLinks profile={sangathan} />
          </section>
        ) : null}
      </div>
      <PoweredBy className="foot-line" />
    </footer>
  );
}

/** Section title with the short rule and dot under it. */
export function BlockHead({ id, title, href, more }: { id: string; title: string; href?: string; more?: string }) {
  return (
    <div className="block-head">
      <h2 id={id}>{title}</h2>
      {href ? (
        <Link href={href} aria-describedby={id}>
          {more}
          <Icon name="chevron" size={14} />
        </Link>
      ) : null}
    </div>
  );
}
