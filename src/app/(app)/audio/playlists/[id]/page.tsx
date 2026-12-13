import { Suspense } from 'react';
import { PlaylistPage } from '@/components/audio/pages';
import { RouteLoading } from '@/components/ui';

export default function Page({ params }: PageProps<'/audio/playlists/[id]'>) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: PageProps<'/audio/playlists/[id]'>['params'] }) {
  const { id } = await params;
  return <PlaylistPage id={decodeURIComponent(id)} />;
}
