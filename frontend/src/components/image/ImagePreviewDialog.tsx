import { useEffect, useId, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Download, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatBytes } from "@/lib/pdf";

export interface PreviewableImage {
  id: string;
  name: string;
  originalBytes: Uint8Array;
  originalSize: number;
  outputBlob: Blob;
  outputFilename: string;
}

interface ImagePreviewDialogProps {
  item: PreviewableImage | null;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
  onDownload: (item: PreviewableImage) => void;
}

export function ImagePreviewDialog({
  item,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  onClose,
  onDownload,
}: ImagePreviewDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutsideRef = useRef(false);
  const titleId = useId();
  const [viewMode, setViewMode] = useState<"converted" | "original">("converted");
  const [urls, setUrls] = useState<{ converted: string; original: string } | null>(null);
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null);

  useEffect(() => {
    setViewMode("converted");
    setDimensions(null);
    if (!item) {
      setUrls(null);
      return;
    }

    const convertedUrl = URL.createObjectURL(item.outputBlob);
    const originalUrl = URL.createObjectURL(new Blob([item.originalBytes as BlobPart]));
    setUrls({ converted: convertedUrl, original: originalUrl });

    return () => {
      URL.revokeObjectURL(convertedUrl);
      URL.revokeObjectURL(originalUrl);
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

  // Arrow-key navigation between converted images while the modal is open.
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

  const activeUrl = urls ? (viewMode === "converted" ? urls.converted : urls.original) : undefined;
  const deltaPct =
    item && item.originalSize > 0
      ? Math.round(((item.outputBlob.size - item.originalSize) / item.originalSize) * 100)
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
      className="image-preview-dialog m-auto w-[min(92vw,58rem)] max-h-[90vh] overflow-hidden rounded-2xl border border-border bg-card p-0 text-card-foreground shadow-2xl"
    >
      {item && (
        <div className="flex max-h-[90vh] flex-col">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
            <div className="min-w-0 flex-1">
              <h2 id={titleId} className="truncate text-sm font-semibold sm:text-base">
                {item.outputFilename}
              </h2>
              <p className="text-xs text-muted-foreground tabular-nums">
                {formatBytes(item.originalSize)} → {formatBytes(item.outputBlob.size)}
                {deltaPct !== 0 && ` (${deltaPct > 0 ? `+${deltaPct}%` : `${deltaPct}%`})`}
                {dimensions ? ` · ${dimensions.width} × ${dimensions.height} px` : ""}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-lg border border-border bg-secondary/40 p-0.5 text-xs">
                <button
                  type="button"
                  aria-pressed={viewMode === "converted"}
                  onClick={() => setViewMode("converted")}
                  className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                    viewMode === "converted"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Converted
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === "original"}
                  onClick={() => setViewMode("original")}
                  className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                    viewMode === "original"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Original
                </button>
              </div>

              <Button size="sm" onClick={() => onDownload(item)}>
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download
              </Button>

              <button
                type="button"
                autoFocus
                onClick={() => dialogRef.current?.close()}
                aria-label="Close image preview"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Image Stage */}
          <div className="relative flex flex-1 items-center justify-center overflow-auto checkerboard-bg p-4 sm:p-6 min-h-[260px]">
            {hasPrev && (
              <button
                type="button"
                onClick={onPrev}
                aria-label="Previous image"
                className="absolute left-3 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card/90 text-foreground shadow-md transition-transform hover:scale-105"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            )}

            {activeUrl && (
              <img
                src={activeUrl}
                alt={`${viewMode === "converted" ? "Converted" : "Original"} preview of ${item.name}`}
                onLoad={(event) => {
                  if (viewMode === "converted") {
                    setDimensions({
                      width: event.currentTarget.naturalWidth,
                      height: event.currentTarget.naturalHeight,
                    });
                  }
                }}
                className="max-h-[65vh] max-w-full rounded-lg object-contain shadow-sm"
              />
            )}

            {hasNext && (
              <button
                type="button"
                onClick={onNext}
                aria-label="Next image"
                className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card/90 text-foreground shadow-md transition-transform hover:scale-105"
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
