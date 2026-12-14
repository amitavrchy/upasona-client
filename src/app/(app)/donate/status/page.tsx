import { Suspense } from 'react';
import { DonationStatusPage } from '@/components/community/donations';
import { RouteLoading } from '@/components/ui';

export default function Page({ searchParams }: PageProps<'/donate/status'>) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Result searchParams={searchParams} />
    </Suspense>
  );
}

async function Result({ searchParams }: { searchParams: PageProps<'/donate/status'>['searchParams'] }) {
  const { donation, token } = await searchParams;
  const s = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined);
  const id = s(donation);
  return <DonationStatusPage id={id && /^[0-9a-f-]{36}$/i.test(id) ? id : undefined} token={s(token)} />;
}
