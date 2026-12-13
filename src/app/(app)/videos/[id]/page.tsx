import { Suspense } from 'react';
import { VideoDetailPage } from '@/components/videos/pages';
import { RouteLoading } from '@/components/ui';

export default function Page({ params }: PageProps<'/videos/[id]'>) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: PageProps<'/videos/[id]'>['params'] }) {
  const { id } = await params;
  return <VideoDetailPage id={decodeURIComponent(id)} />;
}
