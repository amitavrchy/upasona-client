'use client';

import Link from 'next/link';
import { useDeferredValue, useState } from 'react';
import { api } from '@/lib/api';
import { pick, type Locale } from '@/lib/i18n';
import { activeFilterCount, EMPTY_FILTERS, nativeName, otherSpellings, scriptFor, type BabyName, type NameFilters, type NamesMeta } from '@/lib/names';
import { useFormat, useLocale, useT } from '../locale-provider';
import { useSession } from '../session';
import { Empty, ErrorState, Loading, PageHeader, RequireAuth, SignInPrompt, useHydrated } from '../ui';
import { useCreateShare, useFavoriteNames, useLetters, useName, useNameFavorites, useNames, useNamesMeta, useSharedList } from './data';

const ulReset = { listStyle: 'none', padding: 0, margin: 0 } as const;

/** Native share sheet, or copy to the clipboard. Returns true when copied. */
async function shareOrCopy(title: string, text: string, url?: string) {
  try {
    if (navigator.share) {
      await navigator.share({ title, text, url });
      return false;
    }
    await navigator.clipboard.writeText(url && !text.includes(url) ? `${text}\n${url}` : text);
    return true;
  } catch {
    return false; // dismissed
  }
}

function useCopied() {
  const [copied, setCopied] = useState(false);
  return [copied, (v: boolean) => {
    setCopied(v);
    if (v) setTimeout(() => setCopied(false), 2000);
  }] as const;
}

function HeartButton({ name }: { name: BabyName }) {
  const t = useT();
  const locale = useLocale();
  const { signedIn } = useSession();
  const fav = useNameFavorites();
  if (!signedIn) return null;
  const on = fav.has(name.id);
  return (
    <button
      type="button"
      className="icon-btn"
      style={on ? { color: 'var(--accent)' } : undefined}
      aria-pressed={on}
      aria-label={`${on ? t('common.unfavorite') : t('common.favorite')}: ${nativeName(name, locale)}`}
      disabled={!fav.ready}
      onClick={() => void fav.toggle(name.id, !on)}
    >
      <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden="true" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.8}>
        <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
      </svg>
    </button>
  );
}

function NameCard({ name }: { name: BabyName }) {
  const t = useT();
  const locale = useLocale();
  return (
    <li className="card name-card">
      <Link href={`/names/${name.id}`} className="name-main">
        <strong className="name-title">{nativeName(name, locale)}</strong>
        <span className="muted tiny">{otherSpellings(name, locale).join(' · ')}</span>
        <span className="small">{pick(name.meaning, locale)}</span>
        <span className="row" style={{ gap: 4 }}>
          <span className={`chip name-g-${name.gender}`}>{t(`names.gender.${name.gender}`)}</span>
          <span className="chip">{t(`names.origin.${name.origin}` as 'names.origin.other')}</span>
        </span>
      </Link>
      <HeartButton name={name} />
    </li>
  );
}

function NameGrid({ names }: { names: BabyName[] }) {
  return (
    <ul className="name-grid" style={ulReset} aria-live="polite">
      {names.map((n) => (
        <NameCard key={n.id} name={n} />
      ))}
    </ul>
  );
}

// ---------- browse ----------

export function NamesHome() {
  const t = useT();
  const locale = useLocale();
  const hydrated = useHydrated();
  const { signedIn } = useSession();
  const meta = useNamesMeta();
  const [f, setF] = useState<NameFilters>({ ...EMPTY_FILTERS, script: scriptFor(locale) });
  const deferred = useDeferredValue(f);
  const q = useNames(deferred);
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];
  const set = (patch: Partial<NameFilters>) => setF((old) => ({ ...old, ...patch }));
  const count = activeFilterCount(f);
  return (
    <div className="page">
      <PageHeader
        title={t('names.title')}
        subtitle={t('names.subtitle')}
        back="/more"
        actions={
          hydrated && signedIn ? (
            <Link href="/names/favorites" className="btn btn-sm">
              {t('common.favorites')}
            </Link>
          ) : null
        }
      />
      <div className="stack-lg">
        <input className="input" type="search" value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder={t('names.search')} aria-label={t('names.search')} />
        {hydrated ? (
          <>
            <Letters f={f} onLetter={(letter) => set({ letter })} onScript={(script) => set({ script, letter: '' })} />
            <Filters f={f} set={set} meta={meta.data} locale={locale} />
          </>
        ) : null}
        {count ? (
          <button type="button" className="btn btn-sm btn-ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setF({ ...EMPTY_FILTERS, script: f.script })}>
            {t('names.clear', { n: count })}
          </button>
        ) : null}
        {!hydrated || q.isPending ? (
          <Loading lines={4} />
        ) : q.error ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : !items.length ? (
          <Empty>{t('names.empty')}</Empty>
        ) : (
          <>
            <NameGrid names={items} />
            {q.hasNextPage ? (
              <button type="button" className="btn" style={{ alignSelf: 'center' }} disabled={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>
                {t('common.loadMore')}
              </button>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

function Letters({ f, onLetter, onScript }: { f: NameFilters; onLetter: (l: string) => void; onScript: (s: NameFilters['script']) => void }) {
  const t = useT();
  const letters = useLetters(f.script);
  return (
    <section className="stack" style={{ gap: 8 }} aria-labelledby="nm-let-h">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2 id="nm-let-h" className="eyebrow">
          {t('names.letter')}
        </h2>
        <fieldset className="segmented" aria-label={t('names.script')}>
          {(['bn', 'deva', 'latin'] as const).map((s) => (
            <label key={s} className="segmented-item">
              <input type="radio" name="nm-script" checked={f.script === s} onChange={() => onScript(s)} />
              <span>{s === 'bn' ? 'অ' : s === 'deva' ? 'अ' : 'A'}</span>
            </label>
          ))}
        </fieldset>
      </div>
      {letters.data?.length ? (
        <div className="row chips-scroll" role="group" aria-label={t('names.letter')}>
          <button type="button" className={`chip chip-btn${!f.letter ? ' chip-accent' : ''}`} aria-pressed={!f.letter} onClick={() => onLetter('')}>
            {t('common.all')}
          </button>
          {letters.data.map((l) => (
            <button key={l.letter} type="button" className={`chip chip-btn${f.letter === l.letter ? ' chip-accent' : ''}`} aria-pressed={f.letter === l.letter} onClick={() => onLetter(l.letter)} aria-label={`${l.letter} (${l.count})`}>
              {l.letter}
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function Filters({ f, set, meta, locale }: { f: NameFilters; set: (p: Partial<NameFilters>) => void; meta?: NamesMeta; locale: Locale }) {
  const t = useT();
  const nak = meta?.nakshatras.find((n) => String(n.number) === f.nakshatra);
  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="name-filters">
        <label className="field">
          <span>{t('names.gender')}</span>
          <select className="select" value={f.gender} onChange={(e) => set({ gender: e.target.value as NameFilters['gender'] })}>
            <option value="">{t('common.all')}</option>
            {(meta?.genders ?? ['boy', 'girl', 'unisex']).map((g) => (
              <option key={g} value={g}>
                {t(`names.gender.${g}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>{t('names.nakshatra')}</span>
          <select className="select" value={f.nakshatra} onChange={(e) => set({ nakshatra: e.target.value })} disabled={!meta}>
            <option value="">{t('common.all')}</option>
            {meta?.nakshatras.map((n) => (
              <option key={n.number} value={n.number}>
                {pick(n.name, locale)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>{t('names.rashi')}</span>
          <select className="select" value={f.rashi} onChange={(e) => set({ rashi: e.target.value })} disabled={!meta}>
            <option value="">{t('common.all')}</option>
            {meta?.rashis.map((n) => (
              <option key={n.number} value={n.number}>
                {pick(n.name, locale)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>{t('names.origin')}</span>
          <select className="select" value={f.origin} onChange={(e) => set({ origin: e.target.value })}>
            <option value="">{t('common.all')}</option>
            {(meta?.origins ?? []).map((o) => (
              <option key={o} value={o}>
                {t(`names.origin.${o}` as 'names.origin.other')}
              </option>
            ))}
          </select>
        </label>
      </div>
      {nak?.syllables.length ? <p className="hint">{t('names.syllables', { list: nak.syllables.join(', ') })}</p> : null}
    </div>
  );
}

// ---------- detail ----------

export function NameDetail({ id }: { id: string }) {
  const t = useT();
  const locale = useLocale();
  const hydrated = useHydrated();
  const q = useName(id);
  const meta = useNamesMeta();
  const [copied, setCopied] = useCopied();
  const n = hydrated ? q.data : undefined;
  const share = async () => {
    if (!n) return;
    const s = await api<{ url: string; text: string }>(`/names/${n.id}/share`, { query: { locale } }).catch(() => null);
    const url = s?.url ?? `${location.origin}/names/${n.id}`;
    setCopied(await shareOrCopy(nativeName(n, locale), s?.text ?? `${nativeName(n, locale)}: ${pick(n.meaning, locale)}`, url));
  };
  return (
    <div className="page">
      <PageHeader title={n ? nativeName(n, locale) : t('names.title')} back="/names" />
      {!hydrated || q.isPending ? (
        <Loading lines={4} />
      ) : q.error || !n ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <div className="stack-lg">
          <section className="card stack">
            <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
              <div className="stack" style={{ gap: 2 }}>
                <span className="name-big">{nativeName(n, locale)}</span>
                <span className="muted">{otherSpellings(n, locale).join(' · ')}</span>
              </div>
              <HeartButton name={n} />
            </div>
            <dl className="pj-facts">
              <div>
                <dt>{t('names.meaning')}</dt>
                <dd>{pick(n.meaning, locale)}</dd>
              </div>
              <div>
                <dt>{t('names.gender')}</dt>
                <dd>{t(`names.gender.${n.gender}`)}</dd>
              </div>
              <div>
                <dt>{t('names.origin')}</dt>
                <dd>{t(`names.origin.${n.origin}` as 'names.origin.other')}</dd>
              </div>
              {n.nakshatras.length ? (
                <div>
                  <dt>{t('names.nakshatra')}</dt>
                  <dd>{n.nakshatras.map((x) => pick(meta.data?.nakshatras.find((m) => m.number === x)?.name, locale) || x).join(', ')}</dd>
                </div>
              ) : null}
              {n.rashis.length ? (
                <div>
                  <dt>{t('names.rashi')}</dt>
                  <dd>{n.rashis.map((x) => pick(meta.data?.rashis.find((m) => m.number === x)?.name, locale) || x).join(', ')}</dd>
                </div>
              ) : null}
            </dl>
            <div className="row">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => void share()}>
                {t('common.share')}
              </button>
              {copied ? (
                <span role="status" className="muted small">
                  {t('common.copied')}
                </span>
              ) : null}
            </div>
          </section>
          <p className="muted tiny">
            {n.sourceName ? `${t('common.source')}: ${n.sourceName}. ` : ''}
            {n.license ? `${t('common.license')}: ${n.license}. ` : ''}
            {n.attribution}
          </p>
        </div>
      )}
    </div>
  );
}

// ---------- favorites + share list ----------

export function NameFavoritesPage() {
  const t = useT();
  return (
    <div className="page">
      <PageHeader title={t('common.favorites')} subtitle={t('names.title')} back="/names" />
      <RequireAuth>
        <Favorites />
      </RequireAuth>
    </div>
  );
}

function Favorites() {
  const t = useT();
  const fav = useNameFavorites();
  const q = useFavoriteNames(fav.ids);
  const create = useCreateShare();
  const [title, setTitle] = useState('');
  const [copied, setCopied] = useCopied();
  if (!fav.ready || q.isPending) return <Loading lines={4} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  const names = q.data ?? [];
  if (!names.length) return <Empty>{t('names.noFavorites')}</Empty>;
  const shareList = async () => {
    const res = await create.mutateAsync({ title: title.trim() || undefined, nameIds: names.map((n) => n.id) });
    setCopied(await shareOrCopy(title.trim() || t('names.shared'), title.trim() || t('names.shared'), res.url));
  };
  return (
    <div className="stack-lg">
      <form
        className="card stack"
        onSubmit={(e) => {
          e.preventDefault();
          void shareList().catch(() => undefined);
        }}
      >
        <label className="field">
          <span>{t('names.listTitle')}</span>
          <input className="input" value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} placeholder={t('common.optional')} />
        </label>
        <div className="row">
          <button type="submit" className="btn btn-primary btn-sm" disabled={create.isPending}>
            {t('names.shareList')}
          </button>
          {copied ? (
            <span role="status" className="muted small">
              {t('common.copied')}
            </span>
          ) : null}
          {create.data && !copied ? (
            <a href={create.data.url} className="small" style={{ wordBreak: 'break-all' }}>
              {create.data.url}
            </a>
          ) : null}
        </div>
        {create.error ? <ErrorState error={create.error} /> : null}
      </form>
      <NameGrid names={names} />
    </div>
  );
}

export function SharedNamesPage({ token }: { token: string }) {
  const t = useT();
  const f = useFormat();
  const { signedIn } = useSession();
  const hydrated = useHydrated();
  const q = useSharedList(token);
  return (
    <div className="page">
      <PageHeader title={(hydrated && q.data?.title) || t('names.shared')} subtitle={t('names.title')} back="/names" />
      {!hydrated || q.isPending ? (
        <Loading lines={4} />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : !q.data.names.length ? (
        <Empty>{t('names.empty')}</Empty>
      ) : (
        <div className="stack-lg">
          <p className="muted small">{t('names.sharedCount', { n: q.data.names.length, date: f.date(q.data.createdAt) })}</p>
          <NameGrid names={q.data.names} />
          {hydrated && !signedIn ? <SignInPrompt message="names.signInToSave" /> : null}
        </div>
      )}
    </div>
  );
}
