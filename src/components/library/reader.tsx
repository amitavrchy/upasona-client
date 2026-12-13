'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { pick } from '@/lib/i18n';
import { clampPage, fitScale, stepZoom } from '@/lib/library';
import { useFormat, useLocale, useT } from '../locale-provider';
import { useSession } from '../session';
import { ErrorState, Loading } from '../ui';
import { useBook, useBookmarks, useBookSearch, usePosition } from './data';

async function loadPdf(url: string) {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
  return pdfjs.getDocument({ url });
}

/** Full-screen PDF reader: page/zoom controls, resume position, bookmarks and in-book search. */
export function Reader({ id }: { id: string }) {
  const t = useT();
  const locale = useLocale();
  const book = useBook(id);
  const pos = usePosition(id);
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [page, setPage] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);
  const pdfUrl = book.data?.pdfUrl;

  useEffect(() => {
    if (!pdfUrl) return;
    let live = true;
    let task: Awaited<ReturnType<typeof loadPdf>> | null = null;
    void loadPdf(pdfUrl).then((t) => {
      task = t;
      if (!live) return void t.destroy();
      t.promise.then(
        (d) => live && setDoc(d),
        (e: unknown) => live && setError(e),
      );
    }, setError);
    return () => {
      live = false;
      void (task as { destroy(): Promise<void> } | null)?.destroy();
    };
    // The signed URL changes on refetch; the document itself does not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!pdfUrl, id]);

  // Resume where the reader left off, once both the document and the saved position are known.
  if (doc && pos.ready && page === null) {
    setPage(clampPage(pos.page ?? 1, doc.numPages));
    if (pos.zoom) setZoom(pos.zoom);
  }

  const { save } = pos;
  useEffect(() => {
    if (page === null) return;
    const h = setTimeout(() => void save(page, zoom), 1200);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, zoom]);

  const title = book.data ? pick(book.data.title, locale) : '';
  return (
    <div className="reader">
      <header className="reader-bar row">
        <Link href={`/library/books/${id}`} className="icon-btn" aria-label={t('common.back')}>
          ‹
        </Link>
        <strong className="reader-title">{title}</strong>
      </header>
      {book.error || error ? (
        <div className="page">
          <ErrorState error={book.error ?? error} onRetry={() => (setError(null), void book.refetch())} />
        </div>
      ) : !doc || page === null ? (
        <div className="page">
          <Loading lines={6} label={t('library.opening')} />
        </div>
      ) : (
        <ReaderBody id={id} doc={doc} page={page} setPage={setPage} zoom={zoom} setZoom={setZoom} downloadUrl={book.data?.downloadUrl} />
      )}
    </div>
  );
}

function ReaderBody({ id, doc, page, setPage, zoom, setZoom, downloadUrl }: { id: string; doc: PDFDocumentProxy; page: number; setPage: (n: number) => void; zoom: number; setZoom: (z: number) => void; downloadUrl?: string }) {
  const t = useT();
  const f = useFormat();
  const { signedIn } = useSession();
  const canvas = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [panel, setPanel] = useState<'none' | 'marks' | 'search'>('none');
  const [rendering, setRendering] = useState(false);
  const [night, setNight] = useState(false);
  const bookmarks = useBookmarks(id);
  const here = bookmarks.list.find((b) => b.page === page);
  const total = doc.numPages;

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e!.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!width || !canvas.current) return;
    let task: { cancel(): void; promise: Promise<void> } | null = null;
    let live = true;
    setRendering(true);
    void doc.getPage(page).then((p) => {
      if (!live || !canvas.current) return;
      const base = p.getViewport({ scale: 1 });
      const dpr = window.devicePixelRatio || 1;
      const vp = p.getViewport({ scale: fitScale(base.width, width, zoom) });
      const c = canvas.current;
      c.width = Math.floor(vp.width * dpr);
      c.height = Math.floor(vp.height * dpr);
      c.style.width = `${Math.floor(vp.width)}px`;
      c.style.height = `${Math.floor(vp.height)}px`;
      task = p.render({ canvas: c, viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined });
      task.promise.then(
        () => live && setRendering(false),
        () => undefined,
      );
    });
    return () => {
      live = false;
      task?.cancel();
    };
  }, [doc, page, zoom, width]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea')) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') setPage(clampPage(page + 1, total));
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') setPage(clampPage(page - 1, total));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [page, total, setPage]);

  return (
    <>
      <div className="reader-tools row" role="toolbar" aria-label={t('library.tools')}>
        <button type="button" className="btn btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label={t('library.prevPage')}>
          ‹
        </button>
        <label className="row small" style={{ gap: 4 }}>
          <input
            key={page}
            className="input page-input"
            inputMode="numeric"
            defaultValue={page}
            aria-label={t('library.page', { n: page, total })}
            onKeyDown={(e) => e.key === 'Enter' && setPage(clampPage(Number((e.target as HTMLInputElement).value), total))}
            onBlur={(e) => setPage(clampPage(Number(e.target.value), total))}
          />
          <span aria-hidden="true">/ {f.number(total)}</span>
        </label>
        <button type="button" className="btn btn-sm" disabled={page >= total} onClick={() => setPage(page + 1)} aria-label={t('library.nextPage')}>
          ›
        </button>
        <span className="row" style={{ gap: 4, marginInlineStart: 'auto' }}>
          <button type="button" className="btn btn-sm" onClick={() => setZoom(stepZoom(zoom, -1))} aria-label={t('library.zoomOut')}>
            −
          </button>
          <span className="small" aria-live="polite" style={{ minWidth: '3.5em', textAlign: 'center' }}>
            {f.number(Math.round(zoom * 100))}%
          </span>
          <button type="button" className="btn btn-sm" onClick={() => setZoom(stepZoom(zoom, 1))} aria-label={t('library.zoomIn')}>
            +
          </button>
        </span>
      </div>
      <div className="reader-tools row" style={{ paddingTop: 0 }}>
        {signedIn ? (
          <button type="button" className="btn btn-sm" aria-pressed={!!here} onClick={() => void (here ? bookmarks.remove(here.id) : bookmarks.add(page, null))}>
            {here ? `★ ${t('library.bookmarked')}` : `☆ ${t('library.bookmarkPage')}`}
          </button>
        ) : null}
        <button type="button" className="btn btn-sm" aria-expanded={panel === 'marks'} onClick={() => setPanel(panel === 'marks' ? 'none' : 'marks')}>
          {t('library.bookmarks')} ({f.number(bookmarks.list.length)})
        </button>
        <button type="button" className="btn btn-sm" aria-expanded={panel === 'search'} onClick={() => setPanel(panel === 'search' ? 'none' : 'search')}>
          {t('library.searchInBook')}
        </button>
        <button type="button" className="btn btn-sm" aria-pressed={night} onClick={() => setNight(!night)}>
          {t('library.night')}
        </button>
        {downloadUrl ? (
          <a className="btn btn-sm" href={downloadUrl} download>
            {t('library.download')}
          </a>
        ) : null}
      </div>
      {panel === 'marks' ? (
        <div className="reader-panel">
          {!bookmarks.list.length ? (
            <p className="muted small">{signedIn ? t('library.noBookmarks') : t('library.signInBookmarks')}</p>
          ) : (
            <ul className="list" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {bookmarks.list.map((b) => (
                <li key={b.id} className="list-item">
                  <button type="button" className="btn btn-ghost btn-sm" style={{ flex: 1, justifyContent: 'flex-start' }} onClick={() => (setPage(b.page), setPanel('none'))}>
                    {t('library.pageN', { n: f.number(b.page) })}
                    {b.label ? ` · ${b.label}` : ''}
                  </button>
                  <button type="button" className="icon-btn" aria-label={t('library.removeBookmark', { n: b.page })} onClick={() => void bookmarks.remove(b.id)}>
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : panel === 'search' ? (
        <SearchPanel id={id} onPick={(n) => (setPage(clampPage(n, total)), setPanel('none'))} />
      ) : null}
      <div ref={wrap} className={`reader-canvas${night ? ' reader-night' : ''}`} aria-busy={rendering}>
        <canvas ref={canvas} role="img" aria-label={t('library.pageN', { n: f.number(page) })} />
      </div>
    </>
  );
}

function SearchPanel({ id, onPick }: { id: string; onPick: (page: number) => void }) {
  const t = useT();
  const f = useFormat();
  const [q, setQ] = useState('');
  const res = useBookSearch(id, q);
  return (
    <div className="reader-panel stack" role="search">
      <input className="input" type="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('library.searchInBook')} aria-label={t('library.searchInBook')} />
      {q.trim().length < 2 ? null : res.isPending ? (
        <Loading lines={2} />
      ) : res.error ? (
        <ErrorState error={res.error} />
      ) : !res.data.results.length ? (
        <p className="muted small">{t('library.noResults')}</p>
      ) : (
        <ul className="list" style={{ listStyle: 'none', padding: 0, margin: 0 }} aria-live="polite">
          {res.data.results.map((r, i) => (
            <li key={i}>
              <button type="button" className="list-item" onClick={() => onPick(r.page)}>
                <span className="chip chip-accent" style={{ flex: 'none' }}>
                  {f.number(r.page)}
                </span>
                <span className="small">{r.snippet}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
