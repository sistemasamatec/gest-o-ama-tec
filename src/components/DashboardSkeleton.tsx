import React from "react";

export function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      {/* Title Header Skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-56 skeleton-shimmer bg-slate-200/80 dark:bg-white/10 rounded-xl" />
          <div className="h-3.5 w-72 skeleton-shimmer bg-slate-200/60 dark:bg-white/5 rounded-md" />
        </div>
        <div className="h-10 w-44 skeleton-shimmer bg-slate-200/80 dark:bg-white/10 rounded-xl" />
      </div>

      {/* Motivational Hero Skeleton */}
      <div className="glass-card rounded-3xl p-5 sm:p-6 relative overflow-hidden">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-center">
          <div className="xl:col-span-5 space-y-3">
            <div className="h-5 w-36 skeleton-shimmer bg-slate-300/70 dark:bg-white/10 rounded-full" />
            <div className="space-y-2">
              <div className="h-8 w-4/5 skeleton-shimmer bg-slate-300/70 dark:bg-white/10 rounded-xl" />
              <div className="h-4 w-3/4 skeleton-shimmer bg-slate-300/50 dark:bg-white/5 rounded-md" />
            </div>
          </div>
          <div className="xl:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full">
            <div className="bg-white/60 dark:bg-white/[0.05] rounded-2xl p-4 border border-slate-200/50 dark:border-white/10 space-y-3">
              <div className="flex justify-between items-center">
                <div className="h-3 w-20 skeleton-shimmer bg-slate-300/70 dark:bg-white/10 rounded" />
                <div className="h-3 w-8 skeleton-shimmer bg-slate-300/70 dark:bg-white/10 rounded" />
              </div>
              <div className="h-2 w-full skeleton-shimmer bg-slate-300/50 dark:bg-white/10 rounded-full" />
              <div className="h-3 w-32 skeleton-shimmer bg-slate-300/70 dark:bg-white/10 rounded" />
            </div>
            <div className="bg-white/60 dark:bg-white/[0.05] rounded-2xl p-4 border border-slate-200/50 dark:border-white/10 space-y-3">
              <div className="flex justify-between items-center">
                <div className="h-3 w-20 skeleton-shimmer bg-slate-300/70 dark:bg-white/10 rounded" />
                <div className="h-3 w-8 skeleton-shimmer bg-slate-300/70 dark:bg-white/10 rounded" />
              </div>
              <div className="h-2 w-full skeleton-shimmer bg-slate-300/50 dark:bg-white/10 rounded-full" />
              <div className="h-3 w-32 skeleton-shimmer bg-slate-300/70 dark:bg-white/10 rounded" />
            </div>
          </div>
        </div>
      </div>

      {/* KPI Cards Skeleton (4 cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="glass-card p-4 rounded-2xl space-y-4"
          >
            <div className="space-y-1.5">
              <div className="h-3.5 w-28 skeleton-shimmer bg-slate-200/80 dark:bg-white/10 rounded" />
              <div className="h-2.5 w-40 skeleton-shimmer bg-slate-200/60 dark:bg-white/5 rounded" />
            </div>
            <div className="flex justify-between items-end pt-2">
              <div className="h-7 w-32 skeleton-shimmer bg-slate-200/80 dark:bg-white/10 rounded-lg" />
              <div className="h-5 w-16 skeleton-shimmer bg-slate-200/60 dark:bg-white/5 rounded-lg" />
            </div>
          </div>
        ))}
      </div>

      {/* Quick Actions Skeleton (3 buttons) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="glass-card p-5 rounded-2xl flex items-center gap-4"
          >
            <div className="w-12 h-12 rounded-xl skeleton-shimmer bg-slate-200/80 dark:bg-white/10 shrink-0" />
            <div className="space-y-2 flex-1">
              <div className="h-4 w-28 skeleton-shimmer bg-slate-200/80 dark:bg-white/10 rounded" />
              <div className="h-3 w-40 skeleton-shimmer bg-slate-200/60 dark:bg-white/5 rounded" />
            </div>
          </div>
        ))}
      </div>

      {/* Charts Grid Skeleton (2 charts) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {[1, 2].map((i) => (
          <div
            key={i}
            className="glass-card p-5 rounded-2xl space-y-4"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-200/60 dark:border-white/10">
              <div className="space-y-1.5">
                <div className="h-4 w-36 skeleton-shimmer bg-slate-200/80 dark:bg-white/10 rounded" />
                <div className="h-2.5 w-52 skeleton-shimmer bg-slate-200/60 dark:bg-white/5 rounded" />
              </div>
              <div className="h-7 w-24 skeleton-shimmer bg-slate-200/60 dark:bg-white/5 rounded-xl" />
            </div>
            <div className="h-[220px] w-full bg-white/40 dark:bg-white/[0.03] rounded-xl flex items-end justify-between p-6 gap-3">
              {[40, 65, 30, 85, 50, 95, 70].map((h, idx) => (
                <div key={idx} className="flex-1 flex flex-col items-center gap-2">
                  <div
                    className="w-full max-w-[28px] skeleton-shimmer bg-slate-200/80 dark:bg-white/10 rounded-t-md"
                    style={{ height: `${h}%` }}
                  />
                  <div className="h-2.5 w-6 skeleton-shimmer bg-slate-200/80 dark:bg-white/10 rounded" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
