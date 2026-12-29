import type { Metadata } from 'next';
import { MessagingPage } from '@/components/manage/messaging';

export const metadata: Metadata = { title: 'Message people', robots: { index: false } };

export default function Page() {
  return <MessagingPage />;
}
