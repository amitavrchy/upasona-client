'use client';

import Link from 'next/link';
import { useState } from 'react';
import { pick } from '@/lib/i18n';
import type { SlotState, Today, TodaySlot } from '@/lib/upasona';
import { useIsOffline } from '../connectivity';
import { useFormat, useLocale, useT } from '../locale-provider';
import { useSession } from '../session';
import { Dialog, ErrorState, Loading, useHydrated } from '../ui';
import { useLogSlot, useToday, useUndoLog } from './data';

const CHIP: Record<SlotState, string> = {
  completed: 'chip chip-success',
  skipped: 'chip',
  missed: 'chip chip-danger',
  open: 'chip chip-accent',
  upcoming: 'chip chip-info',
  disabled: 'chip',
  unscheduled: 'chip',
};

export function StateChip({ state }: { state: SlotState }) {
  const t = useT();
  return <span className={CHIP[state]}>{t(state === 'unscheduled' ? 'state.none' : `state.${state}`)}</span>;
}

/** Morning and evening cards for today, with begin / mark complete / skip / undo. */
export function TodaySlots({ compact = false }: { compact?: boolean }) {
  const t = useT();
  const q = useToday();
  const hydrated = useHydrated();
  if (!hydrated || q.isPending) return <Loading lines={2} label={t('upasona.title')} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  const today = q.data;
  const missed = today.slots.some((s) => s.state === 'missed');
  return (
    <div className="stack">
      <div className="grid-cards">
        {today.slots.map((s) => (
          <SlotCard key={s.slot} today={today} s={s} compact={compact} />
        ))}
      </div>
      {missed ? <BenefitCard today={today} /> : null}
    </div>
  );
}

function SlotCard({ today, s, compact }: { today: Today; s: TodaySlot; compact: boolean }) {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const { signedIn } = useSession();
  const offline = useIsOffline();
  const log = useLogSlot();
  const undo = useUndoLog();
  const [confirmSkip, setConfirmSkip] = useState(false);
  const tz = today.region.timezone;
  const startsAt = s.schedule?.startsAt;
  const time = startsAt ? f.date(startsAt, { hour: 'numeric', minute: '2-digit', timeZone: tz }) : null;
  const done = s.state === 'completed' || s.state === 'skipped';
  const canAct = s.state !== 'unscheduled';
  const headingId = `slot-${s.slot}`;

  const mark = (status: 'completed' | 'skipped') =>
    log.mutate({ date: today.date, slot: s.slot, status, sessionId: s.session?.id ?? null, logId: s.log?.id });

  return (
    <section className="card stack" aria-labelledby={headingId} style={{ gap: 10 }}>
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'nowrap', alignItems: 'flex-start' }}>
        <div>
          <h2 id={headingId} style={{ fontSize: '1.05rem' }}>
            {t(`slot.${s.slot}`)}
          </h2>
          {time ? <p className="muted small">{s.schedule ? t('upasona.window', { n: s.schedule.windowMinutes, time }) : time}</p> : null}
        </div>
        <StateChip state={s.state} />
      </div>
      {s.session && !compact ? <p style={{ fontWeight: 600 }}>{pick(s.session.title, locale)}</p> : null}
      {s.state === 'completed' && s.log?.durationSeconds ? <p className="muted small">{t('common.minutes', { n: f.number(Math.max(1, Math.round(s.log.durationSeconds / 60))) })}</p> : null}
      {log.error ? <ErrorState error={log.error} /> : null}
      {undo.error ? <ErrorState error={undo.error} /> : null}
      <div className="row">
        {canAct && s.session && s.state !== 'completed' ? (
          <Link href={`/upasona/${s.slot}`} className="btn btn-primary btn-sm">
            {t('upasona.begin')}
          </Link>
        ) : null}
        {canAct && !done && signedIn ? (
          <>
            <button type="button" className="btn btn-sm" disabled={log.isPending} onClick={() => mark('completed')}>
              {t('upasona.complete')}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" disabled={log.isPending} onClick={() => setConfirmSkip(true)}>
              {t('upasona.skipToday')}
            </button>
          </>
        ) : null}
        {done && signedIn && s.log?.id ? (
          <button type="button" className="btn btn-ghost btn-sm" disabled={undo.isPending || offline} onClick={() => undo.mutate(s.log!.id)}>
            {t('upasona.undo')}
          </button>
        ) : null}
        {!signedIn && canAct ? (
          <Link href="/login?next=/upasona" className="btn btn-ghost btn-sm">
            {t('upasona.signInToLog')}
          </Link>
        ) : null}
      </div>
      <Dialog open={confirmSkip} onClose={() => setConfirmSkip(false)} title={t('upasona.skipToday')}>
        <div className="stack">
          <p>{t('upasona.skipConfirm')}</p>
          <div className="row">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setConfirmSkip(false);
                mark('skipped');
              }}
            >
              {t('upasona.skipToday')}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setConfirmSkip(false)}>
              {t('common.cancel')}
            </button>
          </div>
        </div>
      </Dialog>
    </section>
  );
}

/** Shown after a missed session: a short encouragement card from the editors. */
function BenefitCard({ today }: { today: Today }) {
  const t = useT();
  const locale = useLocale();
  const card = today.benefitCard;
  if (!card) return null;
  return (
    <aside className="card-flat stack" aria-label={t('upasona.nudge')} style={{ gap: 6 }}>
      <p className="eyebrow">{t('upasona.nudge')}</p>
      <p style={{ fontWeight: 600 }}>{pick(card.title, locale)}</p>
      {card.quote ? <blockquote style={{ margin: 0, fontStyle: 'italic' }}>{pick(card.quote, locale)}</blockquote> : null}
      {card.body ? <p className="small">{pick(card.body, locale)}</p> : null}
      {card.reference ? <p className="muted tiny">{card.reference}</p> : null}
    </aside>
  );
}
