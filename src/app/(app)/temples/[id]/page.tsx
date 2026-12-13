import { Suspense } from 'react';
import { TempleDetail } from '@/components/community/temples';
import { RouteLoading } from '@/components/ui';

export default function Page({ params }: PageProps<'/temples/[id]'>) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: PageProps<'/temples/[id]'>['params'] }) {
  const { id } = await params;
  return <TempleDetail id={decodeURIComponent(id)} />;
}
