'use client';

import { useState } from 'react';
import { findRites, NITYAKARMA, NITYAKARMA_SOURCE, SANDHYA, type Rite } from '@/lib/nityakarma';
import { useLocale, useT } from '../locale-provider';
import { ReadAloud } from '../read-aloud';
import { Empty, PageHeader } from '../ui';

/** The texts are Bangla in every interface language, so their numbers are too. */
const bnNumber = new Intl.NumberFormat('bn-BD');

function RiteBody({ rite, id }: { rite: Rite; id: string }) {
  const t = useT();
  // Short lines said while touching a part of the body read best as a two-column list.
  const parts = rite.verses.some((v) => v.at);
  return (
    <div lang="bn" className="stack">
      {rite.note ? <p className="muted">{rite.note}</p> : null}
      {parts ? (
        <dl className="rite-parts">
          {rite.verses.map((v) => (
            <div key={v.text}>
              <dt className="mantra">{v.text}</dt>
              <dd>{v.at}</dd>
            </div>
          ))}
        </dl>
      ) : (
        rite.verses.map((v) => (
          <div key={v.text} className="stack" style={{ gap: 2 }}>
            <p className="mantra">{v.text}</p>
            {v.ref ? <p className="muted small">[{v.ref}]</p> : null}
          </div>
        ))
      )}
      {rite.after ? <p className="muted">{rite.after}</p> : null}
      {rite.meaning ? (
        <div className="stack rite-meaning" style={{ gap: 2 }}>
          <span className="row" style={{ gap: 4 }}>
            <span className="eyebrow">{t('daily.meaning')}</span>
            <ReadAloud id={`rite:${id}`} text={rite.meaning} lang="bn" />
          </span>
          <p>{rite.meaning}</p>
        </div>
      ) : null}
    </div>
  );
}

function Source() {
  const t = useT();
  return (
    <p className="muted small">
      {t('nityakarma.source')}:{' '}
      <a href={NITYAKARMA_SOURCE.url} target="_blank" rel="noreferrer" lang="bn">
        {NITYAKARMA_SOURCE.name}
      </a>
    </p>
  );
}

/** /sandhya: the twelve steps in order, open for reading along. */
export function SandhyaPage() {
  const t = useT();
  return (
    <div className="page">
      <PageHeader title={t('sandhya.title')} subtitle={t('sandhya.subtitle')} back="/practice" />
      <ol className="rites">
        {SANDHYA.map((r, i) => (
          <li key={r.title} className="card stack">
            <h2 lang="bn" className="rite-title">
              <span aria-hidden="true">{bnNumber.format(i + 1)}</span>
              {r.title}
            </h2>
            <RiteBody rite={r} id={`sandhya-${i}`} />
          </li>
        ))}
      </ol>
      <Source />
    </div>
  );
}

/** /nityakarma: mantras for the acts of a day; each opens to its verses and meaning. */
export function NityakarmaPage() {
  const t = useT();
  const locale = useLocale();
  const [q, setQ] = useState('');
  const found = findRites(NITYAKARMA, q);
  return (
    <div className="page">
      <PageHeader title={t('nityakarma.title')} subtitle={t('nityakarma.subtitle')} back="/practice" />
      <div className="stack">
        <input className="input" type="search" lang={locale} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('nityakarma.search')} aria-label={t('nityakarma.search')} />
        {found.length ? null : <Empty />}
        {found.map(({ rite, no }) => (
          <details key={no} className="card limb-card">
            <summary>
              <h2 lang="bn" className="rite-title">
                <span aria-hidden="true">{bnNumber.format(no)}</span>
                {rite.title}
              </h2>
            </summary>
            <div style={{ paddingTop: 12 }}>
              <RiteBody rite={rite} id={`nityakarma-${no}`} />
            </div>
          </details>
        ))}
        <Source />
      </div>
    </div>
  );
}
