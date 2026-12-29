import { Suspense } from 'react';
import { VideosHome } from '@/components/videos/pages';
import { RouteLoading } from '@/components/ui';
import { VIDEO_CATEGORIES, type VideoCategory } from '@/lib/videos';

export default function Page({ searchParams }: PageProps<'/videos'>) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Home searchParams={searchParams} />
    </Suspense>
  );
}

async function Home({ searchParams }: { searchParams: PageProps<'/videos'>['searchParams'] }) {
  const { category } = await searchParams;
  const initial = VIDEO_CATEGORIES.find((c) => c === category) ?? '';
  return <VideosHome key={initial} initial={initial as VideoCategory | ''} />;
}
