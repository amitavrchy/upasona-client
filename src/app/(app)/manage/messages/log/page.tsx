import type { Metadata } from 'next';
import { MessageLogPage } from '@/components/manage/messaging';

export const metadata: Metadata = { title: 'Message log', robots: { index: false } };

export default function Page() {
  return <MessageLogPage />;
}
