import { Suspense } from 'react';
import { NameDetail } from '@/components/names/pages';
import { RouteLoading } from '@/components/ui';

export default function Page({ params }: PageProps<'/names/[id]'>) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: PageProps<'/names/[id]'>['params'] }) {
  const { id } = await params;
  return <NameDetail id={decodeURIComponent(id)} />;
}
