import { Suspense } from 'react';
import { VerifyPage } from '@/components/sanskrit/pages';
import { RouteLoading } from '@/components/ui';

export default function Page({ params }: PageProps<'/certificates/[code]'>) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: PageProps<'/certificates/[code]'>['params'] }) {
  const { code } = await params;
  return <VerifyPage code={decodeURIComponent(code)} />;
}
