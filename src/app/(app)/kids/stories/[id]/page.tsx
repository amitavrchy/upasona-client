import { Suspense } from 'react';
import { StoryPage } from '@/components/kids/pages';
import { RouteLoading } from '@/components/ui';

export default function Page({ params }: PageProps<'/kids/stories/[id]'>) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: PageProps<'/kids/stories/[id]'>['params'] }) {
  const { id } = await params;
  return <StoryPage id={decodeURIComponent(id)} />;
}
