import { Suspense } from 'react';
import { Reader } from '@/components/library/reader';
import { RouteLoading } from '@/components/ui';

export default function Page({ params }: PageProps<'/library/books/[id]/read'>) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: PageProps<'/library/books/[id]/read'>['params'] }) {
  const { id } = await params;
  return <Reader id={decodeURIComponent(id)} />;
}
