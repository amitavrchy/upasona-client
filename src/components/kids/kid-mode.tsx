'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Suspense, useEffect, useSyncExternalStore } from 'react';
import { localToday } from '@/lib/daily';
import { addTime, KIDS_TIME_KEY, minutesLeft, parseTime } from '@/lib/kids';
import { useT } from '../locale-provider';
import { useKidMode, useKidsSettings } from './data';

const TICK = 15;
const TIME_EVENT = 'upasona-kids-time';
const subscribe = (cb: () => void) => {
  window.addEventListener(TIME_EVENT, cb);
  return () => window.removeEventListener(TIME_EVENT, cb);
};
const readRaw = () => {
  try {
    return localStorage.getItem(KIDS_TIME_KEY);
  } catch {
    return null;
  }
};

function useMinutesLeft() {
  const settings = useKidsSettings();
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  return minutesLeft(parseTime(raw), localToday(), settings.data?.dailyLimitMinutes ?? null);
}

/** Keeps a child in the kids corner in kid mode, and counts kids screen time against the daily limit. */
function Guard() {
  const pathname = usePathname();
  const router = useRouter();
  const [kidMode] = useKidMode();
  const inKids = pathname === '/kids' || pathname.startsWith('/kids/');
  useEffect(() => {
    document.documentElement.toggleAttribute('data-kids', kidMode);
    if (kidMode && !inKids) router.replace('/kids');
  }, [kidMode, inKids, router]);
  useEffect(() => {
    if (!inKids) return;
    const id = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      try {
        localStorage.setItem(KIDS_TIME_KEY, JSON.stringify(addTime(parseTime(localStorage.getItem(KIDS_TIME_KEY)), localToday(), TICK)));
      } catch {
        /* ignore */
      }
      window.dispatchEvent(new Event(TIME_EVENT));
    }, TICK * 1000);
    return () => window.clearInterval(id);
  }, [inKids]);
  return null;
}

export function KidModeGuard() {
  return (
    <Suspense fallback={null}>
      <Guard />
    </Suspense>
  );
}

/** Remaining time today; past the limit the stories are covered until a grown-up steps in. */
export function KidsTimeLeft() {
  const t = useT();
  const left = useMinutesLeft();
  if (left == null) return null;
  if (left > 0)
    return (
      <p className="muted small" role="status">
        ⏳ {t('kids.timeLeft', { n: left })}
      </p>
    );
  return (
    <div className="kids-timeup" role="alertdialog" aria-labelledby="kids-up-h">
      <div className="card stack" style={{ alignItems: 'center', textAlign: 'center', maxWidth: 360 }}>
        <span style={{ fontSize: '3rem' }} aria-hidden="true">
          🌙
        </span>
        <h2 id="kids-up-h">{t('kids.timeUp')}</h2>
        <p className="small">{t('kids.timeUpHelp')}</p>
        <Link href="/kids/parents" className="btn">
          {t('kids.parents')}
        </Link>
      </div>
    </div>
  );
}
