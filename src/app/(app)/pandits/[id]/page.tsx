import { Suspense } from 'react';
import { PanditDetail } from '@/components/community/pandits';
import { RouteLoading } from '@/components/ui';

export default function Page({ params }: PageProps<'/pandits/[id]'>) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: PageProps<'/pandits/[id]'>['params'] }) {
  const { id } = await params;
  return <PanditDetail id={decodeURIComponent(id)} />;
}
