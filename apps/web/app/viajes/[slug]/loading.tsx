import { LoadingPage, SkeletonBlock } from "@/components/loading-skeletons";

export default function TripLoading() {
  return (
    <LoadingPage>
      <section className="relative bg-[#EAF3FF] px-5 pt-28 pb-8 md:pt-32 md:pb-10">
        <div className="mx-auto max-w-5xl">
          <div className="flex items-start justify-between gap-4">
            <SkeletonBlock className="h-7 w-24 rounded-full" />
            <SkeletonBlock className="size-11 rounded-full" />
          </div>
          <SkeletonBlock className="mt-5 h-10 w-3/4 max-w-2xl" />
          <SkeletonBlock className="mt-3 h-5 w-48" />
          <SkeletonBlock className="mt-5 h-4 w-full max-w-3xl" />
        </div>
      </section>
      <section className="mx-auto grid max-w-5xl gap-6 px-5 py-10 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-6">
          <SkeletonBlock className="h-64 rounded-3xl" />
          <SkeletonBlock className="h-8 w-56" />
          <SkeletonBlock className="h-24" />
          <SkeletonBlock className="h-24" />
        </div>
        <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6">
          <SkeletonBlock className="h-7 w-2/3" />
          <SkeletonBlock className="h-5 w-full" />
          <SkeletonBlock className="h-5 w-4/5" />
          <SkeletonBlock className="mt-4 h-12 w-full rounded-xl" />
        </div>
      </section>
    </LoadingPage>
  );
}
