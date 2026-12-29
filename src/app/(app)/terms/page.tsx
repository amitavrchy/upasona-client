import type { Metadata } from 'next';
import { LegalPage } from '@/components/legal-page';

export const metadata: Metadata = { title: 'Terms of Service', description: 'The terms for using Daily Vedic Life by Bangladesh Agniveer.' };

export default function Page() {
  return <LegalPage kind="terms" />;
}
