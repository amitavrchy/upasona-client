import { Suspense } from 'react';
import { NewPostPage } from '@/components/community/forum';
import { RouteLoading } from '@/components/ui';

export default function Page({ searchParams }: PageProps<'/forum/new'>) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <New searchParams={searchParams} />
    </Suspense>
  );
}

async function New({ searchParams }: { searchParams: PageProps<'/forum/new'>['searchParams'] }) {
  const { category } = await searchParams;
  return <NewPostPage category={typeof category === 'string' ? category.slice(0, 80) : undefined} />;
}
