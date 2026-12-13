import { Suspense } from 'react';
import { TestPage } from '@/components/sanskrit/pages';
import { RequireAuth, RouteLoading } from '@/components/ui';

export default function Page({ params }: PageProps<'/sanskrit/tests/[id]'>) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: PageProps<'/sanskrit/tests/[id]'>['params'] }) {
  const { id } = await params;
  return (
    <RequireAuth>
      <TestPage id={decodeURIComponent(id)} />
    </RequireAuth>
  );
}
