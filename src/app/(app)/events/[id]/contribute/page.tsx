import { Suspense } from 'react';
import { ContributePage } from '@/components/community/onusthan';
import { RouteLoading } from '@/components/ui';

export default function Page({ params }: PageProps<'/events/[id]/contribute'>) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Body params={params} />
    </Suspense>
  );
}

async function Body({ params }: { params: PageProps<'/events/[id]/contribute'>['params'] }) {
  const { id } = await params;
  return <ContributePage id={decodeURIComponent(id)} />;
}
