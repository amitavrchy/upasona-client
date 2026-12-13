import { Suspense } from 'react';
import { BookPage } from '@/components/library/pages';
import { RouteLoading } from '@/components/ui';

export default function Page({ params }: PageProps<'/library/books/[id]'>) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: PageProps<'/library/books/[id]'>['params'] }) {
  const { id } = await params;
  return <BookPage id={decodeURIComponent(id)} />;
}
