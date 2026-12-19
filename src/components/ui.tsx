'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense, useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { ApiError } from '@/lib/api';
import { isPremiumRequired } from '@/lib/premium';
import type { MessageKey } from '@/lib/i18n';
import { Icon } from './icons';
import { PremiumLocked } from './premium';
import { useT } from './locale-provider';
import { useSession } from './session';

const noopSubscribe = () => () => undefined;

/**
 * False while React hydrates server HTML, true afterwards. Page segments can hydrate after the
 * persisted query cache was restored, so anything that renders cached data must wait for this
 * to match the server's loading state.
 */
export function useHydrated() {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

export function PageHeader({ title, subtitle, back, actions }: { title: ReactNode; subtitle?: ReactNode; back?: string; actions?: ReactNode }) {
  const t = useT();
  return (
    <header className="page-head">
      <div className="row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap' }}>
        {back ? (
          <Link href={back} className="icon-btn" aria-label={t('common.back')} style={{ marginLeft: -10 }}>
            <Icon name="back" />
          </Link>
        ) : null}
        <div>
          <h1>{title}</h1>
          {subtitle ? <p>{subtitle}</p> : null}
        </div>
      </div>
      {actions ? <div className="row">{actions}</div> : null}
    </header>
  );
}

export function Loading({ lines = 3, label }: { lines?: number; label?: string }) {
  const t = useT();
  return (
    <div className="stack" role="status" aria-live="polite">
      <span className="sr-only">{label ?? t('common.loading')}</span>
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="skeleton" style={{ height: i === 0 ? 72 : 48 }} />
      ))}
    </div>
  );
}

/** Error with a retry button; offline errors get the offline wording; premium-only features explain premium. */
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const t = useT();
  if (!error) return null;
  // A premium-only feature: explain premium and how to get it, not a bare error.
  if (isPremiumRequired(error)) return <PremiumLocked />;
  let message = t('common.error');
  if (error instanceof ApiError) {
    if (error.isNetwork) message = t('common.offline');
    else if (error.isNotFound) message = t('common.notFound');
    else if (error.status === 429) message = error.message;
    else if (error.status < 500) message = error.message;
  }
  return (
    <div className="notice notice-error" role="alert">
      <div className="stack" style={{ gap: 8 }}>
        <span>{message}</span>
        {onRetry ? (
          <button type="button" className="btn btn-sm" onClick={onRetry} style={{ alignSelf: 'flex-start' }}>
            {t('common.retry')}
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function Empty({ children }: { children?: ReactNode }) {
  const t = useT();
  return <p className="empty">{children ?? t('common.none')}</p>;
}

function SignInLink({ next }: { next?: string }) {
  const t = useT();
  return (
    <Link className="btn btn-primary" href={next ? `/login?next=${encodeURIComponent(next)}` : '/login'}>
      {t('common.signIn')}
    </Link>
  );
}
/** Comes back to this page after signing in (the path streams in on dynamic routes). */
function SignInLinkHere() {
  return <SignInLink next={usePathname()} />;
}

export function SignInPrompt({ message }: { message?: MessageKey }) {
  const t = useT();
  return (
    <div className="card stack" style={{ alignItems: 'flex-start' }}>
      <p>{t(message ?? 'common.signInToUse')}</p>
      <Suspense fallback={<SignInLink />}>
        <SignInLinkHere />
      </Suspense>
    </div>
  );
}

/** Account-only content: guests see a sign-in prompt instead. */
export function RequireAuth({ children, message }: { children: ReactNode; message?: MessageKey }) {
  const { signedIn, checking } = useSession();
  if (checking) return <Loading />;
  if (!signedIn) return <SignInPrompt message={message} />;
  return <>{children}</>;
}

/** Modal dialog using the native <dialog> element (focus trap and Escape for free). */
export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const t = useT();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className="dialog native-dialog" onClose={onClose} aria-label={title}>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12, flexWrap: 'nowrap' }}>
        <h2>{title}</h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label={t('common.close')}>
          <Icon name="close" />
        </button>
      </div>
      {children}
    </dialog>
  );
}

// ---- One-shot messages that survive a navigation (e.g. "account deleted") ----------------

const FLASH_KEY = 'upasona-flash';
const FLASH_EVENT = 'upasona-flash';

/** Show `key` once on the next screen (kept in sessionStorage until dismissed). */
export function setFlash(key: MessageKey) {
  try {
    sessionStorage.setItem(FLASH_KEY, key);
  } catch {
    // Storage blocked: skip the message.
  }
  window.dispatchEvent(new Event(FLASH_EVENT));
}

function readFlash() {
  try {
    return sessionStorage.getItem(FLASH_KEY);
  } catch {
    return null;
  }
}

function subscribeFlash(fn: () => void) {
  window.addEventListener(FLASH_EVENT, fn);
  return () => window.removeEventListener(FLASH_EVENT, fn);
}

export function FlashNotice() {
  const t = useT();
  const key = useSyncExternalStore(subscribeFlash, readFlash, () => null);
  if (!key) return null;
  const dismiss = () => {
    try {
      sessionStorage.removeItem(FLASH_KEY);
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event(FLASH_EVENT));
  };
  return (
    <div className="notice notice-success" role="status" style={{ margin: '12px 16px 0', justifyContent: 'space-between' }}>
      <span>{t(key as MessageKey)}</span>
      <button type="button" className="icon-btn" onClick={dismiss} aria-label={t('common.close')}>
        <Icon name="close" />
      </button>
    </div>
  );
}

/** Fallback for routes whose content waits on URL params. */
export function RouteLoading() {
  return (
    <div className="page">
      <Loading lines={4} />
    </div>
  );
}
