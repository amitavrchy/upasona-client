'use client';

import Link from 'next/link';
import { HUBS, type Hub } from '@/lib/nav';
import { Icon } from './icons';
import { useT } from './locale-provider';
import { BlockHead } from './site';
import { PageHeader } from './ui';

export function HubPage({ hub }: { hub: Hub['key'] }) {
  const t = useT();
  const h = HUBS.find((x) => x.key === hub)!;
  return (
    <div className="page page-wide">
      <PageHeader title={t(h.label)} subtitle={t(h.subtitle)} />
      <div className="stack-lg">
        {h.sections.map((s, i) => (
          <section key={i} aria-label={s.title ? t(s.title) : undefined} className="stack">
            {s.title ? <BlockHead id={`hub-${i}`} title={t(s.title)} /> : null}
            <div className="grid-cards">
              {s.items.map((f) => (
                <Link key={f.href} href={f.href} className="card card-link tile">
                  <span className="hub-icon" aria-hidden="true">
                    <Icon name={f.icon} />
                  </span>
                  <span className="tile-label">{t(f.label)}</span>
                  <Icon name="chevron" size={18} className="muted" />
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
