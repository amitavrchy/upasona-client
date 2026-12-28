# Upasona web client

Installable PWA (Next.js 16) for Upasona users: daily upasona, pranayam, ashtanga, scripture, Sanskrit,
daily mantra, library, panjika, bhajan, chatbot, names, quiz, kids, temples, pandits, donations,
events, forum and videos. Bangla is the default language (English and Hindi too), with dark mode,
offline pages and a synced outbox for personal data.

## How it works
- `src/app/(app)` pages, `src/app/api` a thin BFF: it keeps tokens in httpOnly cookies and forwards
  allowed calls to the Upasona API (`UPASONA_API_URL`). The browser never talks to the API directly.
- `src/lib` API client (types generated from `upasona-backend/docs/openapi.json`), i18n, sync engine
  (IndexedDB outbox + incremental pull), push, display preferences.
- `public/sw.js` service worker: offline fallback, cached pages, pictures seen before, offline audio/books.

## Run it locally
Needs Node 22, pnpm and the API running with seed data (see `upasona-backend/README.md`).

```bash
cp .env.example .env.local      # UPASONA_API_URL=http://localhost:3000
pnpm install
pnpm dev --port 3002            # http://localhost:3002
```
Sign in with `admin@upasona.local` (or any email) and the dev OTP `123456`.
After API changes run `pnpm gen:api` and commit the generated types.

## Environment
| Name | Required | Purpose |
|---|---|---|
| `UPASONA_API_URL` | yes | API base URL, server side only |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | no | Google sign-in (button hidden when empty); API needs it in `GOOGLE_CLIENT_IDS` |
| `NEXT_PUBLIC_APPLE_CLIENT_ID`, `NEXT_PUBLIC_APPLE_REDIRECT_URI` | no | Sign in with Apple (Services ID); API needs it in `APPLE_CLIENT_IDS` |
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_MESSAGING_SENDER_ID`, `_APP_ID`, `_VAPID_KEY` | no | Web push; API needs `FIREBASE_SERVICE_ACCOUNT` to send |
| `NEXT_PUBLIC_MAP_STYLE_URL` | no | MapLibre style for the temples map (default OpenStreetMap tiles) |

Push only works in a production build (the service worker is registered in production only).

## Checks
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## E2E smoke test
Needs the local API (port 3000, seeded, dev OTP 123456) and a production build:

```bash
pnpm build
pnpm e2e            # starts `next start -p 3002` if nothing is listening there
```

`E2E_BASE_URL` / `E2E_API_URL` point the suite elsewhere. It visits every public and signed-in page,
fails on uncaught/hydration errors, and runs axe (WCAG 2 A/AA, serious+critical) in light, dark and Bangla.

## Deploy
`pnpm build && pnpm start` (or any Node host). Set `UPASONA_API_URL` and the optional keys at build
time (`NEXT_PUBLIC_*` are inlined), serve over HTTPS, and add the site origin to the API's `CORS_ORIGINS`
and `PUBLIC_WEB_URL`.
