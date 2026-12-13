import { Suspense } from 'react';
import { ThreadPage } from '@/components/community/forum';
import { RouteLoading } from '@/components/ui';

export default function Page({ params }: PageProps<'/forum/[id]'>) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: PageProps<'/forum/[id]'>['params'] }) {
  const { id } = await params;
  return <ThreadPage id={decodeURIComponent(id)} />;
}
