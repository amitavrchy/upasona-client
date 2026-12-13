'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { api } from '@/lib/api';
import { pick, type LocalizedText } from '@/lib/i18n';
import { useLocale, useT } from '../locale-provider';
import { ErrorState, Loading, useHydrated } from '../ui';

export type DailyMantra = {
  id: string;
  sanskrit: string;
  transliteration: Partial<LocalizedText> | null;
  meaning: Partial<LocalizedText> | null;
  audioUrl: string | null;
  license?: string | null;
  attribution?: string | null;
  sourceName?: string | null;
};
export type Motivation = { id: string; kind: string; body: Partial<LocalizedText>; author: string | null; imageUrl: string | null; attribution?: string | null };
export type DailyToday = { date: string; mantra: DailyMantra | null; motivation: Motivation | null };

export const dailyKey = (date?: string) => ['public', 'daily', date ?? 'today'] as const;

export function useDailyToday(date?: string) {
  return useQuery({ queryKey: dailyKey(date), queryFn: () => api<DailyToday>('/daily/today', { query: { date } }), staleTime: 30 * 60_000 });
}

/** Compact "mantra of the day" card for the Today page. */
export function DailyMantraCard() {
  const t = useT();
  const locale = useLocale();
  const q = useDailyToday();
  const hydrated = useHydrated();
  if (!hydrated || q.isPending) return <Loading lines={1} label={t('home.mantra')} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  const { mantra, motivation } = q.data;
  if (!mantra && !motivation) return null;
  return (
    <section className="card stack" aria-labelledby="mantra-h" style={{ gap: 8 }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2 id="mantra-h" className="eyebrow">
          {t('home.mantra')}
        </h2>
        <Link href="/daily" className="small">
          {t('common.open')}
        </Link>
      </div>
      {mantra ? (
        <>
          <p lang="sa" className="sanskrit">
            {mantra.sanskrit}
          </p>
          {mantra.transliteration ? <p className="muted small">{pick(mantra.transliteration, locale)}</p> : null}
          {mantra.meaning ? <p className="small">{pick(mantra.meaning, locale)}</p> : null}
        </>
      ) : null}
      {motivation ? (
        <p className="card-flat small" style={{ marginTop: 4 }}>
          <span className="eyebrow" style={{ display: 'block', marginBottom: 4 }}>
            {t('home.motivation')}
          </span>
          {pick(motivation.body, locale)}
          {motivation.author ? <span className="muted"> — {motivation.author}</span> : null}
        </p>
      ) : null}
    </section>
  );
}
