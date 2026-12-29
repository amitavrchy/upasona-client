'use client';

import { LEGAL_CONTACT, LEGAL_UPDATED, legalDoc, type LegalKind } from '@/lib/legal';
import { useFormat, useLocale, useT } from './locale-provider';
import { PageHeader } from './ui';

/** Splits out the contact email so it renders as a mailto link. */
function WithEmail({ text }: { text: string }) {
  const parts = text.split(LEGAL_CONTACT);
  return (
    <>
      {parts.map((p, i) => (
        <span key={i}>
          {p}
          {i < parts.length - 1 ? <a href={`mailto:${LEGAL_CONTACT}`}>{LEGAL_CONTACT}</a> : null}
        </span>
      ))}
    </>
  );
}

/** `/privacy` and `/terms`: open to everyone, signed in or not. */
export function LegalPage({ kind }: { kind: LegalKind }) {
  const t = useT();
  const f = useFormat();
  const doc = legalDoc(kind, useLocale());
  return (
    <article className="page legal stack-lg">
      <div className="notice notice-warn" role="note">
        <strong>{t('legal.draftTitle')}</strong> {t('legal.draft')}
      </div>
      <PageHeader title={doc.title} subtitle={t('legal.updated', { date: f.date(LEGAL_UPDATED) })} />
      <p>{doc.intro}</p>
      {doc.sections.map((s, i) => (
        <section key={i} className="stack" style={{ gap: 6 }} aria-labelledby={`legal-${i}`}>
          <h2 id={`legal-${i}`}>{s.heading}</h2>
          {s.body?.map((p, j) => (
            <p key={j}>
              <WithEmail text={p} />
            </p>
          ))}
          {s.list ? (
            <ul>
              {s.list.map((p, j) => (
                <li key={j}>{p}</li>
              ))}
            </ul>
          ) : null}
        </section>
      ))}
    </article>
  );
}
