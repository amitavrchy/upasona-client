/* Daily Vedic Life service worker: offline shell, static asset cache and the offline fallback page.
 * API responses are never cached here (they carry account data); React Query keeps the last
 * good data in IndexedDB instead. Audio and books saved for offline live in the
 * "upasona-media" cache, written by the app and served from here. Pictures already seen are
 * kept too and shown again when there is no internet. */
const VERSION = 'v2';
const SHELL = `upasona-shell-${VERSION}`;
const STATIC = `upasona-static-${VERSION}`;
const PAGES = `upasona-pages-${VERSION}`;
const IMAGES = `upasona-images-${VERSION}`;
const MEDIA = 'upasona-media';
const OFFLINE_URL = '/offline';
const PRECACHE = [OFFLINE_URL, '/manifest.webmanifest', '/icons/icon-192.png', '/icons/badge-96.png'];
const MAX_PAGES = 60;
const MAX_IMAGES = 150;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL);
      await cache.addAll(PRECACHE);
      // Also keep the scripts and styles the offline page needs.
      try {
        const html = await (await cache.match(OFFLINE_URL)).text();
        const assets = [...new Set(html.match(/\/_next\/static\/[^"'\s)]+/g) || [])];
        await cache.addAll(assets);
      } catch {
        // The fallback still renders as plain HTML.
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([SHELL, STATIC, PAGES, IMAGES, MEDIA]);
      for (const key of await caches.keys()) if (!keep.has(key)) await caches.delete(key);
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
      await self.clients.claim();
    })(),
  );
});

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

/** Pages: network first, then the copy from the last visit, then the offline page. */
async function handleNavigation(event) {
  const req = event.request;
  try {
    const preloaded = await event.preloadResponse;
    const res = preloaded || (await fetch(req));
    if (res.ok && res.type === 'basic') {
      const copy = res.clone();
      event.waitUntil(caches.open(PAGES).then((c) => c.put(new URL(req.url).pathname, copy)).then(() => trim(PAGES, MAX_PAGES)));
    }
    return res;
  } catch {
    const cached = (await caches.match(new URL(req.url).pathname, { cacheName: PAGES })) || (await caches.match(OFFLINE_URL, { cacheName: SHELL }));
    return cached || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
}

/** Hashed build assets never change: cache first. */
async function handleStatic(req) {
  const cached = await caches.match(req);
  if (cached) return cached;
  const res = await fetch(req);
  if (res.ok) {
    const copy = res.clone();
    caches.open(STATIC).then((c) => c.put(req, copy));
  }
  return res;
}

/** The picture's address without its short-lived signature, so a new link finds the same copy. */
function imageKey(url) {
  return /[?&](x-amz-|x-goog-|signature|expires|token|sig)/i.test(url.search) ? url.origin + url.pathname : url.href;
}

/** Pictures: network first (the browser's own cache answers when it can), then the copy seen before. */
async function handleImage(event, url) {
  const key = imageKey(url);
  try {
    const res = await fetch(event.request);
    // Pictures from the file store are "opaque": their status cannot be read here.
    if (res.ok || res.type === 'opaque') {
      const copy = res.clone();
      event.waitUntil(
        caches
          .open(IMAGES)
          .then((c) => c.put(key, copy))
          .then(() => trim(IMAGES, MAX_IMAGES))
          .catch(() => undefined),
      );
    }
    return res;
  } catch (err) {
    const saved = await caches.match(key, { cacheName: IMAGES });
    if (saved) return saved;
    throw err;
  }
}

/** Map tiles (/z/x/y.png) are left out: a map would push every other picture out. */
const isMapTile = (url) => /\/\d+\/\d+\/\d+(@\dx)?\.(png|jpe?g|webp)$/i.test(url.pathname);

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Media saved for offline (any origin): serve the saved copy first.
  if (req.destination === 'audio' || req.destination === 'video' || url.searchParams.has('offline')) {
    event.respondWith(caches.match(req, { cacheName: MEDIA, ignoreSearch: false }).then((hit) => hit || fetch(req)));
    return;
  }
  const own = url.origin === self.location.origin;
  if (req.destination === 'image' && /^https?:$/.test(url.protocol) && !isMapTile(url) && !(own && /^\/(api|icons|_next)\//.test(url.pathname))) {
    event.respondWith(handleImage(event, url));
    return;
  }
  if (!own) return;
  if (url.pathname.startsWith('/api/')) return;

  if (req.mode === 'navigate') {
    event.respondWith(handleNavigation(event));
    return;
  }
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/') || url.pathname.startsWith('/__nextjs_font/')) {
    event.respondWith(handleStatic(req));
  }
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
  // Sign-out: forget cached pages and pictures from the previous session.
  if (event.data === 'CLEAR_PAGES') event.waitUntil(Promise.all([caches.delete(PAGES), caches.delete(IMAGES)]));
});

// ---- Push notifications (FCM web push; no Firebase code needed in the worker) ------------

/** Same rules as deepLinkToPath in src/lib/push.ts. */
function deepLinkToPath(link) {
  if (!link) return '/inbox';
  if (link.startsWith('/') && !link.startsWith('//')) return link;
  const app = /^upasona:\/\/(.*)$/i.exec(link);
  if (app) return '/' + app[1].replace(/^\/+/, '');
  try {
    const u = new URL(link);
    if (u.origin === self.location.origin) return u.pathname + u.search + u.hash;
  } catch {
    // not a URL
  }
  return '/inbox';
}

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { notification: { body: event.data ? event.data.text() : '' } };
  }
  const n = payload.notification || {};
  const data = payload.data || {};
  const title = n.title || data.title || 'Daily Vedic Life';
  event.waitUntil(
    (async () => {
      // Tell open tabs so the inbox badge refreshes.
      for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage({ type: 'PUSH_RECEIVED' });
      await self.registration.showNotification(title, {
        body: n.body || data.body || '',
        icon: '/icons/icon-192.png',
        badge: '/icons/badge-96.png',
        tag: payload.fcmMessageId || undefined,
        data: { path: deepLinkToPath(data.deepLink || (payload.fcmOptions && payload.fcmOptions.link)) },
      });
    })(),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const path = (event.notification.data && event.notification.data.path) || '/inbox';
  event.waitUntil(
    (async () => {
      const url = new URL(path, self.location.origin).href;
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const w of windows) {
        if (new URL(w.url).origin === self.location.origin && 'focus' in w) {
          await w.focus();
          if ('navigate' in w) await w.navigate(url).catch(() => undefined);
          return;
        }
      }
      await self.clients.openWindow(url);
    })(),
  );
});
