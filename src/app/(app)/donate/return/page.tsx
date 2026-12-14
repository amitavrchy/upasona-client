import { Suspense } from 'react';
import { DonationReturn } from '@/components/community/donations';
import { RouteLoading } from '@/components/ui';

export default function Page({ searchParams }: PageProps<'/donate/return'>) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Result searchParams={searchParams} />
    </Suspense>
  );
}

async function Result({ searchParams }: { searchParams: PageProps<'/donate/return'>['searchParams'] }) {
  const { donation, token, status } = await searchParams;
  const s = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined);
  const id = s(donation);
  return <DonationReturn id={id && /^[0-9a-f-]{36}$/i.test(id) ? id : undefined} token={s(token)} status={s(status)} />;
}
