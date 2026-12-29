'use client';

import { useEffect, useRef, useState } from 'react';
import { socialProviders } from '@/lib/auth';
import { useLocale, useT } from './locale-provider';

/**
 * Google and Apple sign-in. Each button appears only when its public client ID is explicitly
 * configured (NEXT_PUBLIC_GOOGLE_CLIENT_ID, NEXT_PUBLIC_APPLE_CLIENT_ID); otherwise nothing
 * renders and the email code is the only sign-in.
 * The provider's ID token goes to the BFF, which verifies it with the API and opens the session.
 */
const PROVIDERS = socialProviders({ google: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID, apple: process.env.NEXT_PUBLIC_APPLE_CLIENT_ID });
const GOOGLE_ID = PROVIDERS.google ?? '';
const APPLE_ID = PROVIDERS.apple ?? '';
const APPLE_REDIRECT = process.env.NEXT_PUBLIC_APPLE_REDIRECT_URI ?? '';

type GoogleId = {
  accounts: {
    id: {
      initialize: (o: { client_id: string; callback: (r: { credential?: string }) => void; ux_mode?: string; use_fedcm_for_prompt?: boolean }) => void;
      renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
    };
  };
};
type AppleId = {
  auth: {
    init: (o: { clientId: string; scope: string; redirectURI: string; usePopup: boolean }) => void;
    signIn: () => Promise<{ authorization: { id_token: string }; user?: { name?: { firstName?: string; lastName?: string } } }>;
  };
};

const loaded = new Map<string, Promise<void>>();
function loadScript(src: string) {
  if (!loaded.has(src)) {
    loaded.set(
      src,
      new Promise<void>((resolve, reject) => {
        const s = document.createElement('script');
        s.src = src;
        s.async = true;
        s.onload = () => resolve();
        s.onerror = () => {
          loaded.delete(src);
          reject(new Error(`Could not load ${src}`));
        };
        document.head.appendChild(s);
      }),
    );
  }
  return loaded.get(src)!;
}

async function exchange(provider: 'google' | 'apple', idToken: string, name?: string) {
  const res = await fetch(`/api/auth/${provider}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken, ...(name ? { name } : {}) }) });
  const data = (await res.json().catch(() => ({}))) as { isNewUser?: boolean; message?: string };
  if (!res.ok) throw new Error(data.message || `Sign-in failed (${res.status})`);
  return data;
}

export function SocialSignIn({ onSignedIn, onError }: { onSignedIn: (isNewUser?: boolean) => void; onError: (message?: string) => void }) {
  const t = useT();
  const locale = useLocale();
  const googleRef = useRef<HTMLDivElement>(null);
  const [appleBusy, setAppleBusy] = useState(false);
  const handlers = useRef({ onSignedIn, onError });
  useEffect(() => {
    handlers.current = { onSignedIn, onError };
  });

  useEffect(() => {
    if (!GOOGLE_ID || !googleRef.current) return;
    let cancelled = false;
    loadScript('https://accounts.google.com/gsi/client')
      .then(() => {
        const google = (window as unknown as { google?: GoogleId }).google;
        if (cancelled || !google || !googleRef.current) return;
        google.accounts.id.initialize({
          client_id: GOOGLE_ID,
          callback: (r) => {
            if (!r.credential) return handlers.current.onError();
            exchange('google', r.credential).then(
              (d) => handlers.current.onSignedIn(d.isNewUser),
              () => handlers.current.onError(),
            );
          },
        });
        const dark = document.documentElement.getAttribute('data-theme') === 'dark';
        google.accounts.id.renderButton(googleRef.current, { theme: dark ? 'filled_black' : 'outline', size: 'large', shape: 'pill', text: 'continue_with', width: Math.min(360, googleRef.current.clientWidth || 320), locale });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [locale]);

  async function apple() {
    setAppleBusy(true);
    try {
      await loadScript('https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js');
      const AppleID = (window as unknown as { AppleID?: AppleId }).AppleID;
      if (!AppleID) throw new Error('Apple sign-in unavailable');
      AppleID.auth.init({ clientId: APPLE_ID, scope: 'name email', redirectURI: APPLE_REDIRECT || `${window.location.origin}/login`, usePopup: true });
      const r = await AppleID.auth.signIn();
      const n = r.user?.name;
      const name = [n?.firstName, n?.lastName].filter(Boolean).join(' ') || undefined;
      const d = await exchange('apple', r.authorization.id_token, name);
      onSignedIn(d.isNewUser);
    } catch (e) {
      // Closing the popup is not an error worth showing.
      if (!String((e as { error?: string })?.error ?? '').includes('popup_closed')) onError();
    } finally {
      setAppleBusy(false);
    }
  }

  if (!GOOGLE_ID && !APPLE_ID) return null;
  return (
    <div className="stack">
      <div className="divider">{t('auth.or')}</div>
      {GOOGLE_ID ? <div ref={googleRef} style={{ display: 'flex', justifyContent: 'center', minHeight: 44 }} aria-label={t('auth.google')} /> : null}
      {APPLE_ID ? (
        <button type="button" className="btn btn-block" onClick={() => void apple()} disabled={appleBusy}>
          <span aria-hidden="true"></span> {t('auth.apple')}
        </button>
      ) : null}
    </div>
  );
}
