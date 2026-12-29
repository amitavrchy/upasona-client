import type { Metadata } from 'next';
import { SanskritHome } from '@/components/sanskrit/pages';

export const metadata: Metadata = { title: 'Hindi lessons' };

export default function Page() {
  return <SanskritHome subject="hindi" />;
}
