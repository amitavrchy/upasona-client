'use client';

import { useState } from 'react';
import { addDays, calendarWeeks, monthRange, shiftMonth, type DayStatus, type HistoryDay } from '@/lib/upasona';
import { useFormat, useT } from '../locale-provider';
import { ErrorState, Loading, PageHeader, RequireAuth } from '../ui';
import { useHistory, useSummary, useToday } from './data';
import { StatsStrip } from './hub';

const DOT: Record<DayStatus, string> = {
  green: 'var(--success)',
  yellow: 'var(--warn)',
  red: 'var(--danger)',
  skipped: 'var(--line-strong)',
  pending: 'transparent',
  none: 'transparent',
};

export function UpasonaHistoryPage() {
  const t = useT();
  return (
    <div className="page">
      <PageHeader title={t('upasona.history')} back="/upasona" />
      <RequireAuth>
        <div className="stack-lg">
          <StatsStrip />
          <HistoryCalendar />
          <YearSummary />
        </div>
      </RequireAuth>
    </div>
  );
}

function HistoryCalendar() {
  const t = useT();
  const f = useFormat();
  const today = useToday().data?.date;
  const [offset, setOffset] = useState(0);
  const anchor = today ? shiftMonth(today, offset) : null;
  const range = anchor ? monthRange(anchor) : null;
  const q = useHistory(range?.from ?? '', range?.to ?? '');
  if (!range || !today || q.isPending) return <Loading lines={3} />;

  // Every day of the month; days after today or before the account have no status.
  const byDate = new Map((q.data?.days ?? []).map((d) => [d.date, d]));
  const days: HistoryDay[] = [];
  for (let d = range.from; d <= range.to; d = addDays(d, 1)) days.push(byDate.get(d) ?? { date: d, status: 'none', completed: [], skipped: [], minutes: 0 });
  const weeks = calendarWeeks(days);
  // 29 Nov 2026 is a Sunday: the calendar's first column.
  const weekdayNames = Array.from({ length: 7 }, (_, i) => f.date(`${addDays('2026-11-29', i)}T12:00:00Z`, { weekday: 'narrow', timeZone: 'UTC' }));
  const monthLabel = f.date(`${range.from}T12:00:00Z`, { month: 'long', year: 'numeric', timeZone: 'UTC' });

  return (
    <section className="card stack" aria-labelledby="cal-h">
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
        <button type="button" className="icon-btn" aria-label={t('common.previous')} onClick={() => setOffset((o) => o - 1)}>
          ‹
        </button>
        <h2 id="cal-h" aria-live="polite" style={{ fontSize: '1.05rem' }}>
          {monthLabel}
        </h2>
        <button type="button" className="icon-btn" aria-label={t('common.next')} onClick={() => setOffset((o) => o + 1)} disabled={offset >= 0}>
          ›
        </button>
      </div>
      {q.error ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : null}
      <table className="cal" aria-busy={q.isFetching}>
        <thead>
          <tr>
            {weekdayNames.map((w, i) => (
              <th key={i} scope="col" className="muted tiny">
                {w}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week, i) => (
            <tr key={i}>
              {week.map((d, j) =>
                d ? (
                  <td key={j} aria-current={d.date === today ? 'date' : undefined}>
                    <span className="cal-day" title={dayTitle(d, t, f)} data-status={d.status}>
                      <span>{f.number(Number(d.date.slice(8)))}</span>
                      <span className="cal-dot" aria-hidden="true" style={{ background: DOT[d.status] }} />
                      <span className="sr-only">{dayTitle(d, t, f)}</span>
                    </span>
                  </td>
                ) : (
                  <td key={j} />
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="row small" style={{ listStyle: 'none', padding: 0, margin: 0, gap: 14 }} aria-label={t('upasona.legend')}>
        {(['green', 'yellow', 'red', 'skipped'] as const).map((s) => (
          <li key={s} className="row" style={{ gap: 6 }}>
            <span className="cal-dot" style={{ background: DOT[s] }} aria-hidden="true" />
            {t(LEGEND[s])}
          </li>
        ))}
      </ul>
    </section>
  );
}

const LEGEND = { green: 'upasona.legendGreen', yellow: 'upasona.legendYellow', red: 'upasona.legendRed', skipped: 'state.skipped' } as const;

function dayTitle(d: HistoryDay, t: ReturnType<typeof useT>, f: ReturnType<typeof useFormat>) {
  const date = f.date(`${d.date}T12:00:00Z`, { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const status = d.status === 'none' || d.status === 'pending' ? '' : ` · ${t(d.status === 'skipped' ? 'state.skipped' : LEGEND[d.status])}`;
  const minutes = d.minutes ? ` · ${t('common.minutes', { n: f.number(d.minutes) })}` : '';
  return `${date}${status}${minutes}`;
}

function YearSummary() {
  const t = useT();
  const f = useFormat();
  const today = useToday().data?.date;
  const year = today ? Number(today.slice(0, 4)) : new Date().getFullYear();
  const q = useSummary(year);
  if (q.isPending) return <Loading lines={2} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  return (
    <section className="card stack" aria-labelledby="year-h">
      <h2 id="year-h" style={{ fontSize: '1.05rem' }}>
        {t('upasona.thisYear')} · {f.date(`${year}-06-15T12:00:00Z`, { year: 'numeric', timeZone: 'UTC' })}
      </h2>
      <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0, gap: 8 }}>
        {q.data.months.map((m) => (
          <li key={m.month} className="row" style={{ flexWrap: 'nowrap' }}>
            <span className="small" style={{ width: '5.5em', flex: 'none' }}>
              {f.date(`${year}-${String(m.month).padStart(2, '0')}-15T12:00:00Z`, { month: 'short', timeZone: 'UTC' })}
            </span>
            <div className="progress" style={{ flex: 1 }} role="img" aria-label={`${Math.round(m.completionRate * 100)}% · ${t('upasona.sessionsDone', { done: f.number(m.completedSessions), required: f.number(m.requiredSessions) })}`}>
              <span style={{ width: `${Math.round(m.completionRate * 100)}%` }} />
            </div>
            <span className="small muted" style={{ width: '3.5em', textAlign: 'right', flex: 'none' }}>
              {f.number(Math.round(m.completionRate * 100))}%
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
