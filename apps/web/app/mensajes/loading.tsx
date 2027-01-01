import { PageContainer } from "@/components/page-container";
import {
  LoadingPage,
  RowsSkeleton,
  SkeletonBlock,
} from "@/components/loading-skeletons";

export default function MessagesLoading() {
  return (
    <LoadingPage>
      <PageContainer width="narrow">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <SkeletonBlock as="span" className="inline-block h-10 w-48" />
            <SkeletonBlock
              as="span"
              className="mt-2 inline-block h-5 w-72 max-w-full"
            />
          </div>
        </header>
        <div className="mt-6">
          <RowsSkeleton />
        </div>
      </PageContainer>
    </LoadingPage>
  );
}
