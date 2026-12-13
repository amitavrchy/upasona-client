// Library (F7): API shapes and pure helpers (unit-tested).
import type { LocalizedText } from './i18n';

type L = Partial<LocalizedText>;
export type Category = { id: string; slug: string; name: L; description: L | null; books: number };
export type Book = {
  id: string;
  slug: string;
  title: L;
  author: string | null;
  description: L | null;
  categoryId: string | null;
  tags: string[];
  language: string;
  pageCount: number | null;
  fileSize: number | null;
  coverUrl: string | null;
  license?: string | null;
  attribution?: string | null;
  sourceName?: string | null;
  sourceUrl?: string | null;
};
export type BookDetail = Book & { pdfUrl: string; downloadUrl: string };
export type BookPage = { items: Book[]; nextCursor: string | null };
export type SearchResult = { query: string; results: { page: number; snippet: string }[] };
export type PositionRecord = { id: string; bookId: string; page: number; zoom: number; clientUpdatedAt?: string };
export type BookmarkRecord = { id: string; bookId: string; page: number; label: string | null; deleted?: boolean; clientUpdatedAt?: string };

export const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3] as const;

export const clampPage = (page: number, total: number) => Math.min(Math.max(1, Math.round(page) || 1), Math.max(1, total));

/** Next zoom step up (+1) or down (-1) from the current zoom. */
export function stepZoom(zoom: number, dir: 1 | -1) {
  if (dir > 0) return ZOOMS.find((z) => z > zoom + 1e-6) ?? ZOOMS[ZOOMS.length - 1]!;
  return [...ZOOMS].reverse().find((z) => z < zoom - 1e-6) ?? ZOOMS[0]!;
}

/** A book's live bookmarks, by page. */
export const bookmarksFor = (records: BookmarkRecord[], bookId: string) =>
  records.filter((r) => r.bookId === bookId && !r.deleted).sort((a, b) => a.page - b.page);

/** Human file size (KB/MB). */
export function fileSize(bytes: number | null | undefined) {
  if (!bytes) return '';
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Render width for a page: fit the container at zoom 1, capped for very wide screens. */
export const fitScale = (pageWidth: number, containerWidth: number, zoom: number) => (Math.min(containerWidth, 900) / pageWidth) * zoom;
