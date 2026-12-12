'use client';

import Link from 'next/link';
import { Icon } from './icons';
import { useT } from './locale-provider';

export function OfflineScreen() {
  const t = useT();
  return (
    <main id="main" className="login-wrap" style={{ justifyContent: 'center', alignItems: 'center', textAlign: 'center' }}>
      <div className="card stack" style={{ maxWidth: '26rem', alignItems: 'center' }}>
        <span className="hub-icon" aria-hidden="true">
          <Icon name="offline" />
        </span>
        <h1>{t('offline.title')}</h1>
        <p className="muted">{t('offline.body')}</p>
        <div className="row" style={{ justifyContent: 'center' }}>
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
            {t('common.retry')}
          </button>
          <Link href="/" className="btn">
            {t('nav.today')}
          </Link>
        </div>
      </div>
    </main>
  );
}
