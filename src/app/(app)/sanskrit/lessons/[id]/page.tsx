import { Suspense } from 'react';
import { LessonPage } from '@/components/sanskrit/pages';
import { RequireAuth, RouteLoading } from '@/components/ui';

export default function Page({ params }: PageProps<'/sanskrit/lessons/[id]'>) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: PageProps<'/sanskrit/lessons/[id]'>['params'] }) {
  const { id } = await params;
  return (
    <RequireAuth>
      <LessonPage id={decodeURIComponent(id)} />
    </RequireAuth>
  );
}
