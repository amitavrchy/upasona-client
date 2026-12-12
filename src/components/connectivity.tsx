'use client';

import { useOffline } from 'next/offline';
import { useOnline } from '@/lib/online';
import { Icon } from './icons';
import { useT } from './locale-provider';

/** Banner shown while offline. Next's detector also catches "connected but no internet". */
export function OfflineBanner() {
  const t = useT();
  const online = useOnline();
  const nextOffline = useOffline();
  if (online && !nextOffline) return null;
  return (
    <div className="offline-bar row" role="status" style={{ justifyContent: 'center', flexWrap: 'nowrap' }}>
      <Icon name="offline" size={16} />
      <span>{t('common.offline')}</span>
    </div>
  );
}

export function useIsOffline() {
  const online = useOnline();
  const nextOffline = useOffline();
  return !online || nextOffline;
}
