import { Suspense } from 'react';
import { EventDetail } from '@/components/community/events';
import { RouteLoading } from '@/components/ui';

export default function Page({ params }: PageProps<'/events/[id]'>) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: PageProps<'/events/[id]'>['params'] }) {
  const { id } = await params;
  return <EventDetail id={decodeURIComponent(id)} />;
}
