import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { ChapterPage } from '@/components/scripture/pages';
import { RouteLoading } from '@/components/ui';

export default function Page({ params }: PageProps<'/scripture/[slug]/[chapter]'>) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: PageProps<'/scripture/[slug]/[chapter]'>['params'] }) {
  const { slug, chapter } = await params;
  const n = Number(chapter);
  if (!Number.isInteger(n) || n < 1) notFound();
  return <ChapterPage slug={decodeURIComponent(slug)} number={n} />;
}
