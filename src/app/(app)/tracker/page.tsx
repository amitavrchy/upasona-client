import type { Metadata } from 'next';
import { ConductPage } from '@/components/conduct/page';

export const metadata: Metadata = { title: 'Daily conduct' };

export default function Page() {
  return <ConductPage />;
}
