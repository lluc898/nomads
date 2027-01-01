"use client";

import { PageContainer } from "@/components/page-container";
import { PageHeader } from "@/components/page-header";
import {
  CardGridSkeleton,
  LoadingPage,
  SkeletonBlock,
} from "@/components/loading-skeletons";
import { useI18n } from "@/components/i18n-provider";

export default function MyTripsLoading() {
  const { t } = useI18n();
  return (
    <LoadingPage>
      <PageContainer width="wide">
        <PageHeader
          eyebrow={t("yourAccount")}
          title={
            <SkeletonBlock
              as="span"
              className="inline-block h-9 w-56 md:h-10"
            />
          }
        />
        <div className="mt-10">
          <CardGridSkeleton />
        </div>
      </PageContainer>
    </LoadingPage>
  );
}
