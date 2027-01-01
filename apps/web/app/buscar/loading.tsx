import {
  CardGridSkeleton,
  LoadingPage,
  SkeletonBlock,
} from "@/components/loading-skeletons";

export default function SearchLoading() {
  return (
    <LoadingPage>
      <section className="bg-[#EAF3FF] px-5 pt-28 pb-8 md:pt-32">
        <div className="mx-auto max-w-7xl">
          <SkeletonBlock className="h-10 w-2/3 max-w-lg" />
          <div className="mt-6 grid gap-3 md:grid-cols-3">
            <SkeletonBlock className="h-12" />
            <SkeletonBlock className="h-12" />
            <SkeletonBlock className="h-12" />
          </div>
          <div className="mt-5 flex gap-2">
            <SkeletonBlock className="h-9 w-24 rounded-full" />
            <SkeletonBlock className="h-9 w-28 rounded-full" />
            <SkeletonBlock className="h-9 w-20 rounded-full" />
          </div>
        </div>
      </section>
      <section className="px-5 py-10 md:py-12">
        <div className="mx-auto max-w-7xl">
          <SkeletonBlock className="mb-6 h-8 w-52" />
          <CardGridSkeleton />
        </div>
      </section>
    </LoadingPage>
  );
}
