'use client';

import { useFormat, useT } from './locale-provider';
import { getSyncEngine, useSyncStatus } from './sync-provider';
import { useIsOffline } from './connectivity';

/** Pending edits, last sync time and a manual "sync now". */
export function SyncStatusCard() {
  const t = useT();
  const f = useFormat();
  const s = useSyncStatus();
  const offline = useIsOffline();
  return (
    <section className="card stack" aria-labelledby="sync-h" aria-busy={s.syncing}>
      <h2 id="sync-h">{t('sync.title')}</h2>
      <p role="status">{s.syncing ? t('sync.syncing') : s.pending ? t('sync.pending', { n: s.pending }) : t('sync.upToDate')}</p>
      <p className="muted small">{s.lastSyncedAt ? t('sync.last', { time: f.date(s.lastSyncedAt, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) }) : t('sync.never')}</p>
      {offline && s.pending ? <p className="notice notice-warn small">{t('common.queued')}</p> : null}
      {s.error && !offline ? <p className="notice notice-error small">{t('common.error')}</p> : null}
      <button type="button" className="btn btn-sm" style={{ alignSelf: 'flex-start' }} disabled={s.syncing || offline} onClick={() => void getSyncEngine().sync().catch(() => undefined)}>
        {t('sync.now')}
      </button>
    </section>
  );
}
