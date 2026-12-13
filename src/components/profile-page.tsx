'use client';

import { useState } from 'react';
import { LanguageChoice } from './language-select';
import { useT } from './locale-provider';
import { useSession, useSignOut } from './session';
import { SyncStatusCard } from './sync-status';
import { ThemeChoice } from './theme-toggle';
import { PageHeader, RequireAuth } from './ui';

export function ProfilePage() {
  const t = useT();
  const { user } = useSession();
  const signOut = useSignOut();
  const [busy, setBusy] = useState(false);
  return (
    <div className="page">
      <PageHeader title={t('profile.title')} />
      <div className="stack-lg">
        <section className="card stack" aria-labelledby="display-h">
          <h2 id="display-h">{t('profile.display')}</h2>
          <div className="field">
            <span>{t('profile.language')}</span>
            <LanguageChoice />
          </div>
          <div className="field">
            <span>{t('profile.theme')}</span>
            <ThemeChoice />
          </div>
        </section>
        <RequireAuth>
          <section className="card stack" aria-labelledby="account-h">
            <h2 id="account-h">{t('profile.account')}</h2>
            <p>{t('auth.signedInAs', { who: user?.name || user?.email || user?.phone || '' })}</p>
            {user?.email && user.name ? <p className="muted small">{user.email}</p> : null}
            <div className="row">
              <button type="button" className="btn" disabled={busy} onClick={() => (setBusy(true), void signOut())}>
                {t('common.signOut')}
              </button>
              <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => (setBusy(true), void signOut(true))}>
                {t('profile.signOutAll')}
              </button>
            </div>
          </section>
          <SyncStatusCard />
        </RequireAuth>
      </div>
    </div>
  );
}
