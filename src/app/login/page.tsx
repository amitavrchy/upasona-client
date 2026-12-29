import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoginScreen } from '@/components/login-screen';

export const metadata: Metadata = { title: 'Login / Sign up', description: 'Sign in or create your Daily Vedic Life account with a one-time code.' };

export default function Page() {
  return (
    <Suspense>
      <LoginScreen />
    </Suspense>
  );
}
