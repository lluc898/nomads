import { PageContainer } from "@/components/page-container";
import { PageHeader } from "@/components/page-header";
import {
  CardGridSkeleton,
  LoadingPage,
  SkeletonBlock,
} from "@/components/loading-skeletons";

export default function MyTripsLoading() {
  return (
    <LoadingPage>
      <PageContainer width="wide">
        <PageHeader
          title={<SkeletonBlock as="span" className="inline-block h-10 w-56" />}
        />
        <div className="mt-10">
          <CardGridSkeleton />
        </div>
      </PageContainer>
    </LoadingPage>
  );
}
