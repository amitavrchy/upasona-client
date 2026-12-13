import { Suspense } from 'react';
import { SharedNamesPage } from '@/components/names/pages';
import { RouteLoading } from '@/components/ui';

export default function Page({ params }: PageProps<'/names/shared/[token]'>) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: PageProps<'/names/shared/[token]'>['params'] }) {
  const { token } = await params;
  return <SharedNamesPage token={decodeURIComponent(token)} />;
}
