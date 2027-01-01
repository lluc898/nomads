import { PageContainer } from "@/components/page-container";
import { PageHeader } from "@/components/page-header";
import {
  LoadingPage,
  RowsSkeleton,
  SkeletonBlock,
} from "@/components/loading-skeletons";

export default function MessagesLoading() {
  return (
    <LoadingPage>
      <PageContainer width="narrow">
        <PageHeader
          title={
            <SkeletonBlock
              as="span"
              className="inline-block h-9 w-48 md:h-10"
            />
          }
          description={
            <SkeletonBlock
              as="span"
              className="mt-2 inline-block h-7 w-72 max-w-full"
            />
          }
        />
        <div className="mt-6">
          <RowsSkeleton />
        </div>
      </PageContainer>
    </LoadingPage>
  );
}
