'use client';

import Image from 'next/image';
import Link from 'next/link';
import logo from '../../public/logo.svg';
import { useT } from './locale-provider';
import { OrgMark, SocialLinks, useSite } from './site';
import { PageHeader } from './ui';

/** /about: what Daily Vedic Life is and the organisation behind it. */
export function AboutPage() {
  const t = useT();
  const { sangathan } = useSite();
  return (
    <div className="page">
      <PageHeader title={t('about.title')} back="/sangathan" />
      <div className="stack-lg">
        <section className="card stack" style={{ alignItems: 'center', textAlign: 'center' }}>
          <Image src={logo} alt="" width={96} height={96} unoptimized style={{ borderRadius: 24 }} />
          <h2 style={{ fontSize: '1.4rem' }}>{t('app.name')}</h2>
          <p className="muted">{t('app.by')}</p>
          <p style={{ maxWidth: '60ch' }}>{t('about.body')}</p>
        </section>
        <section className="card stack" aria-labelledby="about-org-h">
          <h2 id="about-org-h" className="eyebrow">
            {t('about.org')}
          </h2>
          <OrgMark />
          {sangathan ? <SocialLinks profile={sangathan} /> : null}
          <Link href="/sangathan" className="btn btn-sm" style={{ alignSelf: 'flex-start' }}>
            {t('nav.sangathan')}
          </Link>
        </section>
      </div>
    </div>
  );
}
