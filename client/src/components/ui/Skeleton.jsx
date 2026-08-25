import { cn } from "../../lib/utils";

export function Skeleton({ className }) {
  return (
    <div
      className={cn("animate-pulse rounded-lg bg-border/60", className)}
    />
  );
}

export function BoardSkeleton() {
  return (
    <div className="flex gap-4 p-4 md:p-6">
      {[0, 1, 2].map((col) => (
        <div key={col} className="flex w-72 shrink-0 flex-col gap-3 rounded-xl bg-surface p-3">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ))}
    </div>
  );
}
