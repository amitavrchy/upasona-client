'use client';

import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useDeferredValue, useState, type FormEvent, type ReactNode } from 'react';
import { api } from '@/lib/api';
import { duration, moveItem, toQueueItem, type PlaylistRecord, type QueueItem, type TrackDetail } from '@/lib/audio';
import { fileSize } from '@/lib/library';
import { pick } from '@/lib/i18n';
import { Icon } from '../icons';
import { useLocale, useT } from '../locale-provider';
import { useSession } from '../session';
import { Dialog, Empty, ErrorState, Loading, PageHeader, RequireAuth, useHydrated } from '../ui';
import { useAlbum, useAlbums, useFavorites, usePlaylists, usePopular, useRecentTracks, useTrack, useTracks, useTracksByIds } from './data';
import { offlineSupported, removeTrack, saveTrack, useSavedTracks } from './offline';
import { trackQueryKey, usePlayer } from './player';

const ulReset = { listStyle: 'none', padding: 0, margin: 0 } as const;

// ---------- shared ----------

function useOfflineToggle(track: QueueItem) {
  const qc = useQueryClient();
  const saved = useSavedTracks();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const on = saved.some((s) => s.id === track.id);
  const toggle = async () => {
    setBusy(true);
    setFailed(false);
    try {
      if (on) await removeTrack(track.id);
      else {
        const d = await qc.fetchQuery({
          queryKey: trackQueryKey(track.id),
          queryFn: () => api<TrackDetail>(`/audio/tracks/${track.id}`),
          staleTime: 20 * 60_000,
        });
        if (!d.downloadUrl) throw new Error('no file');
        await saveTrack(toQueueItem({ ...track, coverUrl: track.coverUrl ?? d.coverUrl }), d.downloadUrl);
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return { on, busy, failed, toggle };
}

function HeartIcon({ on }: { on: boolean }) {
  return (
    <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.8}>
      <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
    </svg>
  );
}

function FavoriteButton({ track }: { track: QueueItem }) {
  const t = useT();
  const locale = useLocale();
  const { signedIn } = useSession();
  const fav = useFavorites();
  if (!signedIn) return null;
  const on = fav.has(track.id);
  return (
    <button
      type="button"
      className="icon-btn"
      style={on ? { color: 'var(--accent)' } : undefined}
      aria-pressed={on}
      aria-label={`${on ? t('common.unfavorite') : t('common.favorite')}: ${pick(track.title, locale)}`}
      onClick={() => void fav.toggle(track.id, !on)}
      disabled={!fav.ready}
    >
      <HeartIcon on={on} />
    </button>
  );
}

function OfflineButton({ track, label = false }: { track: QueueItem; label?: boolean }) {
  const t = useT();
  const hydrated = useHydrated();
  const o = useOfflineToggle(track);
  if (!hydrated || !offlineSupported()) return null;
  const text = o.busy ? t('common.loading') : o.on ? t('common.removeDownload') : t('audio.saveOffline');
  return (
    <>
      <button
        type="button"
        className={label ? `btn btn-sm${o.on ? ' btn-primary' : ''}` : 'icon-btn'}
        aria-pressed={o.on}
        aria-label={label ? undefined : text}
        title={text}
        onClick={() => void o.toggle()}
        disabled={o.busy}
      >
        {label ? text : <DownloadIcon on={o.on} />}
      </button>
      {o.failed ? (
        <span role="alert" className="small" style={{ color: 'var(--danger)' }}>
          {t('audio.downloadFailed')}
        </span>
      ) : null}
    </>
  );
}

function DownloadIcon({ on }: { on: boolean }) {
  return (
    <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      {on ? <path d="M5 13l4 4L19 7" /> : <path d="M12 4v11m-5-5 5 5 5-5M5 20h14" />}
    </svg>
  );
}

/** One track in a list: play from here (the list is the queue), favorite, offline, extra actions. */
function TrackRow({ track, list, extra }: { track: QueueItem; list: QueueItem[]; extra?: ReactNode }) {
  const t = useT();
  const locale = useLocale();
  const p = usePlayer();
  const current = p.current?.id === track.id;
  const title = pick(track.title, locale);
  return (
    <li className={`track-row${current ? ' is-current' : ''}`}>
      <button
        type="button"
        className="icon-btn"
        onClick={() => (current ? p.toggle() : p.playQueue(list, track.id))}
        aria-label={`${current && p.playing ? t('audio.pause') : t('audio.play')}: ${title}`}
        aria-pressed={current && p.playing}
      >
        <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
          {current && p.playing ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /> : <path d="M8 5v14l11-7z" />}
        </svg>
      </button>
      <Link href={`/audio/tracks/${track.id}`} className="track-main">
        <strong>{title}</strong>
        <span className="muted tiny">
          {duration(track.durationSeconds)}
          {track.artist ? ` · ${track.artist}` : ''}
        </span>
      </Link>
      <FavoriteButton track={track} />
      <OfflineButton track={track} />
      {extra}
    </li>
  );
}

function TrackList({ tracks, extra }: { tracks: QueueItem[]; extra?: (t: QueueItem, i: number) => ReactNode }) {
  return (
    <ul style={ulReset} aria-live="polite">
      {tracks.map((tr, i) => (
        <TrackRow key={tr.id} track={tr} list={tracks} extra={extra?.(tr, i)} />
      ))}
    </ul>
  );
}

function PlayAll({ tracks }: { tracks: QueueItem[] }) {
  const t = useT();
  const p = usePlayer();
  if (!tracks.length) return null;
  return (
    <button type="button" className="btn btn-primary btn-sm" onClick={() => p.playQueue(tracks)}>
      {t('audio.playAll')}
    </button>
  );
}

const subNav = [
  { href: '/audio/favorites', label: 'common.favorites' },
  { href: '/audio/playlists', label: 'audio.playlists' },
  { href: '/audio/downloads', label: 'audio.offline' },
] as const;

// ---------- home ----------

export function AudioHome() {
  const t = useT();
  const locale = useLocale();
  const hydrated = useHydrated();
  const { signedIn } = useSession();
  const [q, setQ] = useState('');
  const term = useDeferredValue(q.trim().length >= 2 ? q.trim() : '');
  const albums = useAlbums();
  const popular = usePopular();
  return (
    <div className="page">
      <PageHeader title={t('audio.title')} subtitle={t('audio.subtitle')} back="/listen" />
      <div className="stack-lg">
        <nav className="row chips-scroll" aria-label={t('audio.title')}>
          {subNav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className="chip chip-btn"
              style={{
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              {t(n.label)}
            </Link>
          ))}
        </nav>
        <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('audio.search')} aria-label={t('audio.search')} />
        {term ? (
          <SearchResults term={term} />
        ) : (
          <>
            {hydrated && signedIn ? <Recent /> : null}
            <section className="card stack" aria-labelledby="au-pop-h">
              <h2 id="au-pop-h" style={{ fontSize: '1.05rem' }}>
                {t('audio.popular')}
              </h2>
              {!hydrated || popular.isPending ? (
                <Loading lines={3} />
              ) : popular.error ? (
                <ErrorState error={popular.error} onRetry={() => void popular.refetch()} />
              ) : !popular.data.length ? (
                <p className="muted small">{t('audio.noPopular')}</p>
              ) : (
                <TrackList tracks={popular.data.slice(0, 10)} />
              )}
            </section>
            <section className="stack" aria-labelledby="au-alb-h">
              <h2 id="au-alb-h" className="eyebrow">
                {t('audio.albums')}
              </h2>
              {!hydrated || albums.isPending ? (
                <Loading lines={3} />
              ) : albums.error ? (
                <ErrorState error={albums.error} onRetry={() => void albums.refetch()} />
              ) : !albums.data.length ? (
                <Empty>{t('audio.empty')}</Empty>
              ) : (
                <ul className="grid-cards" style={ulReset}>
                  {albums.data.map((a) => (
                    <li key={a.id}>
                      <Link href={`/audio/albums/${a.id}`} className="card card-link book-card">
                        <span className="book-cover" aria-hidden="true">
                          {a.coverUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={a.coverUrl} alt="" loading="lazy" />
                          ) : (
                            <Icon name="audio" size={28} />
                          )}
                        </span>
                        <span className="stack" style={{ gap: 4, minWidth: 0 }}>
                          <strong>{pick(a.title, locale)}</strong>
                          {a.artist ? <span className="muted small">{a.artist}</span> : null}
                          <span className="muted tiny">{t('audio.trackCount', { n: a.tracks })}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}

function SearchResults({ term }: { term: string }) {
  const t = useT();
  const q = useTracks(term);
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];
  if (q.isPending) return <Loading lines={4} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  if (!items.length) return <Empty>{t('audio.noResults')}</Empty>;
  return (
    <section className="card stack">
      <TrackList tracks={items} />
      {q.hasNextPage ? (
        <button type="button" className="btn" style={{ alignSelf: 'center' }} disabled={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>
          {t('common.loadMore')}
        </button>
      ) : null}
    </section>
  );
}

function Recent() {
  const t = useT();
  const q = useRecentTracks();
  if (!q.data?.length) return null;
  return (
    <section className="card stack" aria-labelledby="au-rec-h">
      <h2 id="au-rec-h" style={{ fontSize: '1.05rem' }}>
        {t('audio.recent')}
      </h2>
      <TrackList tracks={q.data.slice(0, 5)} />
    </section>
  );
}

// ---------- album ----------

export function AlbumPage({ id }: { id: string }) {
  const t = useT();
  const locale = useLocale();
  const hydrated = useHydrated();
  const q = useAlbum(id);
  const a = hydrated ? q.data : undefined;
  const tracks = (a?.tracks ?? []).map((x) => ({
    ...x,
    coverUrl: a?.coverUrl ?? null,
  }));
  return (
    <div className="page">
      <PageHeader title={a ? pick(a.title, locale) : t('audio.albums')} subtitle={a?.artist ?? undefined} back="/audio" actions={<PlayAll tracks={tracks} />} />
      {!a && (!hydrated || q.isPending) ? (
        <Loading lines={5} />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <div className="stack-lg">
          {a!.description ? <p>{pick(a!.description, locale)}</p> : null}
          <section className="card">{tracks.length ? <TrackList tracks={tracks} /> : <p className="muted">{t('audio.empty')}</p>}</section>
          <Credits license={a!.license} attribution={a!.attribution} sourceName={a!.sourceName} sourceUrl={a!.sourceUrl} />
        </div>
      )}
    </div>
  );
}

function Credits({ license, attribution, sourceName, sourceUrl }: { license?: string; attribution?: string | null; sourceName?: string | null; sourceUrl?: string | null }) {
  const t = useT();
  if (!license && !attribution && !sourceName) return null;
  return (
    <p className="muted tiny">
      {sourceName ? (
        <>
          {t('common.source')}:{' '}
          {sourceUrl ? (
            <a href={sourceUrl} target="_blank" rel="noreferrer">
              {sourceName}
            </a>
          ) : (
            sourceName
          )}
          .{' '}
        </>
      ) : null}
      {license ? `${t('common.license')}: ${license}. ` : null}
      {attribution}
    </p>
  );
}

// ---------- track ----------

export function TrackPage({ id }: { id: string }) {
  const t = useT();
  const locale = useLocale();
  const p = usePlayer();
  const hydrated = useHydrated();
  const q = useTrack(id);
  const d = hydrated ? q.data : undefined;
  const item = d ? toQueueItem(d) : null;
  const current = !!d && p.current?.id === d.id;
  return (
    <div className="page">
      <PageHeader
        title={d ? pick(d.title, locale) : t('audio.title')}
        subtitle={d ? [d.artist, d.albumTitle ? pick(d.albumTitle, locale) : null].filter(Boolean).join(' · ') : undefined}
        back={d?.albumId ? `/audio/albums/${d.albumId}` : '/audio'}
      />
      {!hydrated || q.isPending ? (
        <Loading lines={5} />
      ) : q.error || !d || !item ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <div className="stack-lg">
          <div className="row">
            <button type="button" className="btn btn-primary" onClick={() => (current ? p.toggle() : p.playQueue([item]))} aria-pressed={current && p.playing}>
              {current && p.playing ? t('audio.pause') : t('audio.play')}
            </button>
            <button type="button" className="btn btn-sm" onClick={() => p.addToQueue(item)} disabled={p.queue.some((x) => x.id === item.id)}>
              {t('audio.addToQueue')}
            </button>
            <FavoriteButton track={item} />
            <OfflineButton track={item} label />
            <span className="muted small">{duration(d.durationSeconds)}</span>
          </div>
          <AddToPlaylist trackId={item.id} />
          {d.lyrics ? (
            <section className="card stack" aria-labelledby="au-ly-h">
              <h2 id="au-ly-h" style={{ fontSize: '1.05rem' }}>
                {t('audio.lyrics')}
              </h2>
              {d.lyrics.sa ? (
                <p className="sanskrit" lang="sa" style={{ whiteSpace: 'pre-line' }}>
                  {d.lyrics.sa}
                </p>
              ) : null}
              <p style={{ whiteSpace: 'pre-line' }}>{pick(d.lyrics, locale)}</p>
              {d.transliteration ? (
                <p className="muted" style={{ whiteSpace: 'pre-line' }}>
                  {pick(d.transliteration, locale)}
                </p>
              ) : null}
            </section>
          ) : null}
          {d.meaning ? (
            <section className="card stack" aria-labelledby="au-me-h">
              <h2 id="au-me-h" style={{ fontSize: '1.05rem' }}>
                {t('audio.meaning')}
              </h2>
              <p style={{ whiteSpace: 'pre-line' }}>{pick(d.meaning, locale)}</p>
            </section>
          ) : null}
          <Credits license={d.license} attribution={d.attribution} sourceName={d.sourceName} sourceUrl={d.sourceUrl} />
        </div>
      )}
    </div>
  );
}

function AddToPlaylist({ trackId }: { trackId: string }) {
  const t = useT();
  const { signedIn } = useSession();
  const pl = usePlaylists();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [done, setDone] = useState<string | null>(null);
  if (!signedIn) return null;
  const create = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await pl.create(name.trim(), [trackId]);
    setDone(name.trim());
    setName('');
    setOpen(false);
  };
  return (
    <div className="row">
      <button type="button" className="btn btn-sm" onClick={() => setOpen(true)}>
        {t('audio.addToPlaylist')}
      </button>
      {done ? (
        <span role="status" className="muted small">
          {t('audio.addedTo', { name: done })}
        </span>
      ) : null}
      <Dialog open={open} onClose={() => setOpen(false)} title={t('audio.addToPlaylist')}>
        <div className="stack">
          {pl.list.length ? (
            <ul className="list">
              {pl.list.map((p) => {
                const has = p.trackIds.includes(trackId);
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      className="list-item"
                      style={{
                        width: '100%',
                        border: 0,
                        background: 'none',
                        font: 'inherit',
                        color: 'inherit',
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                      disabled={has}
                      onClick={async () => {
                        await pl.add(p, trackId);
                        setDone(p.name);
                        setOpen(false);
                      }}
                    >
                      <span style={{ flex: 1 }}>{p.name}</span>
                      <span className="muted small">{has ? t('audio.inPlaylist') : t('audio.trackCount', { n: p.trackIds.length })}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}
          <form className="row" onSubmit={create}>
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              placeholder={t('audio.playlistName')}
              aria-label={t('audio.playlistName')}
              style={{ flex: 1 }}
            />
            <button type="submit" className="btn btn-primary btn-sm" disabled={!name.trim()}>
              {t('audio.newPlaylist')}
            </button>
          </form>
        </div>
      </Dialog>
    </div>
  );
}

// ---------- favorites ----------

export function FavoritesPage() {
  const t = useT();
  return (
    <div className="page">
      <PageHeader title={t('common.favorites')} back="/audio" />
      <RequireAuth>
        <Favorites />
      </RequireAuth>
    </div>
  );
}

function Favorites() {
  const t = useT();
  const fav = useFavorites();
  const q = useTracksByIds(fav.ids);
  if (!fav.ready || q.isPending) return <Loading lines={4} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  if (!q.tracks.length) return <Empty>{t('audio.noFavorites')}</Empty>;
  return (
    <div className="stack">
      <PlayAll tracks={q.tracks} />
      <section className="card">
        <TrackList tracks={q.tracks} />
      </section>
    </div>
  );
}

// ---------- playlists ----------

export function PlaylistsPage() {
  const t = useT();
  return (
    <div className="page">
      <PageHeader title={t('audio.playlists')} back="/audio" />
      <RequireAuth>
        <Playlists />
      </RequireAuth>
    </div>
  );
}

function Playlists() {
  const t = useT();
  const pl = usePlaylists();
  const [name, setName] = useState('');
  const create = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    void pl.create(name.trim());
    setName('');
  };
  return (
    <div className="stack-lg">
      <form className="row" onSubmit={create}>
        <input
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={100}
          placeholder={t('audio.playlistName')}
          aria-label={t('audio.playlistName')}
          style={{ flex: 1, minWidth: 180 }}
        />
        <button type="submit" className="btn btn-primary" disabled={!name.trim()}>
          {t('audio.newPlaylist')}
        </button>
      </form>
      {!pl.ready ? (
        <Loading lines={3} />
      ) : !pl.list.length ? (
        <Empty>{t('audio.noPlaylists')}</Empty>
      ) : (
        <ul className="list">
          {pl.list.map((p) => (
            <li key={p.id}>
              <Link href={`/audio/playlists/${p.id}`} className="list-item">
                <Icon name="audio" />
                <span style={{ flex: 1 }}>{p.name}</span>
                <span className="muted small">{t('audio.trackCount', { n: p.trackIds.length })}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function PlaylistPage({ id }: { id: string }) {
  const t = useT();
  const pl = usePlaylists();
  const p = pl.get(id);
  return (
    <div className="page">
      <PageHeader title={p?.name ?? t('audio.playlists')} back="/audio/playlists" />
      <RequireAuth>{!pl.ready ? <Loading lines={4} /> : !p ? <Empty>{t('common.notFound')}</Empty> : <PlaylistEditor key={p.id} p={p} pl={pl} />}</RequireAuth>
    </div>
  );
}

function PlaylistEditor({ p, pl }: { p: PlaylistRecord; pl: ReturnType<typeof usePlaylists> }) {
  const t = useT();
  const router = useRouter();
  const q = useTracksByIds(p.trackIds);
  const [name, setName] = useState(p.name);
  const [confirm, setConfirm] = useState(false);
  const rename = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim() && name.trim() !== p.name) void pl.save({ ...p, name: name.trim() });
  };
  const reorder = (from: number, to: number) => void pl.save({ ...p, trackIds: moveItem(p.trackIds, from, to) });
  const drop = (trackId: string) => void pl.save({ ...p, trackIds: p.trackIds.filter((x) => x !== trackId) });
  return (
    <div className="stack-lg">
      <form className="row" onSubmit={rename}>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} aria-label={t('audio.playlistName')} style={{ flex: 1, minWidth: 180 }} />
        <button type="submit" className="btn btn-sm" disabled={!name.trim() || name.trim() === p.name}>
          {t('audio.rename')}
        </button>
        <PlayAll tracks={q.tracks} />
      </form>
      {q.isPending ? (
        <Loading lines={3} />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : !q.tracks.length ? (
        <Empty>
          {t('audio.playlistEmpty')} <Link href="/audio">{t('audio.browse')}</Link>
        </Empty>
      ) : (
        <section className="card">
          <TrackList
            tracks={q.tracks}
            extra={(tr) => {
              const i = p.trackIds.indexOf(tr.id);
              return (
                <span className="row" style={{ gap: 0, flexWrap: 'nowrap' }}>
                  <button type="button" className="icon-btn" disabled={i <= 0} onClick={() => reorder(i, i - 1)} aria-label={t('audio.moveUp')}>
                    <Icon name="chevron" size={18} style={{ transform: 'rotate(-90deg)' }} />
                  </button>
                  <button type="button" className="icon-btn" disabled={i >= p.trackIds.length - 1} onClick={() => reorder(i, i + 1)} aria-label={t('audio.moveDown')}>
                    <Icon name="chevron" size={18} style={{ transform: 'rotate(90deg)' }} />
                  </button>
                  <button type="button" className="icon-btn" onClick={() => drop(tr.id)} aria-label={t('audio.removeFromPlaylist')}>
                    <Icon name="close" size={18} />
                  </button>
                </span>
              );
            }}
          />
        </section>
      )}
      <button type="button" className="btn btn-danger btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => setConfirm(true)}>
        {t('audio.deletePlaylist')}
      </button>
      <Dialog open={confirm} onClose={() => setConfirm(false)} title={t('audio.deletePlaylist')}>
        <div className="stack">
          <p>{t('audio.deleteConfirm', { name: p.name })}</p>
          <div className="row">
            <button
              type="button"
              className="btn btn-danger"
              onClick={async () => {
                await pl.remove(p.id);
                router.replace('/audio/playlists');
              }}
            >
              {t('common.delete')}
            </button>
            <button type="button" className="btn" onClick={() => setConfirm(false)}>
              {t('common.cancel')}
            </button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}

// ---------- downloads ----------

export function DownloadsPage() {
  const t = useT();
  const hydrated = useHydrated();
  const saved = useSavedTracks();
  const total = saved.reduce((n, s) => n + (s.bytes || 0), 0);
  return (
    <div className="page">
      <PageHeader title={t('audio.offline')} subtitle={t('audio.offlineHelp')} back="/audio" actions={<PlayAll tracks={saved} />} />
      {!hydrated ? (
        <Loading lines={3} />
      ) : !offlineSupported() ? (
        <p className="notice notice-warn">{t('audio.offlineUnsupported')}</p>
      ) : !saved.length ? (
        <Empty>{t('audio.noDownloads')}</Empty>
      ) : (
        <div className="stack">
          <p className="muted small">{t('audio.storageUsed', { size: fileSize(total) })}</p>
          <section className="card">
            <TrackList tracks={saved} />
          </section>
        </div>
      )}
    </div>
  );
}
