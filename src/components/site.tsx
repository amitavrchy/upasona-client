'use client';

import { useQuery } from '@tanstack/react-query';
import Image from 'next/image';
import Link from 'next/link';
import orgLogo from '../../public/agniveer-logo.jpg';
import { api } from '@/lib/api';
import { BRAND } from '@/lib/brand';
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

/** Bangladesh Agniveer's logo, name and tagline: the organisation behind Daily Vedic Life. */
export function OrgMark({ className = '' }: { className?: string }) {
  const t = useT();
  const locale = useLocale();
  return (
    <a href={BRAND.orgUrl} target="_blank" rel="noopener noreferrer" className={`org-mark ${className}`}>
      <Image src={orgLogo} alt={t('org.logoAlt')} width={48} height={48} unoptimized />
      <span>
        <strong>{t('org.name')}</strong>
        <small lang={locale === 'hi' ? 'bn' : undefined}>{t('org.tagline')}</small>
      </span>
    </a>
  );
}

/** Privacy Policy and Terms of Service links (footer and the sign-in screen). */
export function LegalLinks({ className = '' }: { className?: string }) {
  const t = useT();
  return (
    <nav className={`legal-links ${className}`} aria-label={t('legal.links')}>
      <Link href="/privacy">{t('legal.privacy')}</Link>
      <span aria-hidden="true">·</span>
      <Link href="/terms">{t('legal.terms')}</Link>
    </nav>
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
        <section className="foot-about stack" style={{ gap: 8 }}>
          <h2>
            {t('app.name')} <small className="muted">{t('app.by')}</small>
          </h2>
          <OrgMark />
          {sangathan ? (
            <>
              <p>{pick(sangathan.mission, locale) || pick(sangathan.tagline, locale)}</p>
              <ContactLines profile={sangathan} />
            </>
          ) : null}
        </section>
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
      <div className="foot-line stack" style={{ gap: 8 }}>
        <LegalLinks />
        <PoweredBy />
      </div>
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
