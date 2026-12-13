import { Suspense } from 'react';
import { AlbumPage } from '@/components/audio/pages';
import { RouteLoading } from '@/components/ui';

export default function Page({ params }: PageProps<'/audio/albums/[id]'>) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: PageProps<'/audio/albums/[id]'>['params'] }) {
  const { id } = await params;
  return <AlbumPage id={decodeURIComponent(id)} />;
}
