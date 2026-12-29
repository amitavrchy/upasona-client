'use client';

import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useDeferredValue, useState } from 'react';
import { api } from '@/lib/api';
import { pick } from '@/lib/i18n';
import { mergeFavorites } from '@/lib/names';
import { duration, embedSrc, playback, type Video, type VideoCategory, type VideoDetail } from '@/lib/videos';
import { Icon } from '../icons';
import { useFormat, useLocale, useT } from '../locale-provider';
import { useSession } from '../session';
import { useEnqueue, useLocalRecords } from '../sync-provider';
import { Empty, ErrorState, Loading, PageHeader, RequireAuth, useHydrated } from '../ui';

// Query keys start with 'videos' so sync pulls of video_favorites refresh them.
type Page = { items: Video[]; nextCursor: string | null };
type FavRecord = { id: string; clientUpdatedAt?: string };

function useVideoFavorites() {
  const { signedIn } = useSession();
  const local = useLocalRecords<FavRecord>('video_favorites');
  const enqueue = useEnqueue();
  const ids = signedIn ? [...(local.data ?? [])].sort((a, b) => (b.clientUpdatedAt ?? '').localeCompare(a.clientUpdatedAt ?? '')).map((r) => r.id) : [];
  return { signedIn, ids, has: (id: string) => ids.includes(id), toggle: (id: string, on: boolean) => enqueue('video_favorites', on ? { id } : { id, deleted: true }) };
}

function FavButton({ id }: { id: string }) {
  const t = useT();
  const fav = useVideoFavorites();
  if (!fav.signedIn) return null;
  const on = fav.has(id);
  return (
    <button type="button" className={`btn btn-sm${on ? ' btn-primary' : ''}`} aria-pressed={on} onClick={() => void fav.toggle(id, !on)}>
      {on ? `♥ ${t('common.unfavorite')}` : `♡ ${t('common.favorite')}`}
    </button>
  );
}

function VideoCard({ v }: { v: Video }) {
  const t = useT();
  const locale = useLocale();
  return (
    <Link href={`/videos/${v.slug}`} className="card stack" style={{ padding: 0, gap: 0, overflow: 'hidden', textDecoration: 'none', color: 'inherit' }}>
      <span className="video-thumb">
        {v.thumbnailUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={v.thumbnailUrl} alt="" loading="lazy" />
        ) : (
          <Icon name="video" size={36} />
        )}
        {v.durationSeconds ? <span className="video-duration">{duration(v.durationSeconds)}</span> : null}
      </span>
      <span className="stack" style={{ gap: 2, padding: 12 }}>
        <strong>{pick(v.title, locale)}</strong>
        <span className="muted tiny">{[t(`videos.cat.${v.category}`), v.speaker].filter(Boolean).join(' · ')}</span>
      </span>
    </Link>
  );
}

function Grid({ items }: { items: Video[] }) {
  return (
    <ul className="grid-cards" style={{ listStyle: 'none', padding: 0, margin: 0 }} aria-live="polite">
      {items.map((v) => (
        <li key={v.id}>
          <VideoCard v={v} />
        </li>
      ))}
    </ul>
  );
}

/** `initial` comes from /videos?category= (e.g. the Sadhay classes entry). */
export function VideosHome({ initial = '' }: { initial?: VideoCategory | '' }) {
  const t = useT();
  const hydrated = useHydrated();
  const { signedIn } = useSession();
  const [category, setCategory] = useState<VideoCategory | ''>(initial);
  const [q, setQ] = useState('');
  const term = useDeferredValue(q.trim().length >= 2 ? q.trim() : '');
  const cats = useQuery({ queryKey: ['videos', 'categories'], queryFn: () => api<{ category: VideoCategory; count: number }[]>('/videos/categories'), staleTime: 30 * 60_000 });
  const list = useInfiniteQuery({
    queryKey: ['videos', 'list', category, term],
    queryFn: ({ pageParam }) => api<Page>('/videos', { query: { category: category || undefined, q: term || undefined, limit: 24, cursor: pageParam || undefined } }),
    initialPageParam: '',
    getNextPageParam: (p) => p.nextCursor ?? undefined,
    placeholderData: keepPreviousData,
    staleTime: 10 * 60_000,
  });
  const items = hydrated ? (list.data?.pages.flatMap((p) => p.items) ?? []) : [];
  return (
    <div className="page">
      <PageHeader
        title={t('videos.title')}
        subtitle={t('videos.subtitle')}
        back="/listen"
        actions={
          hydrated && signedIn ? (
            <Link href="/videos/favorites" className="btn btn-sm">
              {t('common.favorites')}
            </Link>
          ) : null
        }
      />
      <div className="stack">
        <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('videos.search')} aria-label={t('videos.search')} />
        {hydrated && cats.data?.length ? (
          <div className="chips-scroll row" role="group" aria-label={t('videos.category')}>
            <button type="button" className={`chip chip-btn${!category ? ' chip-accent' : ''}`} aria-pressed={!category} onClick={() => setCategory('')}>
              {t('common.all')}
            </button>
            {cats.data.map((c) => (
              <button key={c.category} type="button" className={`chip chip-btn${category === c.category ? ' chip-accent' : ''}`} aria-pressed={category === c.category} onClick={() => setCategory(c.category)}>
                {t(`videos.cat.${c.category}`)} <span className="muted tiny">{c.count}</span>
              </button>
            ))}
          </div>
        ) : null}
        {!hydrated || list.isPending ? (
          <Loading lines={4} />
        ) : list.error ? (
          <ErrorState error={list.error} onRetry={() => void list.refetch()} />
        ) : !items.length ? (
          <Empty>{t('videos.empty')}</Empty>
        ) : (
          <>
            <Grid items={items} />
            {list.hasNextPage ? (
              <button type="button" className="btn btn-ghost" onClick={() => void list.fetchNextPage()} disabled={list.isFetchingNextPage}>
                {list.isFetchingNextPage ? t('common.loading') : t('common.loadMore')}
              </button>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

function Player({ v }: { v: VideoDetail }) {
  const t = useT();
  const locale = useLocale();
  const p = playback(v);
  if (p.kind === 'embed')
    return (
      <div className="video-frame">
        <iframe src={embedSrc(p.src!)} title={pick(v.title, locale)} allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin" />
      </div>
    );
  if (p.kind === 'native')
    return (
      <div className="video-frame">
        <video src={p.src!} controls preload="metadata" poster={v.thumbnailUrl ?? undefined} playsInline>
          <track kind="captions" />
        </video>
      </div>
    );
  if (p.kind === 'link')
    return (
      <a className="btn btn-primary" href={p.src!} target="_blank" rel="noopener noreferrer" style={{ alignSelf: 'flex-start' }}>
        {t('videos.watchExternal')}
      </a>
    );
  return <p className="notice">{t('videos.unavailable')}</p>;
}

export function VideoDetailPage({ id }: { id: string }) {
  const t = useT();
  const locale = useLocale();
  const f = useFormat();
  const hydrated = useHydrated();
  const q = useQuery({ queryKey: ['videos', 'one', id], queryFn: () => api<VideoDetail>(`/videos/${id}`), staleTime: 10 * 60_000 });
  const v = hydrated ? q.data : undefined;
  return (
    <div className="page">
      <PageHeader title={v ? pick(v.title, locale) : t('videos.title')} subtitle={v ? [t(`videos.cat.${v.category}`), v.speaker].filter(Boolean).join(' · ') : undefined} back="/videos" />
      {!v && (!hydrated || q.isPending) ? (
        <Loading lines={5} />
      ) : q.error || !v ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <div className="stack-lg">
          <Player v={v} />
          <div className="row">
            <FavButton id={v.id} />
            {v.downloadUrl ? (
              <a className="btn btn-sm" href={v.downloadUrl} download>
                {t('common.download')}
              </a>
            ) : null}
            {v.durationSeconds ? <span className="chip">{duration(v.durationSeconds)}</span> : null}
            {v.publishedAt ? <span className="muted small">{f.date(v.publishedAt)}</span> : null}
          </div>
          {v.description ? <p style={{ whiteSpace: 'pre-line' }}>{pick(v.description, locale)}</p> : null}
          {v.tags.length ? (
            <div className="row tiny" style={{ gap: 6 }}>
              {v.tags.map((tg) => (
                <span key={tg} className="chip">
                  #{tg}
                </span>
              ))}
            </div>
          ) : null}
          <p className="muted tiny">
            {t('common.license')}: {v.license}
            {v.attribution ? `. ${v.attribution}` : ''}
            {v.sourceName ? (
              <>
                {' · '}
                {t('common.source')}:{' '}
                {v.sourceUrl ? (
                  <a href={v.sourceUrl} target="_blank" rel="noopener noreferrer">
                    {v.sourceName}
                  </a>
                ) : (
                  v.sourceName
                )}
              </>
            ) : null}
          </p>
          {v.related.length ? (
            <section className="stack" aria-labelledby="vd-rel-h">
              <h2 id="vd-rel-h" className="eyebrow">
                {t('videos.related')}
              </h2>
              <Grid items={v.related} />
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}

export function VideoFavoritesPage() {
  const t = useT();
  return (
    <div className="page">
      <PageHeader title={t('common.favorites')} back="/videos" />
      <RequireAuth>
        <Favorites />
      </RequireAuth>
    </div>
  );
}

function Favorites() {
  const t = useT();
  const fav = useVideoFavorites();
  const key = [...fav.ids].sort().join(',');
  const q = useQuery({
    queryKey: ['videos', 'favorites', key],
    queryFn: async () => {
      const server = await api<Video[]>('/me/videos/favorites');
      const { have, missing } = mergeFavorites(fav.ids, server);
      const extra = await Promise.all(missing.map((id) => api<Video>(`/videos/${id}`).catch(() => null)));
      const all = [...have, ...extra.filter((x): x is Video => !!x)];
      return fav.ids.map((id) => all.find((v) => v.id === id)).filter((v): v is Video => !!v);
    },
    placeholderData: (prev) => prev,
  });
  if (q.isPending) return <Loading lines={3} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  if (!q.data.length) return <Empty>{t('videos.noFavorites')}</Empty>;
  return <Grid items={q.data} />;
}
