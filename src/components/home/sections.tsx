'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { CommunityEvent } from '@/lib/community';
import { pick } from '@/lib/i18n';
import type { Feature } from '@/lib/nav';
import { HUBS } from '@/lib/nav';
import { todayIn } from '@/lib/panjika';
import { localToday } from '@/lib/daily';
import { isPremiumRequired } from '@/lib/premium';
import { useDailyWidget } from '../daily/mantra-card';
import { Icon, type IconName } from '../icons';
import { useFormat, useLocale, useT } from '../locale-provider';
import { usePanjikaRange, usePlace, useResolvedRegion } from '../panjika/data';
import { BlockHead } from '../site';
import { useHydrated } from '../ui';
import { useToday } from '../upasona/data';
import { useLatestBooks, useLatestVideos, useUpcomingEvents } from './data';

const live = (list: CommunityEvent[] | undefined) => (list ?? []).filter((e) => !e.cancelledAt);

/** One headline at a time with previous and next, like a news strip (it never moves by itself). */
export function Headlines() {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const hydrated = useHydrated();
  const events = useUpcomingEvents();
  const books = useLatestBooks();
  const [at, setAt] = useState(0);
  const items = [
    ...live(events.data).map((e) => ({ href: `/events/${e.slug}`, text: `${pick(e.title, locale)}, ${f.date(e.startsAt, { day: 'numeric', month: 'long' })}` })),
    ...(books.data?.items ?? []).map((b) => ({ href: `/library/books/${b.id}`, text: pick(b.title, locale) })),
  ];
  if (!hydrated || !items.length) return null;
  const i = ((at % items.length) + items.length) % items.length;
  const item = items[i]!;
  return (
    <section className="headlines" aria-label={t('home.headlines')}>
      <span className="headlines-tag" aria-hidden="true">
        {t('home.headlines')}
      </span>
      <Link href={item.href} aria-live="polite">
        {item.text}
      </Link>
      {items.length > 1 ? (
        <span className="headlines-nav">
          <button type="button" onClick={() => setAt(i - 1)} aria-label={t('home.prevHeadline')}>
            <Icon name="back" size={16} />
          </button>
          <button type="button" onClick={() => setAt(i + 1)} aria-label={t('home.nextHeadline')}>
            <Icon name="chevron" size={16} />
          </button>
        </span>
      ) : null}
    </section>
  );
}

/** The wide invitation to the organisation's principles. */
export function PrinciplesBanner() {
  const t = useT();
  return (
    <Link href="/sangathan" className="principles">
      <strong>{t('home.principles')}</strong>
      <span>{t('home.principlesHint')}</span>
    </Link>
  );
}

/** Rings of petals behind a hero tile (decoration). */
function Mandala() {
  return (
    <svg className="hero-art" viewBox="-100 -100 200 200" aria-hidden="true" focusable="false">
      {[30, 56, 82, 97].map((r) => (
        <circle key={r} r={r} />
      ))}
      {Array.from({ length: 12 }, (_, i) => (
        <path key={`a${i}`} d="M0-30C9-40 9-48 0-58C-9-48-9-40 0-30Z" transform={`rotate(${i * 30})`} />
      ))}
      {Array.from({ length: 24 }, (_, i) => (
        <path key={`b${i}`} d="M0-57C7-67 7-74 0-83C-7-74-7-67 0-57Z" transform={`rotate(${i * 15})`} />
      ))}
    </svg>
  );
}

function HeroTile({ href, tag, title, meta, tone, cover }: { href: string; tag: string; title: string; meta?: string; tone: 'main' | 'dusk' | 'deep'; cover?: string | null }) {
  return (
    <Link href={href} className="hero-tile" data-tone={tone}>
      {cover ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={cover} alt="" />
      ) : (
        <Mandala />
      )}
      <span className="hero-text">
        <span className="tag">{tag}</span>
        <strong>{title}</strong>
        {meta ? <span className="hero-meta">{meta}</span> : null}
      </span>
    </Link>
  );
}

/** One large story and two small ones: the next upasona, scripture, and the next event. */
export function HeroMosaic() {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const hydrated = useHydrated();
  const today = useToday();
  const events = useUpcomingEvents();
  const slots = hydrated ? (today.data?.slots ?? []) : [];
  const slot = slots.find((s) => s.state === 'open') ?? slots.find((s) => s.state === 'upcoming') ?? slots.find((s) => s.session);
  const at = slot?.schedule?.startsAt;
  const event = hydrated ? live(events.data)[0] : undefined;
  return (
    <section className="hero" aria-label={t('home.featured')}>
      <HeroTile
        tone="main"
        href={slot?.session ? `/upasona/${slot.slot}` : '/upasona'}
        tag={t('upasona.title')}
        title={slot?.session ? pick(slot.session.title, locale) : slot ? t(`slot.${slot.slot}`) : t('app.tagline')}
        meta={slot && at ? `${t(`slot.${slot.slot}`)}, ${f.date(at, { hour: 'numeric', minute: '2-digit', timeZone: today.data?.region.timezone })}` : undefined}
      />
      <HeroTile tone="deep" href="/scripture" tag={t('scripture.title')} title={t('home.heroScripture')} />
      {event ? (
        <HeroTile tone="dusk" href={`/events/${event.slug}`} tag={t(`events.kind.${event.kind}`)} title={pick(event.title, locale)} meta={f.date(event.startsAt, { day: 'numeric', month: 'long' })} cover={event.coverUrl} />
      ) : (
        <HeroTile tone="dusk" href="/panjika" tag={t('more.tools')} title={t('panjika.title')} />
      )}
    </section>
  );
}

/** The day's verse, centred under its own heading. */
export function Vedavani() {
  const t = useT();
  const locale = useLocale();
  const hydrated = useHydrated();
  const q = useDailyWidget();
  const m = hydrated ? q.data?.days.find((d) => d.date === localToday())?.mantra : null;
  if (!m) return null;
  return (
    <section className="vedavani" aria-labelledby="vedavani-h">
      <h2 id="vedavani-h">{t('home.vedavani')}</h2>
      <p lang="sa" className="sanskrit">
        {m.sanskrit}
      </p>
      {m.meaning ? <p className="vedavani-meaning">{pick(m.meaning, locale)}</p> : null}
      <Link href="/daily">{t('common.more')}</Link>
    </section>
  );
}

type Row = { key: string; href: string; tag: string; title: string; meta: string; icon: IconName; cover?: string | null };

export function FeedRow({ row }: { row: Row }) {
  return (
    <li>
      <Link href={row.href} className="feed-row">
        <span className="feed-thumb" aria-hidden="true">
          {row.cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={row.cover} alt="" loading="lazy" />
          ) : (
            <Icon name={row.icon} size={34} />
          )}
        </span>
        <span className="feed-text">
          <span className="tag">{row.tag}</span>
          <strong>{row.title}</strong>
          <span className="muted small">{row.meta}</span>
        </span>
      </Link>
    </li>
  );
}

/** Rows for the next events, for the home feed and the songothon tab. */
export function useEventRows(limit: number): Row[] {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const hydrated = useHydrated();
  const q = useUpcomingEvents();
  if (!hydrated) return [];
  return live(q.data)
    .slice(0, limit)
    .map((e) => ({
      key: e.id,
      href: `/events/${e.slug}`,
      tag: t(`events.kind.${e.kind}`),
      title: pick(e.title, locale),
      meta: [f.date(e.startsAt, { weekday: 'long', day: 'numeric', month: 'long' }), f.time(e.startsAt), e.venue ?? (e.onlineUrl ? t('events.onlineEvent') : '')].filter(Boolean).join(', '),
      icon: 'events' as const,
      cover: e.coverUrl,
    }));
}

/** Thumbnail, category and title rows: the next events, then new books and videos. */
export function Feed() {
  const t = useT();
  const locale = useLocale();
  const hydrated = useHydrated();
  const events = useEventRows(4);
  const books = useLatestBooks();
  const videos = useLatestVideos();
  const rows: Row[] = [
    ...events,
    ...(hydrated ? (books.data?.items ?? []) : []).map((b) => ({ key: b.id, href: `/library/books/${b.id}`, tag: t('library.title'), title: pick(b.title, locale), meta: b.author ?? '', icon: 'library' as const, cover: b.coverUrl })),
    ...(hydrated && Array.isArray(videos.data) ? videos.data : []).map((v) => ({ key: v.id, href: `/videos/${v.id}`, tag: t('videos.title'), title: pick(v.title, locale), meta: v.speaker ?? '', icon: 'video' as const })),
  ];
  if (!rows.length) return null;
  return (
    <section aria-labelledby="feed-h">
      <BlockHead id="feed-h" title={t('home.recent')} href="/events" more={t('common.more')} />
      <ul className="feed">
        {rows.map((r) => (
          <FeedRow key={r.key} row={r} />
        ))}
      </ul>
    </section>
  );
}

/** Tithi, nakshatra, sunrise and sunset for today. */
export function PanjikaWidget() {
  const t = useT();
  const locale = useLocale();
  const f = useFormat();
  const hydrated = useHydrated();
  const [place] = usePlace();
  const region = useResolvedRegion(place);
  const tz = place.kind === 'location' ? place.tz : region?.timezone;
  const today = hydrated ? todayIn(tz) : '';
  const q = usePanjikaRange(place, today, today, hydrated);
  const d = q.data?.[0];
  const time = (iso: string | null) => (iso ? f.date(iso, { hour: 'numeric', minute: '2-digit', timeZone: tz }) : '—');
  if (!hydrated || (!d && !isPremiumRequired(q.error))) return null;
  return (
    <section aria-labelledby="pj-w-h">
      <BlockHead id="pj-w-h" title={t('home.panjika')} href="/panjika" more={t('common.open')} />
      {d ? (
        <dl className="widget-facts">
          <dt>{t('panjika.tithi')}</dt>
          <dd>
            {pick(d.tithi.pakshaName, locale)} {pick(d.tithi.name, locale)}
          </dd>
          <dt>{t('panjika.nakshatra')}</dt>
          <dd>{pick(d.nakshatra.name, locale)}</dd>
          <dt>{t('home.sunrise')}</dt>
          <dd>{time(d.sunrise)}</dd>
          <dt>{t('home.sunset')}</dt>
          <dd>{time(d.sunset)}</dd>
          {d.festivals.length ? (
            <>
              <dt>{t('panjika.festivals')}</dt>
              <dd>{d.festivals.map((x) => pick(x.name, locale)).join(', ')}</dd>
            </>
          ) : null}
        </dl>
      ) : (
        <p className="muted small">{t('panjika.subtitle')}</p>
      )}
    </section>
  );
}

const SHORTCUTS = ['/scripture', '/sanskrit', '/library', '/audio', '/quiz', '/temples', '/names'];

export function Shortcuts() {
  const t = useT();
  const all: Feature[] = HUBS.flatMap((h) => h.sections.flatMap((s) => s.items));
  return (
    <section aria-labelledby="short-h">
      <BlockHead id="short-h" title={t('home.shortcuts')} />
      <ul className="side-links">
        {SHORTCUTS.flatMap((href) => all.filter((x) => x.href === href)).map((x) => (
          <li key={x.href}>
            <Link href={x.href}>
              <Icon name={x.icon} size={20} />
              {t(x.label)}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
