"use client";

import { Logo } from "./logo";

export function SiteHeaderPlaceholder() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-5">
      <div className="mx-auto flex h-16 max-w-7xl items-center rounded-2xl border border-slate-200/90 bg-white/95 px-3 shadow-[0_10px_35px_rgba(15,23,42,.10)] backdrop-blur-xl sm:px-4 lg:px-5">
        <Logo />
        <div aria-hidden="true" className="ml-10 hidden gap-3 lg:flex">
          <span className="h-5 w-16 animate-pulse rounded bg-slate-200 motion-reduce:animate-none" />
          <span className="h-5 w-20 animate-pulse rounded bg-slate-200 motion-reduce:animate-none" />
        </div>
        <div aria-hidden="true" className="ml-auto flex gap-2">
          <span className="h-10 w-20 animate-pulse rounded-xl bg-slate-200 motion-reduce:animate-none" />
          <span className="h-10 w-24 animate-pulse rounded-xl bg-slate-200 motion-reduce:animate-none" />
        </div>
      </div>
    </header>
  );
}
