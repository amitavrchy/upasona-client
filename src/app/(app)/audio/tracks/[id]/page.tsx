import { Suspense } from 'react';
import { TrackPage } from '@/components/audio/pages';
import { RouteLoading } from '@/components/ui';

export default function Page({ params }: PageProps<'/audio/tracks/[id]'>) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: PageProps<'/audio/tracks/[id]'>['params'] }) {
  const { id } = await params;
  return <TrackPage id={decodeURIComponent(id)} />;
}
