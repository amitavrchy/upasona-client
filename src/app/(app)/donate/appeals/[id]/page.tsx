import { Suspense } from 'react';
import { AppealPage } from '@/components/community/membership';
import { RouteLoading } from '@/components/ui';

export default function Page({ params }: PageProps<'/donate/appeals/[id]'>) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: PageProps<'/donate/appeals/[id]'>['params'] }) {
  const { id } = await params;
  return <AppealPage id={id} />;
}
