import type { Metadata } from 'next';
import { LegalPage } from '@/components/legal-page';

export const metadata: Metadata = { title: 'Privacy Policy', description: 'How Daily Vedic Life by Bangladesh Agniveer collects, uses and protects your information.' };

export default function Page() {
  return <LegalPage kind="privacy" />;
}
