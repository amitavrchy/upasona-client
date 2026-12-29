import type { Metadata } from 'next';
import { PaymentReviewPage } from '@/components/manage/payment-review';

export const metadata: Metadata = { title: 'Payments to review', robots: { index: false } };

export default function Page() {
  return <PaymentReviewPage />;
}
