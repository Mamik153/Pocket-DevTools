import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PanelToolbarProps {
  /** File name, status, or counts shown on the left (desktop) / top (mobile). */
  summary: ReactNode;
  /** Secondary buttons (e.g. Add more, Clear) — balanced row on mobile, inline on sm+. */
  secondaryActions?: ReactNode;
  /** Primary CTA button (e.g. Export, Download) — full-width on mobile, inline on sm+. */
  primaryAction?: ReactNode;
  className?: string;
}

/**
 * Shared responsive toolbar for uploaded-file panels. Keeps secondary actions in a
 * balanced row and promotes the primary export/download action to full-width on mobile,
 * while collapsing back to a single-row bar on `sm:` and larger viewports.
 */
export function PanelToolbar({
  summary,
  secondaryActions,
  primaryAction,
  className,
}: PanelToolbarProps) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-3 rounded-2xl border border-border bg-card p-3.5 shadow-2xs sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:rounded-xl sm:px-4 sm:py-3",
        className,
      )}
    >
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">{summary}</div>

      {(secondaryActions || primaryAction) && (
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
          {secondaryActions && (
            <div className="flex w-full flex-wrap items-center gap-2 [&>*]:min-w-0 [&>*]:flex-1 sm:w-auto sm:[&>*]:flex-initial">
              {secondaryActions}
            </div>
          )}
          {primaryAction && (
            <div className="flex w-full items-center [&>*]:w-full sm:w-auto sm:[&>*]:w-auto">
              {primaryAction}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
