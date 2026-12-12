import type { Metadata } from 'next';
import { OfflineScreen } from '@/components/offline-screen';

export const metadata: Metadata = { title: 'Offline' };

/** Served by the service worker when a page that was never opened is requested offline. */
export default function Page() {
  return <OfflineScreen />;
}
