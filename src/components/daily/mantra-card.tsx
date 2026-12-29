'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { api } from '@/lib/api';
import { addDays } from '@/lib/upasona';
import { entryFor, localToday, shareText } from '@/lib/daily';
import { pick, type LocalizedText } from '@/lib/i18n';
import { useFormat, useLocale, useT } from '../locale-provider';
import { ReadAloud } from '../read-aloud';
import { ErrorState, Loading, PageHeader, useHydrated } from '../ui';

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
export type DailyToday = { date: string; mantra: DailyMantra | null; nightMantra?: DailyMantra | null; motivation: Motivation | null };

export const dailyKey = (date?: string) => ['public', 'daily', date ?? 'today'] as const;

export function useDailyToday(date?: string) {
  return useQuery({ queryKey: dailyKey(date), queryFn: () => api<DailyToday>('/daily/today', { query: { date } }), staleTime: 30 * 60_000 });
}

export type DailyWidget = { generatedAt: string; days: DailyToday[] };

/** A week of days from today, cached (persisted) so the card works offline. */
export function useDailyWidget() {
  return useQuery({ queryKey: ['public', 'daily', 'widget'], queryFn: () => api<DailyWidget>('/daily/widget'), staleTime: 6 * 60 * 60_000 });
}

/** Today's entry by the device's date: widget feed first, else the per-day endpoint. */
function useDay(date: string) {
  const widget = useDailyWidget();
  const fromWidget = entryFor(widget.data?.days, date);
  const single = useQuery({ queryKey: dailyKey(date), queryFn: () => api<DailyToday>('/daily/today', { query: { date } }), staleTime: 30 * 60_000, enabled: !widget.isPending && !fromWidget });
  if (fromWidget) return { data: fromWidget, isPending: false, error: null, refetch: widget.refetch };
  if (widget.isPending) return { data: undefined, isPending: true, error: null, refetch: widget.refetch };
  return { data: single.data, isPending: single.isPending, error: single.error, refetch: single.refetch };
}

/** Widget-style "mantra of the day" card for the Today page. */
export function DailyMantraCard() {
  const t = useT();
  const locale = useLocale();
  const hydrated = useHydrated();
  const q = useDay(hydrated ? localToday() : '');
  if (!hydrated || q.isPending) return <Loading lines={1} label={t('home.mantra')} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  if (!q.data) return null;
  const { mantra, motivation } = q.data;
  if (!mantra && !motivation) return null;
  return (
    <Link href="/daily" className="card card-link daily-widget stack" aria-labelledby="mantra-h" style={{ gap: 8 }}>
      <span className="row" style={{ justifyContent: 'space-between' }}>
        <span id="mantra-h" className="eyebrow">
          {t('home.mantra')}
        </span>
        <span className="small" aria-hidden="true">
          {t('common.open')} ›
        </span>
      </span>
      {mantra ? (
        <>
          <span lang="sa" className="sanskrit clamp-2">
            {mantra.sanskrit}
          </span>
          {mantra.meaning ? <span className="small clamp-2">{pick(mantra.meaning, locale)}</span> : null}
        </>
      ) : null}
      {motivation ? (
        <span className="small daily-thought">
          {pick(motivation.body, locale)}
          {motivation.author ? <span className="muted"> — {motivation.author}</span> : null}
        </span>
      ) : null}
    </Link>
  );
}

function MantraBlock({ m, date, id, title }: { m: DailyMantra; date: string; id: string; title: string }) {
  const t = useT();
  const locale = useLocale();
  return (
    <article className="card stack daily-widget" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="eyebrow">
        {title}
      </h2>
      <p lang="sa" className="sanskrit" style={{ fontSize: '1.45rem', margin: 0, whiteSpace: 'pre-line' }}>
        {m.sanskrit}
      </p>
      <div className="row" style={{ gap: 2 }}>
        <ReadAloud id={`${id}:${date}`} text={m.sanskrit} lang="sa" />
      </div>
      {m.transliteration ? <p className="muted" style={{ margin: 0 }}>{pick(m.transliteration, locale)}</p> : null}
      {m.meaning ? (
        <div className="stack" style={{ gap: 2 }}>
          <span className="eyebrow">{t('daily.meaning')}</span>
          <p style={{ margin: 0 }}>
            {pick(m.meaning, locale)} <ReadAloud id={`${id}-meaning:${date}`} text={pick(m.meaning, locale)} lang={locale} />
          </p>
        </div>
      ) : null}
      {m.audioUrl ? <audio controls preload="none" src={m.audioUrl} style={{ width: '100%' }} aria-label={t('daily.listen')} /> : null}
      {m.attribution ? <p className="muted tiny" style={{ margin: 0 }}>{m.attribution}</p> : null}
    </article>
  );
}

/** /daily: the full mantra and thought for a day, with audio, share and day navigation. */
export function DailyPage() {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const hydrated = useHydrated();
  const today = hydrated ? localToday() : '';
  const [picked, setPicked] = useState<string | null>(null);
  const date = picked ?? today;
  const q = useDay(date);
  const [copied, setCopied] = useState(false);
  const share = async () => {
    if (!q.data) return;
    const text = shareText(q.data, locale, `${t('daily.title')} · ${t('app.name')}`);
    try {
      if (navigator.share) await navigator.share({ title: t('daily.title'), text });
      else {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // Share sheet dismissed.
    }
  };
  const d = q.data;
  // /daily?slot=night (from the bedtime reminder) puts tonight's mantra first.
  const night = hydrated && new URLSearchParams(window.location.search).get('slot') === 'night';
  return (
    <div className="page">
      <PageHeader title={t('daily.title')} subtitle={date ? f.date(`${date}T12:00:00`, { weekday: 'long', day: 'numeric', month: 'long' }) : undefined} back="/" />
      {!hydrated || q.isPending ? (
        <Loading lines={4} />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <div className="stack-lg">
          {night && d?.nightMantra ? <MantraBlock m={d.nightMantra} date={d.date} id="dn" title={t('daily.night')} /> : null}
          {d?.mantra ? <MantraBlock m={d.mantra} date={d.date} id="dm" title={t('home.mantra')} /> : null}
          {!night && d?.nightMantra ? <MantraBlock m={d.nightMantra} date={d.date} id="dn" title={t('daily.night')} /> : null}
          {d?.motivation ? (
            <figure className="card stack" style={{ margin: 0 }} aria-labelledby="dt-h">
              <h2 id="dt-h" className="eyebrow">
                {t('home.motivation')}
              </h2>
              {d.motivation.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={d.motivation.imageUrl} alt="" style={{ width: '100%', borderRadius: 12 }} />
              ) : null}
              <blockquote style={{ margin: 0, fontSize: '1.1rem' }}>{pick(d.motivation.body, locale)}</blockquote>
              {d.motivation.author ? <figcaption className="muted">— {d.motivation.author}</figcaption> : null}
            </figure>
          ) : null}
          {!d?.mantra && !d?.nightMantra && !d?.motivation ? <p className="muted">{t('daily.empty')}</p> : null}
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn" onClick={() => setPicked(addDays(date, -1))}>
              ‹ {t('daily.prev')}
            </button>
            {date !== today ? (
              <button type="button" className="btn" onClick={() => setPicked(null)}>
                {t('scripture.today')}
              </button>
            ) : null}
            <button type="button" className="btn" disabled={date >= addDays(today, 6)} onClick={() => setPicked(addDays(date, 1))}>
              {t('daily.next')} ›
            </button>
            {d?.mantra || d?.motivation ? (
              <button type="button" className="btn btn-primary" onClick={() => void share()} aria-live="polite">
                {copied ? t('daily.copied') : t('common.share')}
              </button>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
