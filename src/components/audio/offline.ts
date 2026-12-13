'use client';

import { useSyncExternalStore } from 'react';
import type { QueueItem } from '@/lib/audio';

/** Tracks saved for offline listening: audio bytes in the Cache API, an index in localStorage. */
const CACHE = 'upasona-media';
const INDEX_KEY = 'upasona-audio-offline';
const EVENT = 'upasona-audio-offline';
export type SavedTrack = QueueItem & { savedAt: string; bytes: number };

const keyFor = (id: string) => `/offline/audio/${id}`;
export const offlineSupported = () => typeof window !== 'undefined' && 'caches' in window;

function readRaw() {
  try {
    return localStorage.getItem(INDEX_KEY) ?? '[]';
  } catch {
    return '[]';
  }
}
let lastRaw = '';
let lastList: SavedTrack[] = [];
function readIndex(): SavedTrack[] {
  const raw = readRaw();
  if (raw !== lastRaw) {
    lastRaw = raw;
    try {
      const v = JSON.parse(raw) as unknown;
      lastList = Array.isArray(v) ? (v as SavedTrack[]) : [];
    } catch {
      lastList = [];
    }
  }
  return lastList;
}
function writeIndex(list: SavedTrack[]) {
  try {
    localStorage.setItem(INDEX_KEY, JSON.stringify(list));
  } catch {
    /* quota or private mode */
  }
  window.dispatchEvent(new Event(EVENT));
}
const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener('storage', cb);
  };
};
const EMPTY: SavedTrack[] = [];

export function useSavedTracks() {
  return useSyncExternalStore(subscribe, readIndex, () => EMPTY);
}

export async function saveTrack(item: QueueItem, downloadUrl: string) {
  const res = await fetch(downloadUrl);
  if (!res.ok) throw new Error(`Download failed (${res.status})`);
  const blob = await res.blob();
  const cache = await caches.open(CACHE);
  await cache.put(
    keyFor(item.id),
    new Response(blob, {
      headers: {
        'Content-Type': blob.type || 'audio/mpeg',
        'Content-Length': String(blob.size),
      },
    }),
  );
  writeIndex([...readIndex().filter((t) => t.id !== item.id), { ...item, savedAt: new Date().toISOString(), bytes: blob.size }]);
}

export async function removeTrack(id: string) {
  if (offlineSupported()) await (await caches.open(CACHE)).delete(keyFor(id));
  writeIndex(readIndex().filter((t) => t.id !== id));
}

/** A blob: URL for a saved track (caller revokes it), or null when not saved. */
export async function offlineUrl(id: string): Promise<string | null> {
  if (!offlineSupported() || !readIndex().some((t) => t.id === id)) return null;
  const hit = await (await caches.open(CACHE)).match(keyFor(id));
  if (!hit) {
    // The browser evicted it: drop it from the index.
    writeIndex(readIndex().filter((t) => t.id !== id));
    return null;
  }
  return URL.createObjectURL(await hit.blob());
}
