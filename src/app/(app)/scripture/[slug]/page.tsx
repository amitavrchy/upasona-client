import { Suspense } from 'react';
import { TextPage } from '@/components/scripture/pages';
import { RouteLoading } from '@/components/ui';

export default function Page({ params }: PageProps<'/scripture/[slug]'>) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: PageProps<'/scripture/[slug]'>['params'] }) {
  const { slug } = await params;
  return <TextPage slug={decodeURIComponent(slug)} />;
}
