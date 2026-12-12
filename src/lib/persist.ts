import type { Query } from '@tanstack/react-query';

/** IndexedDB key for the persisted React Query cache. */
export const PERSIST_KEY = 'upasona-query-cache';
/** Bump when cached response shapes change so stale caches are dropped. */
export const PERSIST_BUSTER = 'v1';
export const PERSIST_MAX_AGE = 7 * 24 * 60 * 60_000;

/**
 * What survives a reload / offline start: successful queries, unless a query opts out with
 * `meta: { persist: false }` (large or sensitive data such as the decrypted journal).
 */
export function shouldPersist(query: Pick<Query, 'state' | 'meta'>) {
  return query.state.status === 'success' && query.meta?.persist !== false;
}
