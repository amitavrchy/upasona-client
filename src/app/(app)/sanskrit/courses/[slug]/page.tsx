import { Suspense } from 'react';
import { CoursePage } from '@/components/sanskrit/pages';
import { RouteLoading } from '@/components/ui';

export default function Page({ params }: PageProps<'/sanskrit/courses/[slug]'>) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: PageProps<'/sanskrit/courses/[slug]'>['params'] }) {
  const { slug } = await params;
  return <CoursePage slug={decodeURIComponent(slug)} />;
}
