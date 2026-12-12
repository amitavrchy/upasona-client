'use client';

import { useEffect } from 'react';

/**
 * Registers /sw.js in production builds. In development it is skipped (and any old worker
 * removed) so hot reload never serves stale chunks; set localStorage "upasona-sw-dev" = "1"
 * to test it with `next dev`.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    let enabled = process.env.NODE_ENV === 'production';
    try {
      enabled ||= localStorage.getItem('upasona-sw-dev') === '1';
    } catch {
      // keep default
    }
    if (!enabled) {
      void navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => void r.unregister()));
      return;
    }
    navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(() => undefined);
  }, []);
  return null;
}

export function clearCachedPages() {
  navigator.serviceWorker?.controller?.postMessage('CLEAR_PAGES');
}
