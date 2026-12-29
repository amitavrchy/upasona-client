'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { HUBS } from '@/lib/nav';
import { Feed, Headlines, HeroMosaic, PanjikaWidget, PrinciplesBanner, Shortcuts, Vedavani } from './home/sections';
import { ConductCard } from './conduct/page';
import { MyInvites } from './community/onusthan';
import { Icon } from './icons';
import { useFormat, useT } from './locale-provider';
import { MembershipCard } from './sangathan-page';
import { useSession } from './session';
import { BlockHead } from './site';
import { useStats } from './upasona/data';
import { TodaySlots } from './upasona/today-slots';
import { useHydrated } from './ui';

const noop = () => () => undefined;

function useHour() {
  // Client-only clock; the server renders the neutral greeting.
  return useSyncExternalStore(noop, () => new Date().getHours(), () => 12);
}

/**
 * Home: headlines, the principles banner, one large and two small stories, the verse of the day,
 * then the day's practice and what's new beside a column of small widgets.
 */
export function TodayPage() {
  const t = useT();
  const hour = useHour();
  const { user } = useSession();
  const greeting = hour < 11 && hour >= 4 ? t('home.greetingMorning') : hour >= 17 || hour < 4 ? t('home.greetingEvening') : t('home.greetingDay');
  const practice = HUBS.find((h) => h.key === 'practice')!.sections[0]!.items;
  return (
    <div className="page page-wide home">
      <Headlines />
      <PrinciplesBanner />
      <HeroMosaic />
      <Vedavani />
      <div className="two-col">
        <div className="col-main">
          <section aria-labelledby="today-h">
            <header className="home-greet">
              <h1 id="today-h">
                {greeting}
                {user?.name ? `, ${user.name}` : ''}
              </h1>
              <StreakChip />
            </header>
            <TodaySlots compact />
          </section>
          <MyInvites limit={3} />
          <section aria-labelledby="practice-h">
            <BlockHead id="practice-h" title={t('nav.practice')} href="/practice" more={t('common.more')} />
            <div className="grid-cards grid-pairs">
              {practice.map((p) => (
                <Link key={p.href} href={p.href} className="card card-link tile">
                  <span className="hub-icon" aria-hidden="true">
                    <Icon name={p.icon} />
                  </span>
                  <span className="tile-label">{t(p.label)}</span>
                </Link>
              ))}
            </div>
          </section>
          <Feed />
        </div>
        <aside className="col-side" aria-label={t('home.shortcuts')}>
          <ConductCard />
          <PanjikaWidget />
          <section aria-labelledby="home-member-h">
            <BlockHead id="home-member-h" title={t('sangathan.title')} href="/sangathan" more={t('common.open')} />
            <MembershipCard />
          </section>
          <Shortcuts />
        </aside>
      </div>
    </div>
  );
}

function StreakChip() {
  const t = useT();
  const f = useFormat();
  const { signedIn } = useSession();
  const q = useStats(signedIn);
  const hydrated = useHydrated();
  if (!hydrated || !q.data?.currentStreak) return null;
  return (
    <Link href="/upasona/history" className="chip chip-accent" style={{ textDecoration: 'none' }}>
      {t('home.streak', { n: f.number(q.data.currentStreak) })}
    </Link>
  );
}
