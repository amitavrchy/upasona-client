'use client';

import { useState } from 'react';
import { radarPoints, toPath, type Limb, type Score } from '@/lib/ashtanga';
import { pick } from '@/lib/i18n';
import { useFormat, useLocale, useT } from '../locale-provider';
import { ErrorState, Loading, useHydrated } from '../ui';
import { useLimbs, useRadar } from './data';

const SIZE = 320;
const C = SIZE / 2;
const R = 104;
const RINGS = [0.25, 0.5, 0.75, 1];
/** Room left and right for the limb names. */
const PAD = 48;
const W = SIZE + 2 * PAD;

/**
 * Balance across the eight limbs for this week/month (accent) against the previous period
 * (neutral, dashed). Each spoke is the share of that limb's target reached. The meter list
 * below carries the exact figures and is the accessible reading of the chart.
 */
export function BalanceRadar() {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const hydrated = useHydrated();
  const [period, setPeriod] = useState<'week' | 'month'>('week');
  const q = useRadar(period);
  const limbs = useLimbs();
  const [hover, setHover] = useState<number | null>(null);
  const nameOf = (l: Limb) => {
    const info = limbs.data?.limbs.find((x) => x.limb === l);
    return info ? pick(info.name, locale) : l;
  };

  const header = (
    <div className="row" style={{ justifyContent: 'space-between' }}>
      <h2 id="radar-h" style={{ fontSize: '1.05rem' }}>
        {t('ashtanga.radar')}
      </h2>
      <fieldset className="segmented" aria-label={t('ashtanga.period')}>
        {(['week', 'month'] as const).map((p) => (
          <label key={p} className="segmented-item">
            <input type="radio" name="radar-period" checked={period === p} onChange={() => setPeriod(p)} />
            <span>{t(`ashtanga.${p}`)}</span>
          </label>
        ))}
      </fieldset>
    </div>
  );

  if (!hydrated || q.isPending)
    return (
      <section className="card stack" aria-labelledby="radar-h">
        {header}
        <Loading lines={3} />
      </section>
    );
  if (q.error)
    return (
      <section className="card stack" aria-labelledby="radar-h">
        {header}
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      </section>
    );

  const scores = q.data.scores;
  const prev = q.data.previous?.scores ?? null;
  const cur = radarPoints(
    scores.map((s) => s.score),
    R,
    C,
    C,
  );
  const old = prev
    ? radarPoints(
        scores.map((s) => prev.find((p) => p.limb === s.limb)?.score ?? 0),
        R,
        C,
        C,
      )
    : null;
  const spokes = radarPoints(
    scores.map(() => 1),
    R,
    C,
    C,
  );
  const labels = radarPoints(
    scores.map(() => 1),
    R + 26,
    C,
    C,
  );
  const range = `${f.date(`${q.data.from}T12:00:00Z`, { day: 'numeric', month: 'short', timeZone: 'UTC' })} – ${f.date(`${q.data.to}T12:00:00Z`, { day: 'numeric', month: 'short', timeZone: 'UTC' })}`;
  const pct = (s: number) => `${f.number(Math.round(Math.min(1, Math.max(0, s)) * 100))}%`;
  const hovered = hover === null ? null : scores[hover]!;

  return (
    <section className="card stack" aria-labelledby="radar-h">
      {header}
      <p className="muted small">{range}</p>
      <ul className="row small" style={{ listStyle: 'none', padding: 0, margin: 0, gap: 16 }} aria-label={t('upasona.legend')}>
        <li className="row" style={{ gap: 6 }}>
          <span className="legend-swatch" style={{ background: 'var(--accent)' }} aria-hidden="true" />
          {t(period === 'week' ? 'ashtanga.thisWeek' : 'ashtanga.thisMonth')}
        </li>
        {prev ? (
          <li className="row" style={{ gap: 6 }}>
            <span className="legend-swatch legend-dashed" aria-hidden="true" />
            {t(period === 'week' ? 'ashtanga.lastWeek' : 'ashtanga.lastMonth')}
          </li>
        ) : null}
      </ul>
      <div style={{ position: 'relative', maxWidth: W, margin: '0 auto', width: '100%' }}>
        <svg viewBox={`${-PAD} 0 ${W} ${SIZE}`} width="100%" role="img" aria-labelledby="radar-h radar-desc" onMouseLeave={() => setHover(null)}>
          <desc id="radar-desc">{scores.map((s) => `${nameOf(s.limb)} ${pct(s.score)}`).join(', ')}</desc>
          {RINGS.map((k) => (
            <path key={k} d={toPath(radarPoints(scores.map(() => k), R, C, C))} fill="none" stroke="var(--line)" strokeWidth={1} />
          ))}
          {spokes.map(([x, y], i) => (
            <line key={i} x1={C} y1={C} x2={x} y2={y} stroke="var(--line)" strokeWidth={1} />
          ))}
          {old ? <path d={toPath(old)} fill="none" stroke="var(--muted)" strokeWidth={2} strokeDasharray="4 4" strokeLinejoin="round" /> : null}
          <path d={toPath(cur)} fill="color-mix(in srgb, var(--accent) 18%, transparent)" stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" />
          {cur.map(([x, y], i) => (
            <g key={i}>
              <circle cx={x} cy={y} r={4} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2} />
              {/* Larger invisible hit target for hover/tap. */}
              <circle cx={x} cy={y} r={14} fill="transparent" onMouseEnter={() => setHover(i)} onClick={() => setHover(i)}>
                <title>{`${nameOf(scores[i]!.limb)}: ${pct(scores[i]!.score)}`}</title>
              </circle>
            </g>
          ))}
          {labels.map(([x, y], i) => (
            <text key={i} x={x} y={y} textAnchor={Math.abs(x - C) < 4 ? 'middle' : x > C ? 'start' : 'end'} dominantBaseline="middle" fontSize={12} fill="var(--ink-2)">
              {nameOf(scores[i]!.limb)}
            </text>
          ))}
        </svg>
        {hovered ? (
          <div className="chart-tip" role="status" style={{ left: `${((cur[hover!]![0] + PAD) / W) * 100}%`, top: `${(cur[hover!]![1] / SIZE) * 100}%` }}>
            <strong>{nameOf(hovered.limb)}</strong> {pct(hovered.score)}
            <span className="muted"> · {valueText(hovered, t, f)}</span>
          </div>
        ) : null}
      </div>
      <MeterList scores={scores} prev={prev} nameOf={nameOf} />
    </section>
  );
}

function valueText(s: Score, t: ReturnType<typeof useT>, f: ReturnType<typeof useFormat>) {
  const key = s.unit === 'items' ? 'ashtanga.unit.items' : s.unit === 'days' ? 'ashtanga.unit.days' : 'ashtanga.unit.minutes';
  return t(key, { n: f.number(Math.round(s.value)), target: f.number(Math.round(s.target)) });
}

/** Exact figures per limb: name, bar against its own target, value. */
function MeterList({ scores, prev, nameOf }: { scores: Score[]; prev: Score[] | null; nameOf: (l: Limb) => string }) {
  const t = useT();
  const f = useFormat();
  return (
    <table className="meter-table">
      <caption className="sr-only">{t('ashtanga.radar')}</caption>
      <thead className="sr-only">
        <tr>
          <th scope="col">{t('ashtanga.limb')}</th>
          <th scope="col">{t('ashtanga.progress')}</th>
          <th scope="col">{t('ashtanga.amount')}</th>
        </tr>
      </thead>
      <tbody>
        {scores.map((s) => {
          const before = prev?.find((p) => p.limb === s.limb);
          return (
            <tr key={s.limb}>
              <th scope="row" className="small">
                {nameOf(s.limb)}
              </th>
              <td>
                <div className="progress" title={before ? `${t('ashtanga.previous')}: ${Math.round(before.score * 100)}%` : undefined}>
                  <span style={{ width: `${Math.min(1, s.score) * 100}%` }} />
                </div>
              </td>
              <td className="small muted" style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                {valueText(s, t, f)}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
