import { useEffect, useId, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Download, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatBytes } from "@/lib/pdf";

export interface PreviewableImage {
  id: string;
  name: string;
  outputFilename: string;
  outputBlob?: Blob;
  outputUrl?: string;
  outputSize?: number;
  originalBytes?: Uint8Array;
  originalUrl?: string;
  originalSize?: number;
  primaryLabel?: string;
  secondaryLabel?: string;
  subtitle?: string;
  /** CSS class applied inside a checkerboard preview stage (default: checkerboard-bg). */
  transparentStage?: boolean;
}

interface ImagePreviewDialogProps {
  item: PreviewableImage | null;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
  onDownload?: (item: PreviewableImage) => void;
  downloadLabel?: string;
}

export function ImagePreviewDialog({
  item,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  onClose,
  onDownload,
  downloadLabel = "Download",
}: ImagePreviewDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutsideRef = useRef(false);
  const titleId = useId();
  const [viewMode, setViewMode] = useState<"primary" | "secondary">("primary");
  const [urls, setUrls] = useState<{ primary: string; secondary: string | null } | null>(null);
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null);

  useEffect(() => {
    setViewMode("primary");
    setDimensions(null);
    if (!item) {
      setUrls(null);
      return;
    }

    const created: string[] = [];
    let primary = item.outputUrl ?? "";
    if (!primary && item.outputBlob) {
      primary = URL.createObjectURL(item.outputBlob);
      created.push(primary);
    }
    if (!primary) {
      setUrls(null);
      return;
    }

    let secondary: string | null = item.originalUrl ?? null;
    if (!secondary && item.originalBytes) {
      secondary = URL.createObjectURL(new Blob([item.originalBytes as BlobPart]));
      created.push(secondary);
    }

    setUrls({ primary, secondary });

    return () => {
      created.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [item]);

  // Sync native <dialog> modal state with selected item.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (item && !dialog.open) {
      dialog.showModal();
    } else if (!item && dialog.open) {
      dialog.close();
    }
  }, [item]);

  // Arrow-key navigation between previewable images while the modal is open.
  useEffect(() => {
    if (!item) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft" && hasPrev) {
        event.preventDefault();
        onPrev();
      } else if (event.key === "ArrowRight" && hasNext) {
        event.preventDefault();
        onNext();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [item, hasPrev, hasNext, onPrev, onNext]);

  // Light-dismiss fallback for browsers without HTMLDialogElement `closedBy` (e.g. Safari).
  const isOutsideDialog = (event: React.PointerEvent<HTMLDialogElement>, dialog: HTMLDialogElement) => {
    const rect = dialog.getBoundingClientRect();
    return (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    );
  };

  const hasComparison = Boolean(urls?.secondary);
  const activeUrl = urls
    ? viewMode === "primary"
      ? urls.primary
      : (urls.secondary ?? urls.primary)
    : undefined;

  const primaryLabel = item?.primaryLabel ?? "Converted";
  const secondaryLabel = item?.secondaryLabel ?? "Original";
  const outputByteSize = item?.outputSize ?? item?.outputBlob?.size;
  const originalByteSize = item?.originalSize;
  const deltaPct =
    outputByteSize !== undefined && originalByteSize && originalByteSize > 0
      ? Math.round(((outputByteSize - originalByteSize) / originalByteSize) * 100)
      : 0;

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: "any" } as Record<string, string>)}
      aria-labelledby={titleId}
      onClose={onClose}
      onPointerDown={(event) => {
        if ("closedBy" in HTMLDialogElement.prototype) return;
        pressedOutsideRef.current = isOutsideDialog(event, event.currentTarget);
      }}
      onPointerUp={(event) => {
        if ("closedBy" in HTMLDialogElement.prototype) return;
        if (pressedOutsideRef.current && isOutsideDialog(event, event.currentTarget)) {
          event.currentTarget.close();
        }
        pressedOutsideRef.current = false;
      }}
      className="image-preview-dialog m-auto w-[min(94vw,58rem)] max-h-[90dvh] overflow-hidden rounded-2xl border border-border bg-card p-0 text-card-foreground shadow-2xl"
    >
      {item && (
        <div className="flex max-h-[90dvh] flex-col">
          {/* Header */}
          <div className="flex shrink-0 flex-col gap-2.5 border-b border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start justify-between gap-2 sm:flex-1">
              <div className="min-w-0 flex-1">
                <h2 id={titleId} className="truncate text-sm font-semibold sm:text-base">
                  {item.outputFilename}
                </h2>
                <p className="truncate text-xs text-muted-foreground tabular-nums">
                  {item.subtitle ? (
                    <>
                      {item.subtitle}
                      {dimensions ? ` · ${dimensions.width} × ${dimensions.height} px` : ""}
                    </>
                  ) : originalByteSize !== undefined && outputByteSize !== undefined ? (
                    <>
                      {formatBytes(originalByteSize)} → {formatBytes(outputByteSize)}
                      {deltaPct !== 0 && ` (${deltaPct > 0 ? `+${deltaPct}%` : `${deltaPct}%`})`}
                      {dimensions ? ` · ${dimensions.width} × ${dimensions.height} px` : ""}
                    </>
                  ) : (
                    <>
                      {outputByteSize !== undefined ? formatBytes(outputByteSize) : ""}
                      {outputByteSize !== undefined && dimensions ? " · " : ""}
                      {dimensions ? `${dimensions.width} × ${dimensions.height} px` : ""}
                    </>
                  )}
                </p>
              </div>

              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                aria-label="Close image preview"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground sm:hidden"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
              {hasComparison && (
                <div className="inline-flex rounded-lg border border-border bg-secondary/40 p-0.5 text-xs">
                  <button
                    type="button"
                    aria-pressed={viewMode === "primary"}
                    onClick={() => setViewMode("primary")}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                      viewMode === "primary"
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {primaryLabel}
                  </button>
                  <button
                    type="button"
                    aria-pressed={viewMode === "secondary"}
                    onClick={() => setViewMode("secondary")}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                      viewMode === "secondary"
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {secondaryLabel}
                  </button>
                </div>
              )}

              <div className="ml-auto flex items-center gap-2 sm:ml-0">
                {onDownload && (
                  <Button size="sm" className="h-8 sm:h-9" onClick={() => onDownload(item)}>
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    {downloadLabel}
                  </Button>
                )}

                <button
                  type="button"
                  autoFocus
                  onClick={() => dialogRef.current?.close()}
                  aria-label="Close image preview"
                  className="hidden h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground sm:inline-flex"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* Image Stage */}
          <div
            className={`relative flex min-h-0 flex-1 overflow-hidden ${
              item.transparentStage === false ? "bg-secondary/30" : "checkerboard-bg"
            }`}
          >
            {hasPrev && (
              <button
                type="button"
                onClick={onPrev}
                aria-label="Previous image"
                className="absolute left-2.5 sm:left-3 top-1/2 z-10 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card/90 text-foreground shadow-md backdrop-blur-sm transition-transform hover:scale-105"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            )}

            <div className="flex min-h-[220px] w-full flex-1 items-center justify-center overflow-auto p-4 sm:p-6">
              {activeUrl && (
                <img
                  src={activeUrl}
                  alt={`${viewMode === "primary" ? primaryLabel : secondaryLabel} preview of ${item.name}`}
                  onLoad={(event) => {
                    if (viewMode === "primary") {
                      setDimensions({
                        width: event.currentTarget.naturalWidth,
                        height: event.currentTarget.naturalHeight,
                      });
                    }
                  }}
                  className={`max-h-[62dvh] max-w-full rounded-lg object-contain shadow-sm ${
                    item.transparentStage === false ? "bg-white" : ""
                  }`}
                />
              )}
            </div>

            {hasNext && (
              <button
                type="button"
                onClick={onNext}
                aria-label="Next image"
                className="absolute right-2.5 sm:right-3 top-1/2 z-10 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card/90 text-foreground shadow-md backdrop-blur-sm transition-transform hover:scale-105"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}
