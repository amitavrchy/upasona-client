'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { api } from '@/lib/api';
import { countDone, editable, groupByTime, monthGrid, monthOf, shade, shiftMonth, toggle, type ConductMonth, type ConductSummary } from '@/lib/conduct';
import { pick } from '@/lib/i18n';
import { addDays } from '@/lib/upasona';
import { useFormat, useLocale, useT } from '../locale-provider';
import { Empty, ErrorState, Loading, PageHeader } from '../ui';

const monthKey = (month: string) => ['conduct', 'month', month] as const;
export const CONDUCT_SUMMARY_KEY = ['conduct', 'summary'] as const;

function useMonth(month: string) {
  return useQuery({ queryKey: monthKey(month), queryFn: () => api<ConductMonth>('/me/conduct', { query: { month: month || undefined } }) });
}

/** Home card: today's progress and the streak, linking to the tracker. */
export function ConductCard() {
  const t = useT();
  const q = useQuery({ queryKey: CONDUCT_SUMMARY_KEY, queryFn: () => api<ConductSummary>('/me/conduct/summary'), staleTime: 60_000 });
  if (q.isPending || q.error || !q.data?.items.length) return null;
  const s = q.data;
  const done = countDone(s.todayDone, s.items);
  return (
    <Link href="/tracker" className="card card-link stack" style={{ gap: 6 }}>
      <span className="eyebrow">{t('tracker.title')}</span>
      <strong>{done >= s.items.length ? t('tracker.allDone') : t('tracker.todayProgress', { done, total: s.items.length })}</strong>
      <span className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        <span className="chip chip-accent">{t('tracker.monthPercent', { percent: s.month.percent })}</span>
        {s.streak.current ? <span className="chip chip-success">{t('tracker.streak', { n: s.streak.current })}</span> : null}
      </span>
    </Link>
  );
}

/** /tracker: tick the day's practices and see the month take shape. */
export function ConductPage() {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const qc = useQueryClient();
  const [tab, setTab] = useState<'day' | 'month'>('day');
  const [month, setMonth] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  const [local, setLocal] = useState<Record<string, string[]>>({});
  const q = useMonth(month);
  const save = useMutation({
    mutationFn: ({ date, done }: { date: string; done: string[] }) => api(`/me/conduct/${date}`, { method: 'PUT', body: { done } }),
    onError: (_e, v) => setLocal((l) => {
      const next = { ...l };
      delete next[v.date];
      return next;
    }),
    onSettled: (_d, _e, v) => {
      void qc.invalidateQueries({ queryKey: ['conduct'] });
      if (!month) void qc.invalidateQueries({ queryKey: monthKey(monthOf(v.date)) });
    },
  });

  const m = q.data;
  const today = m?.today ?? '';
  const date = picked ?? today;
  const shown = month || monthOf(today);
  const doneOf = (d: string) => local[d] ?? m?.days.find((x) => x.date === d)?.done ?? [];
  const go = (d: string) => {
    setPicked(d);
    if (monthOf(d) !== shown) setMonth(monthOf(d));
  };

  const tick = (key: string) => {
    const done = toggle(doneOf(date), key);
    setLocal((l) => ({ ...l, [date]: done }));
    save.mutate({ date, done });
  };

  return (
    <div className="page">
      <PageHeader title={t('tracker.title')} subtitle={t('tracker.subtitle')} back="/practice" />
      <fieldset className="segmented" aria-label={t('tracker.title')} style={{ marginBottom: 16 }}>
        {(['day', 'month'] as const).map((k) => (
          <label key={k} className="segmented-item">
            <input type="radio" name="tracker-tab" checked={tab === k} onChange={() => setTab(k)} />
            <span>{k === 'day' ? t('tracker.today') : t('tracker.month')}</span>
          </label>
        ))}
      </fieldset>
      {q.isPending ? (
        <Loading lines={5} />
      ) : q.error || !m ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : !m.items.length ? (
        <Empty>{t('tracker.empty')}</Empty>
      ) : tab === 'day' ? (
        <DayView m={m} date={date} done={doneOf(date)} onGo={go} onTick={tick} saving={save.isPending} />
      ) : (
        <div className="stack-lg">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <button type="button" className="btn btn-sm" onClick={() => setMonth(shiftMonth(shown, -1))} aria-label={t('tracker.prevMonth')}>
              ‹
            </button>
            <h2 style={{ fontSize: '1.1rem' }}>{f.date(`${shown}-15T12:00:00`, { month: 'long', year: 'numeric' })}</h2>
            <button type="button" className="btn btn-sm" disabled={shown >= monthOf(today)} onClick={() => setMonth(shiftMonth(shown, 1))} aria-label={t('tracker.nextMonth')}>
              ›
            </button>
          </div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <span className="chip chip-accent">{t('tracker.monthPercent', { percent: m.summary.percent })}</span>
            <span className="chip chip-success">{t('tracker.fullDays', { n: m.summary.fullDays })}</span>
          </div>
          <table className="ct-grid" aria-label={t('tracker.month')}>
            <thead>
              <tr>
                {monthGrid(shown)[1]!.map((d) => (
                  <th key={d} scope="col">
                    {f.date(`${d}T12:00:00`, { weekday: 'narrow' })}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {monthGrid(shown).map((w, i) => (
                <tr key={i}>
                  {w.map((d, j) =>
                    d ? (
                      <td key={d}>
                        <button
                          type="button"
                          className={`ct-day ct-${shade(countDone(doneOf(d), m.items), m.items.length)}`}
                          aria-current={d === today ? 'date' : undefined}
                          disabled={!editable(d, today)}
                          onClick={() => (go(d), setTab('day'))}
                          aria-label={`${f.date(`${d}T12:00:00`, { day: 'numeric', month: 'long' })}: ${t('tracker.todayProgress', { done: countDone(doneOf(d), m.items), total: m.items.length })}`}
                        >
                          {f.number(Number(d.slice(8)))}
                        </button>
                      </td>
                    ) : (
                      <td key={`b${j}`} />
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          <section className="stack" aria-labelledby="ct-by">
            <h2 id="ct-by" style={{ fontSize: '1.05rem' }}>
              {t('tracker.byPractice')}
            </h2>
            <ul className="list" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {m.items.map((i) => (
                <li key={i.key} className="list-item" style={{ justifyContent: 'space-between' }}>
                  <span>{pick(i.name, locale)}</span>
                  <span className="muted small">{t('tracker.daysOf', { n: m.summary.perItem[i.key] ?? 0, total: m.summary.daysCounted })}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}

function DayView({ m, date, done, onGo, onTick, saving }: { m: ConductMonth; date: string; done: string[]; onGo: (d: string) => void; onTick: (key: string) => void; saving: boolean }) {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const total = m.items.length;
  const count = countDone(done, m.items);
  const prev = addDays(date, -1);
  const next = addDays(date, 1);
  const canEdit = editable(date, m.today);
  return (
    <div className="stack-lg">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <button type="button" className="btn btn-sm" disabled={!editable(prev, m.today)} onClick={() => onGo(prev)} aria-label={t('daily.prev')}>
          ‹
        </button>
        <div style={{ textAlign: 'center' }}>
          <strong>{f.date(`${date}T12:00:00`, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</strong>
          {date === m.today ? <div className="small" style={{ color: 'var(--accent)' }}>{t('tracker.today')}</div> : null}
        </div>
        <button type="button" className="btn btn-sm" disabled={next > m.today} onClick={() => onGo(next)} aria-label={t('daily.next')}>
          ›
        </button>
      </div>
      <div className="card row" style={{ gap: 16 }} aria-live="polite">
        <span className="ct-ring" style={{ ['--p' as string]: `${total ? (count / total) * 100 : 0}%` }} aria-hidden="true">
          <span>{f.number(count)}/{f.number(total)}</span>
        </span>
        <strong style={{ flex: 1 }}>{count >= total ? t('tracker.allDone') : t('tracker.todayProgress', { done: count, total })}</strong>
        {saving ? <span className="muted small">{t('common.loading')}</span> : null}
      </div>
      {!canEdit ? <p className="muted small">{t('tracker.pastOnly')}</p> : null}
      {groupByTime(m.items).map((g) => (
        <section key={g.time} className="stack" style={{ gap: 8 }} aria-labelledby={`ct-${g.time}`}>
          <h2 id={`ct-${g.time}`} className="eyebrow">
            {t(`tracker.time.${g.time}`)}
          </h2>
          <ul className="list" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {g.items.map((i) => (
              <li key={i.key}>
                <label className="list-item" style={{ cursor: canEdit ? 'pointer' : 'default' }}>
                  <input type="checkbox" className="ct-check" checked={done.includes(i.key)} disabled={!canEdit} onChange={() => onTick(i.key)} />
                  <span className="stack" style={{ gap: 2 }}>
                    <span>{pick(i.name, locale)}</span>
                    {i.groupName || i.description ? <span className="muted small">{[i.groupName ? pick(i.groupName, locale) : '', i.description ? pick(i.description, locale) : ''].filter(Boolean).join(' · ')}</span> : null}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
