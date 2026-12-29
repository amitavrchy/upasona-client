'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { api } from '@/lib/api';
import { formatMoney } from '@/lib/community';
import { INTL_TAG, pick, type LocalizedText } from '@/lib/i18n';
import { HUBS } from '@/lib/nav';
import { safeUrl, siteLinks } from '@/lib/site';
import { AppealList, useMyMembership } from './community/membership';
import { FeedRow, useEventRows } from './home/sections';
import { Icon } from './icons';
import { StaffLinks } from './manage/staff';
import { useFormat, useLocale, useT } from './locale-provider';
import { useSession } from './session';
import { BlockHead, ContactLines, SocialLinks, useSite } from './site';
import { Empty, useHydrated } from './ui';

/** The caller's membership in short: number, type and what they owe; an invitation to join otherwise. */
export function MembershipCard() {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const hydrated = useHydrated();
  const { signedIn } = useSession();
  const q = useMyMembership();
  const m = hydrated && signedIn ? q.data?.membership : null;
  const s = q.data?.summary;
  if (!m || m.status === 'rejected' || (m.status === 'cancelled' && !m.memberNo))
    return (
      <div className="card stack member-card">
        <p>{t('sangathan.joinHint')}</p>
        <Link href={signedIn ? '/membership' : '/login?next=/membership'} className="btn btn-primary btn-sm self-start">
          {t('sangathan.join')}
        </Link>
      </div>
    );
  const owes = !!s?.owedMonths && ['active', 'suspended'].includes(m.status);
  return (
    <div className="card stack member-card">
      <strong>{m.fullName}</strong>
      <div className="row">
        {m.memberNo ? (
          <span className="chip">
            {t('member.no')} {m.memberNo}
          </span>
        ) : null}
        {m.tier ? <span className="chip">{pick(m.tier.name, locale)}</span> : null}
        {m.role ? <span className="chip chip-accent">{pick(m.role.name, locale)}</span> : null}
        {m.status !== 'active' ? <span className="chip chip-warn">{t(`member.status.${m.status}`)}</span> : null}
      </div>
      {m.status === 'pending' || !s ? null : (
        <p className="small">{owes ? `${t('member.owed')}: ${formatMoney(s.owedAmount, m.currency, INTL_TAG[locale])} (${t('member.owedMonths', { n: f.number(s.owedMonths) })})` : t('member.allPaid')}</p>
      )}
      <Link href={owes ? '/membership/pay' : '/membership'} className={`btn btn-sm self-start${owes ? ' btn-primary' : ''}`}>
        {t(owes ? 'member.pay' : 'sangathan.openMembership')}
      </Link>
    </div>
  );
}

type Bearer = { name: string; role: Partial<LocalizedText> };

/** Office bearers, once the admins publish the list. */
function Committee() {
  const t = useT();
  const locale = useLocale();
  const { showCommittee } = useSite();
  const q = useQuery({ queryKey: ['membership', 'committee'], queryFn: () => api<Bearer[]>('/membership/committee'), staleTime: 5 * 60_000, enabled: showCommittee });
  if (!showCommittee || !q.data?.length) return null;
  return (
    <section aria-labelledby="sg-com-h">
      <BlockHead id="sg-com-h" title={t('sangathan.committee')} />
      <ul className="committee">
        {q.data.map((b, i) => (
          <li key={i}>
            <strong>{b.name}</strong>
            <span className="muted small">{pick(b.role, locale)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** `/sangathan`: who the organisation is and everything about taking part in it. */
export function SangathanPage() {
  const t = useT();
  const locale = useLocale();
  const { sangathan: org } = useSite();
  const events = useEventRows(5);
  const items = HUBS.find((h) => h.key === 'sangathan')!.sections[0]!.items;
  const full = safeUrl(org?.missionUrl);
  return (
    <div className="page page-wide">
      <header className="org-head">
        <h1>{t('sangathan.title')}</h1>
        {org ? (
          <>
            <p className="org-name">{pick(org.name, locale)}</p>
            <p>{pick(org.tagline, locale)}</p>
          </>
        ) : (
          <p>{t('sangathan.subtitle')}</p>
        )}
      </header>
      <div className="two-col">
        <div className="col-main">
          <section aria-labelledby="sg-me-h">
            <BlockHead id="sg-me-h" title={t('sangathan.mine')} />
            <MembershipCard />
          </section>
          <section aria-labelledby="sg-manage-h">
            <BlockHead id="sg-manage-h" title={t('sangathan.manage')} />
            <div className="grid-cards grid-pairs">
              {items.map((x) => (
                <Link key={x.href} href={x.href} className="card card-link tile">
                  <span className="hub-icon" aria-hidden="true">
                    <Icon name={x.icon} />
                  </span>
                  <span className="tile-label">{t(x.label)}</span>
                  <Icon name="chevron" size={18} className="muted" />
                </Link>
              ))}
            </div>
          </section>
          <StaffLinks />
          <section aria-labelledby="sg-ev-h">
            <BlockHead id="sg-ev-h" title={t('sangathan.upcoming')} href="/events" more={t('common.more')} />
            {events.length ? (
              <ul className="feed">
                {events.map((r) => (
                  <FeedRow key={r.key} row={r} />
                ))}
              </ul>
            ) : (
              <Empty>{t('events.empty')}</Empty>
            )}
          </section>
          <AppealList />
          <Committee />
        </div>
        <aside className="col-side" aria-label={t('sangathan.contact')}>
          {org && pick(org.mission, locale) ? (
            <section aria-labelledby="sg-mission-h">
              <BlockHead id="sg-mission-h" title={t('home.principles')} />
              <p className="org-mission">{pick(org.mission, locale)}</p>
              {full ? (
                <a href={full} target="_blank" rel="noopener noreferrer" className="btn btn-sm">
                  {t('sangathan.fullPrinciples')}
                  <Icon name="external" size={16} />
                </a>
              ) : null}
            </section>
          ) : null}
          {org && (siteLinks(org).length || Object.values(org.contact ?? {}).some(Boolean)) ? (
            <section aria-labelledby="sg-contact-h">
              <BlockHead id="sg-contact-h" title={t('sangathan.contact')} />
              <ContactLines profile={org} />
              <SocialLinks profile={org} />
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
