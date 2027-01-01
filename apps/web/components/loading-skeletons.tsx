"use client";

import { useI18n } from "@/components/i18n-provider";
import { SiteHeaderPlaceholder } from "@/components/site-header-placeholder";

export function LoadingPage({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <main className="min-h-screen bg-slate-50">
      <SiteHeaderPlaceholder />
      <div role="status">
        <span className="sr-only">{t("loading")}</span>
        <div aria-hidden="true">{children}</div>
      </div>
    </main>
  );
}

export function SkeletonBlock({
  as: Element = "div",
  className = "",
}: {
  as?: "div" | "span";
  className?: string;
}) {
  return (
    <Element
      aria-hidden="true"
      className={`animate-pulse rounded-lg bg-slate-200 motion-reduce:animate-none ${className}`}
    />
  );
}

export function CardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }, (_, index) => (
        <article
          key={index}
          aria-hidden="true"
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
        >
          <SkeletonBlock className="h-40 rounded-none" />
          <div className="space-y-3 p-5">
            <SkeletonBlock className="h-5 w-3/4" />
            <SkeletonBlock className="h-4 w-1/2" />
            <div className="flex gap-3 pt-2">
              <SkeletonBlock className="h-4 w-1/3" />
              <SkeletonBlock className="h-4 w-1/3" />
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

export function RowsSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="flex items-center gap-4 border-b border-slate-100 p-5 last:border-0"
        >
          <SkeletonBlock className="size-12 shrink-0 rounded-2xl" />
          <div className="min-w-0 flex-1 space-y-2">
            <SkeletonBlock className="h-5 w-2/3" />
            <SkeletonBlock className="h-4 w-full max-w-md" />
          </div>
          <SkeletonBlock className="h-4 w-16 shrink-0" />
        </div>
      ))}
    </div>
  );
}
