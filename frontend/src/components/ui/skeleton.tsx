import * as React from "react";
import { cn } from "@/lib/utils";

function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse rounded-xl bg-muted/80 motion-reduce:animate-none",
        className,
      )}
      {...props}
    />
  );
}

function PanelSkeleton({ className }: { className?: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading content"
      className={cn("space-y-4", className)}
    >
      <span className="sr-only">Loading</span>
      <div className="rounded-2xl border border-border/70 bg-card/80 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Skeleton className="h-5 w-40 rounded-lg" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-20 rounded-lg" />
            <Skeleton className="h-8 w-28 rounded-lg" />
          </div>
        </div>
        <div className="grid gap-4 lg:grid-cols-12 pt-1">
          <Skeleton className="h-64 w-full rounded-2xl lg:col-span-7" />
          <div className="space-y-3 lg:col-span-5">
            <Skeleton className="h-10 w-full rounded-xl" />
            <Skeleton className="h-10 w-full rounded-xl" />
            <Skeleton className="h-28 w-full rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}

function RouteSkeleton() {
  return (
    <section
      role="status"
      aria-busy="true"
      aria-label="Loading tool"
      className="px-3.5 sm:px-6 md:px-10 pt-4 sm:pt-6 pb-12"
    >
      <span className="sr-only">Loading tool</span>
      <div className="max-w-5xl w-full mx-auto space-y-6">
        <div className="space-y-3 border-b border-border/50 pb-4">
          <Skeleton className="h-7 w-28 rounded-xl" />
          <Skeleton className="h-8 w-56 sm:w-72 rounded-xl" />
          <Skeleton className="h-4 w-full max-w-xl rounded-lg" />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-3xl border border-border/70 bg-card/80 p-5 space-y-4">
            <Skeleton className="h-5 w-32 rounded-lg" />
            <Skeleton className="h-4 w-52 rounded-lg" />
            <Skeleton className="h-44 w-full rounded-2xl" />
            <div className="flex gap-2">
              <Skeleton className="h-9 w-24 rounded-xl" />
              <Skeleton className="h-9 w-24 rounded-xl" />
            </div>
          </div>
          <div className="rounded-3xl border border-border/70 bg-card/80 p-5 space-y-4">
            <Skeleton className="h-5 w-28 rounded-lg" />
            <Skeleton className="h-4 w-48 rounded-lg" />
            <Skeleton className="h-44 w-full rounded-2xl" />
          </div>
        </div>
      </div>
    </section>
  );
}

function RowsSkeleton({
  rows = 3,
  className,
}: {
  rows?: number;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading items"
      className={cn("space-y-2.5", className)}
    >
      <span className="sr-only">Loading</span>
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-secondary/20 p-3"
        >
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-3.5 w-36 rounded-md" />
            <Skeleton className="h-4 w-3/4 rounded-md" />
            <Skeleton className="h-3 w-44 rounded-md" />
          </div>
          <Skeleton className="h-8 w-8 shrink-0 rounded-lg" />
        </div>
      ))}
    </div>
  );
}

export { Skeleton, PanelSkeleton, RouteSkeleton, RowsSkeleton };
