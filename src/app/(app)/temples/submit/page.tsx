import { Suspense } from 'react';
import { TempleSubmitPage } from '@/components/community/temples';
import { RouteLoading } from '@/components/ui';

export default function Page({ searchParams }: PageProps<'/temples/submit'>) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Submit searchParams={searchParams} />
    </Suspense>
  );
}

async function Submit({ searchParams }: { searchParams: PageProps<'/temples/submit'>['searchParams'] }) {
  const { templeId } = await searchParams;
  return <TempleSubmitPage templeId={typeof templeId === 'string' && /^[0-9a-f-]{36}$/i.test(templeId) ? templeId : undefined} />;
}
