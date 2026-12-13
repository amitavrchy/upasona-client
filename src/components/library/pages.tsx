'use client';

import Link from 'next/link';
import { useDeferredValue, useState } from 'react';
import { pick } from '@/lib/i18n';
import { fileSize, type Book } from '@/lib/library';
import { Icon } from '../icons';
import { useFormat, useLocale, useT } from '../locale-provider';
import { useSession } from '../session';
import { Empty, ErrorState, Loading, PageHeader, useHydrated } from '../ui';
import { useBook, useBookmarks, useBooks, useCategories, usePosition, useRecent } from './data';

export function LibraryHome() {
  const t = useT();
  const locale = useLocale();
  const hydrated = useHydrated();
  const { signedIn } = useSession();
  const cats = useCategories();
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');
  const term = useDeferredValue(q.trim().length >= 2 ? q.trim() : '');
  const books = useBooks({ categoryId: cat, q: term });
  const items = books.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <div className="page">
      <PageHeader title={t('library.title')} subtitle={t('library.subtitle')} back="/learn" />
      <div className="stack-lg">
        {signedIn && hydrated ? <Recent /> : null}
        <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('library.search')} aria-label={t('library.search')} />
        {hydrated && cats.data?.length ? (
          <div className="row chips-scroll" role="group" aria-label={t('library.categories')}>
            <button type="button" className={`chip chip-btn${cat === '' ? ' chip-accent' : ''}`} aria-pressed={cat === ''} onClick={() => setCat('')}>
              {t('library.all')}
            </button>
            {cats.data.map((c) => (
              <button key={c.id} type="button" className={`chip chip-btn${cat === c.id ? ' chip-accent' : ''}`} aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>
                {pick(c.name, locale)} · {c.books}
              </button>
            ))}
          </div>
        ) : null}
        {!hydrated || books.isPending ? (
          <Loading lines={4} />
        ) : books.error ? (
          <ErrorState error={books.error} onRetry={() => void books.refetch()} />
        ) : !items.length ? (
          <Empty>{t('library.empty')}</Empty>
        ) : (
          <>
            <ul className="grid-cards" style={{ listStyle: 'none', padding: 0, margin: 0 }} aria-live="polite">
              {items.map((b) => (
                <li key={b.id}>
                  <BookCard book={b} />
                </li>
              ))}
            </ul>
            {books.hasNextPage ? (
              <button type="button" className="btn" style={{ alignSelf: 'center' }} disabled={books.isFetchingNextPage} onClick={() => void books.fetchNextPage()}>
                {t('common.loadMore')}
              </button>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

function BookCard({ book }: { book: Book }) {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  return (
    <Link href={`/library/books/${book.id}`} className="card card-link book-card">
      <span className="book-cover" aria-hidden="true">
        {book.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={book.coverUrl} alt="" loading="lazy" />
        ) : (
          <Icon name="library" size={28} />
        )}
      </span>
      <span className="stack" style={{ gap: 4, minWidth: 0 }}>
        <strong>{pick(book.title, locale)}</strong>
        {book.author ? <span className="muted small">{book.author}</span> : null}
        <span className="muted tiny">
          {book.pageCount ? t('library.pages', { n: f.number(book.pageCount) }) : ''}
          {book.fileSize ? ` · ${fileSize(book.fileSize)}` : ''}
        </span>
      </span>
    </Link>
  );
}

function Recent() {
  const t = useT();
  const q = useRecent();
  if (!q.data?.length) return null;
  return (
    <section className="stack" aria-labelledby="recent-h">
      <h2 id="recent-h" className="eyebrow">
        {t('library.recent')}
      </h2>
      <ul className="grid-cards" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {q.data.slice(0, 4).map((b) => (
          <li key={b.id}>
            <BookCard book={b} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function BookPage({ id }: { id: string }) {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const hydrated = useHydrated();
  const { signedIn } = useSession();
  const q = useBook(id);
  const cats = useCategories();
  const pos = usePosition(id);
  const marks = useBookmarks(id);
  const cat = cats.data?.find((c) => c.id === q.data?.categoryId);
  return (
    <div className="page">
      <PageHeader title={q.data ? pick(q.data.title, locale) : t('library.title')} subtitle={q.data?.author ?? undefined} back="/library" />
      {!hydrated || q.isPending ? (
        <Loading lines={4} />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <div className="stack-lg">
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            {cat ? <span className="chip">{pick(cat.name, locale)}</span> : null}
            {q.data.pageCount ? <span className="chip">{t('library.pages', { n: f.number(q.data.pageCount) })}</span> : null}
            {q.data.fileSize ? <span className="chip">{fileSize(q.data.fileSize)}</span> : null}
            {q.data.tags.map((x) => (
              <span key={x} className="chip">
                #{x}
              </span>
            ))}
          </div>
          {q.data.description ? <p>{pick(q.data.description, locale)}</p> : null}
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <Link href={`/library/books/${id}/read`} className="btn btn-primary">
              {pos.page && pos.page > 1 ? t('library.continue', { n: f.number(pos.page) }) : t('library.read')}
            </Link>
            <a className="btn" href={q.data.downloadUrl} download>
              {t('library.download')}
            </a>
          </div>
          {signedIn && marks.list.length ? (
            <section className="stack" aria-labelledby="bm-h">
              <h2 id="bm-h" className="eyebrow">
                {t('library.bookmarks')}
              </h2>
              <ul className="list" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                {marks.list.map((b) => (
                  <li key={b.id} className="list-item">
                    <span style={{ flex: 1 }}>
                      {t('library.pageN', { n: f.number(b.page) })}
                      {b.label ? ` · ${b.label}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <p className="muted tiny">
            {q.data.attribution}
            {q.data.license ? ` · ${t('common.license')}: ${q.data.license}` : ''}
            {q.data.sourceUrl ? (
              <>
                {' · '}
                <a href={q.data.sourceUrl} target="_blank" rel="noreferrer">
                  {q.data.sourceName ?? q.data.sourceUrl}
                </a>
              </>
            ) : null}
          </p>
        </div>
      )}
    </div>
  );
}
