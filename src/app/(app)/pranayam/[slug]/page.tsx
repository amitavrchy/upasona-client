import { Suspense } from 'react';
import { PranayamDetail } from '@/components/pranayam/detail';
import { RouteLoading } from '@/components/ui';

export default function Page({ params }: PageProps<'/pranayam/[slug]'>) {
  // URL data is read inside Suspense so every link shares one prefetched shell.
  return (
    <Suspense fallback={<RouteLoading />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: PageProps<'/pranayam/[slug]'>['params'] }) {
  const { slug } = await params;
  return <PranayamDetail slug={decodeURIComponent(slug)} />;
}
