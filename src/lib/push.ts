// Web push helpers (pure parts unit-tested). Firebase is only loaded when keys are configured.

export type FirebaseWebConfig = {
  apiKey: string;
  authDomain?: string;
  projectId: string;
  messagingSenderId: string;
  appId: string;
  vapidKey: string;
};

type Env = Record<string, string | undefined>;

/**
 * Firebase web config from NEXT_PUBLIC_FIREBASE_* values, or null when anything needed is missing
 * (push is then reported as "not configured" and nothing Firebase-related is loaded).
 */
export function firebaseConfigFrom(env: Env): FirebaseWebConfig | null {
  const c = {
    apiKey: env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim(),
    authDomain: env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() || undefined,
    projectId: env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim(),
    messagingSenderId: env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim(),
    appId: env.NEXT_PUBLIC_FIREBASE_APP_ID?.trim(),
    vapidKey: env.NEXT_PUBLIC_FIREBASE_VAPID_KEY?.trim(),
  };
  if (!c.apiKey || !c.projectId || !c.messagingSenderId || !c.appId || !c.vapidKey) return null;
  return c as FirebaseWebConfig;
}

// Next.js inlines NEXT_PUBLIC_* only for literal property reads, so list them explicitly.
export const FIREBASE_CONFIG = firebaseConfigFrom({
  NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  NEXT_PUBLIC_FIREBASE_VAPID_KEY: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
});

export type PushState = 'not-configured' | 'unsupported' | 'blocked' | 'off' | 'on';

/** What the settings screen shows, from config, browser support, permission and a saved token. */
export function pushState(opts: { configured: boolean; supported: boolean; permission: NotificationPermission | null; hasToken: boolean }): PushState {
  if (!opts.configured) return 'not-configured';
  if (!opts.supported || !opts.permission) return 'unsupported';
  if (opts.permission === 'denied') return 'blocked';
  return opts.permission === 'granted' && opts.hasToken ? 'on' : 'off';
}

/**
 * In-app path for a campaign deep link: "/x", "upasona://x" and same-site https links are
 * allowed; anything else opens the inbox. Kept in step with public/sw.js.
 */
export function deepLinkToPath(link: string | undefined | null, origin: string): string {
  if (!link) return '/inbox';
  if (link.startsWith('/') && !link.startsWith('//')) return link;
  const app = /^upasona:\/\/(.*)$/i.exec(link);
  if (app) return `/${app[1]!.replace(/^\/+/, '')}`;
  try {
    const u = new URL(link);
    if (u.origin === origin) return `${u.pathname}${u.search}${u.hash}`;
  } catch {
    // not a URL
  }
  return '/inbox';
}

export const PUSH_TOKEN_KEY = 'upasona-push-token';
