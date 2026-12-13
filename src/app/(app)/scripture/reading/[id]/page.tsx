import { Suspense } from 'react';
import { ReadingPage } from '@/components/scripture/pages';
import { RequireAuth, RouteLoading } from '@/components/ui';

export default function Page({ params }: PageProps<'/scripture/reading/[id]'>) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: PageProps<'/scripture/reading/[id]'>['params'] }) {
  const { id } = await params;
  return (
    <RequireAuth>
      <ReadingPage id={id} />
    </RequireAuth>
  );
}
