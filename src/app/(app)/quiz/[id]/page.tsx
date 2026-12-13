import { Suspense } from 'react';
import { QuizPlay } from '@/components/quiz/pages';
import { RouteLoading } from '@/components/ui';

export default function Page({ params }: PageProps<'/quiz/[id]'>) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: PageProps<'/quiz/[id]'>['params'] }) {
  const { id } = await params;
  return <QuizPlay id={decodeURIComponent(id)} />;
}
