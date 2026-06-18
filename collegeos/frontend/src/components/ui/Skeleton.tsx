/**
 * Animated skeleton placeholder — use while data is loading to prevent the
 * "frozen" appearance and give immediate visual feedback.
 *
 * @example
 * <Skeleton className="h-12 w-full" />
 * <Skeleton className="h-4 w-32 mt-2" />
 */
export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-xl bg-zinc-800/60 ${className}`}
      aria-hidden="true"
    />
  );
}

/** A pre-built skeleton for a KPI stat card (icon + two lines of text) */
export function SkeletonCard() {
  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5 flex items-center justify-between">
      <div className="space-y-2">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-6 w-28" />
      </div>
      <Skeleton className="h-12 w-12 rounded-xl" />
    </div>
  );
}

/** A pre-built skeleton for a list row item */
export function SkeletonRow() {
  return (
    <div className="flex items-center gap-4 rounded-xl border border-zinc-800/50 bg-zinc-900/20 p-4">
      <Skeleton className="h-5 w-5 shrink-0" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-1/2" />
      </div>
    </div>
  );
}
