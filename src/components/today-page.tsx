'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { HUBS } from '@/lib/nav';
import { Icon } from './icons';
import { useFormat, useT } from './locale-provider';
import { useSession } from './session';
import { DailyMantraCard } from './daily/mantra-card';
import { useStats } from './upasona/data';
import { TodaySlots } from './upasona/today-slots';
import { useHydrated } from './ui';

const noop = () => () => undefined;

function useHour() {
  // Client-only clock; the server renders the neutral greeting.
  return useSyncExternalStore(noop, () => new Date().getHours(), () => 12);
}

export function TodayPage() {
  const t = useT();
  const f = useFormat();
  const hour = useHour();
  const { user, signedIn } = useSession();
  const greeting = hour < 11 && hour >= 4 ? t('home.greetingMorning') : hour >= 17 || hour < 4 ? t('home.greetingEvening') : t('home.greetingDay');
  const today = useSyncExternalStore(noop, () => new Date().toDateString(), () => '');
  const practice = HUBS.find((h) => h.key === 'practice')!.sections[0]!.items;
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">{today ? f.date(today, { weekday: 'long', day: 'numeric', month: 'long' }) : t('common.today')}</p>
          <h1>
            {greeting}
            {user?.name ? `, ${user.name}` : ''}
          </h1>
        </div>
      </header>
      {!signedIn ? (
        <div className="notice" style={{ marginBottom: 16 }}>
          <span>
            {t('profile.guest')}{' '}
            <Link href="/login?next=/">{t('common.signIn')}</Link>
          </span>
        </div>
      ) : null}
      <div className="stack-lg">
        <section aria-labelledby="today-upasona-h" className="stack">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h2 id="today-upasona-h" className="eyebrow">
              {t('upasona.title')}
            </h2>
            <StreakChip />
          </div>
          <TodaySlots compact />
        </section>
        <DailyMantraCard />
        <section className="grid-cards" aria-label={t('nav.practice')}>
          {practice.map((p) => (
            <Link key={p.href} href={p.href} className="card card-link tile">
              <span className="hub-icon" aria-hidden="true">
                <Icon name={p.icon} />
              </span>
              <span className="tile-label">{t(p.label)}</span>
              <Icon name="chevron" size={18} className="muted" />
            </Link>
          ))}
        </section>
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
