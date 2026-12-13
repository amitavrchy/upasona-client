import { Suspense } from 'react';
import { CampaignPage } from '@/components/community/donations';
import { RouteLoading } from '@/components/ui';

export default function Page({ params }: PageProps<'/donate/[id]'>) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: PageProps<'/donate/[id]'>['params'] }) {
  const { id } = await params;
  return <CampaignPage id={decodeURIComponent(id)} />;
}
