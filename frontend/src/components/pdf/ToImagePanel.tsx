import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, Expand, FileArchive, Loader2, RefreshCw, X } from "lucide-react";
import { FileDropzone, type AcceptedFile } from "@/components/common/FileDropzone";
import { FileSizePreview } from "@/components/common/FileSizePreview";
import { PanelToolbar } from "@/components/common/PanelToolbar";
import { ImagePreviewDialog, type PreviewableImage } from "@/components/image/ImagePreviewDialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { downloadBlob, formatBytes, inspectPdf, renderPdfToImages, zipFiles, type RenderedPage } from "@/lib/pdf";

const DPI_PRESETS = [
  { dpi: 72, label: "72 DPI (screen)" },
  { dpi: 150, label: "150 DPI (print)" },
  { dpi: 300, label: "300 DPI (high)" },
];

export function ToImagePanel({ onActiveChange }: { onActiveChange?: (active: boolean) => void } = {}) {
  const [file, setFile] = useState<AcceptedFile | null>(null);
  useEffect(() => {
    onActiveChange?.(file !== null);
  }, [file, onActiveChange]);

  const [format, setFormat] = useState<"png" | "jpeg">("png");
  const [dpi, setDpi] = useState(150);
  const [quality, setQuality] = useState(0.85);
  const [pages, setPages] = useState<RenderedPage[]>([]);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [previewPageNumber, setPreviewPageNumber] = useState<number | null>(null);
  // Generation counter: guards against a superseded drop/re-render resolving
  // after a newer one and overwriting its result. Same pattern as UnlockPanel.
  const requestIdRef = useRef(0);

  // Object URLs are not garbage collected. Revoke them when they are replaced.
  useEffect(() => () => pages.forEach((page) => URL.revokeObjectURL(page.url)), [pages]);

  const render = useCallback(
    async (target: AcceptedFile) => {
      const requestId = ++requestIdRef.current;
      setFailure(null);
      setProgress({ done: 0, total: 0 });

      // Detect a locked file up front rather than guessing from a caught render
      // failure — that catch-all also fires for corrupt files, OOM, and decode
      // failures, where "unlock it first" is actively misleading advice.
      try {
        const info = await inspectPdf(target.bytes);
        if (requestId !== requestIdRef.current) return;
        if (info.isEncrypted) {
          setPages([]);
          setFailure("This PDF is locked. Unlock it in the Unlock tool first.");
          setProgress(null);
          return;
        }
      } catch {
        if (requestId !== requestIdRef.current) return;
        setPages([]);
        setFailure("This PDF could not be read. It may be corrupt or unreadable.");
        setProgress(null);
        return;
      }

      try {
        const rendered = await renderPdfToImages(target.bytes, {
          dpi,
          format,
          quality,
          onProgress: (done, total) => {
            // renderPdfToImages cleans up its URLs when this cancels an old preview.
            if (requestId !== requestIdRef.current) throw new Error("Preview superseded");
            setProgress({ done, total });
          },
        });
        if (requestId !== requestIdRef.current) {
          // A newer request already won; this batch has no owner left to
          // revoke it via the [pages] effect, so revoke it here.
          rendered.forEach((page) => URL.revokeObjectURL(page.url));
          return;
        }
        setPages(rendered);
      } catch {
        if (requestId !== requestIdRef.current) return;
        setFailure("This PDF could not be rendered. It may be corrupt or unreadable.");
      } finally {
        if (requestId === requestIdRef.current) setProgress(null);
      }
    },
    [dpi, format, quality],
  );

  useEffect(() => {
    if (!file) return;
    setFailure(null);
    setProgress({ done: 0, total: 0 });
    const timer = window.setTimeout(() => void render(file), 300);
    return () => {
      window.clearTimeout(timer);
      requestIdRef.current += 1;
    };
  }, [file, render]);

  const baseName = file?.name.replace(/\.pdf$/i, "") ?? "page";
  const extension = format === "png" ? "png" : "jpg";
  // Pad to the width of the total page count so a 1000+ page document still
  // sorts correctly ("0999" < "1000"), not a fixed 3 digits.
  const pageNumberWidth = String(pages.length).length;
  const pageFileName = useCallback(
    (pageNumber: number) =>
      `${baseName}-${String(pageNumber).padStart(pageNumberWidth, "0")}.${extension}`,
    [baseName, extension, pageNumberWidth],
  );

  const previewItems = useMemo<PreviewableImage[]>(
    () =>
      pages.map((page) => ({
        id: String(page.pageNumber),
        name: `Page ${page.pageNumber}`,
        outputFilename: pageFileName(page.pageNumber),
        outputBlob: page.blob,
        outputUrl: page.url,
        outputSize: page.blob.size,
        subtitle: `Page ${page.pageNumber} of ${pages.length} · ${formatBytes(page.blob.size)}`,
        transparentStage: false,
      })),
    [pages, pageFileName],
  );

  const activePreviewIdx =
    previewPageNumber === null
      ? -1
      : previewItems.findIndex((item) => item.id === String(previewPageNumber));
  const activePreview = activePreviewIdx >= 0 ? previewItems[activePreviewIdx] : null;

  const handleDownloadZip = async () => {
    if (pages.length === 0) return;
    const zipped = await zipFiles(
      pages.map((page) => ({
        name: pageFileName(page.pageNumber),
        blob: page.blob,
      })),
    );
    downloadBlob(new Blob([zipped as BlobPart], { type: "application/zip" }), `${baseName}-images.zip`);
  };

  const renderOptionsForm = (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="to-image-format">Format</Label>
        <Select value={format} onValueChange={(v) => setFormat(v as "png" | "jpeg")}>
          <SelectTrigger id="to-image-format" className="w-full" aria-label="Format">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="png">PNG (lossless)</SelectItem>
            <SelectItem value="jpeg">JPEG (smaller)</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="to-image-dpi">Resolution</Label>
        <Select value={String(dpi)} onValueChange={(v) => setDpi(Number(v))}>
          <SelectTrigger id="to-image-dpi" className="w-full" aria-label="Resolution">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DPI_PRESETS.map((preset) => (
              <SelectItem key={preset.dpi} value={String(preset.dpi)}>
                {preset.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {format === "jpeg" && (
        <div className="space-y-1.5">
          <Label htmlFor="jpeg-quality">
            JPEG quality <span className="tabular-nums">{Math.round(quality * 100)}%</span>
          </Label>
          <input
            id="jpeg-quality"
            type="range"
            min={0.3}
            max={1}
            step={0.05}
            value={quality}
            onChange={(event) => setQuality(Number(event.target.value))}
            className="w-full"
          />
        </div>
      )}

      {file && (
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => void render(file)}
          disabled={progress !== null}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${progress ? "animate-spin" : ""}`} aria-hidden="true" />
          Re-render pages
        </Button>
      )}
    </div>
  );

  if (!file) {
    return (
      <div className="space-y-4">
        <FileDropzone
          label="Drop a PDF here, or click to choose"
          onAccept={([accepted]) => {
            setPages([]);
            setPreviewPageNumber(null);
            setFile(accepted);
          }}
        />
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="grid gap-4 sm:grid-cols-3 items-end">
            <div className="space-y-1.5">
              <Label htmlFor="to-image-format">Format</Label>
              <Select value={format} onValueChange={(v) => setFormat(v as "png" | "jpeg")}>
                <SelectTrigger id="to-image-format" aria-label="Format">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="png">PNG (lossless)</SelectItem>
                  <SelectItem value="jpeg">JPEG (smaller)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="to-image-dpi">Resolution</Label>
              <Select value={String(dpi)} onValueChange={(v) => setDpi(Number(v))}>
                <SelectTrigger id="to-image-dpi" aria-label="Resolution">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DPI_PRESETS.map((preset) => (
                    <SelectItem key={preset.dpi} value={String(preset.dpi)}>
                      {preset.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {format === "jpeg" && (
              <div className="space-y-1.5">
                <Label htmlFor="jpeg-quality">
                  JPEG quality <span className="tabular-nums">{Math.round(quality * 100)}%</span>
                </Label>
                <input
                  id="jpeg-quality"
                  type="range"
                  min={0.3}
                  max={1}
                  step={0.05}
                  value={quality}
                  onChange={(event) => setQuality(Number(event.target.value))}
                  className="w-full"
                />
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PanelToolbar
        summary={
          <div className="min-w-0 space-y-0.5">
            <p className="truncate text-sm font-medium">{file.name}</p>
            <div className="text-xs text-muted-foreground tabular-nums" aria-live="polite" aria-atomic="true">
              {progress ? (
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" aria-hidden="true" />
                  {progress.total === 0
                    ? "Opening document…"
                    : `Rendering page ${progress.done} of ${progress.total}`}
                </span>
              ) : (
                <>
                  {pages.length} page image{pages.length === 1 ? "" : "s"} ·{" "}
                  <FileSizePreview
                    originalSize={file.size}
                    outputSize={pages.length > 0 ? pages.reduce((t, p) => t + p.blob.size, 0) : undefined}
                  />
                </>
              )}
            </div>
          </div>
        }
        secondaryActions={
          <>
            <FileDropzone
              compact
              label="Change PDF"
              onAccept={([accepted]) => {
                setPages([]);
                setPreviewPageNumber(null);
                setFile(accepted);
              }}
            />
            <Button
              variant="outline"
              size="sm"
              className="sm:border-transparent sm:bg-transparent sm:shadow-none sm:hover:bg-secondary/50"
              onClick={() => {
                requestIdRef.current += 1;
                setFile(null);
                setPages([]);
                setFailure(null);
                setProgress(null);
                setPreviewPageNumber(null);
              }}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </Button>
          </>
        }
        primaryAction={
          pages.length > 0 ? (
            <Button
              size="sm"
              className="h-10 sm:h-9"
              onClick={() => void handleDownloadZip()}
              disabled={progress !== null}
            >
              <FileArchive className="h-4 w-4" aria-hidden="true" />
              Download ZIP ({pages.length})
            </Button>
          ) : undefined
        }
      />

      {failure && (
        <p role="alert" className="text-sm text-destructive">
          {failure}
        </p>
      )}

      {/* Results-first split layout: rendered images left, export settings right */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-8">
          {pages.length === 0 && progress ? (
            <div
              role="status"
              aria-busy="true"
              aria-label={
                progress.total === 0
                  ? "Opening PDF pages"
                  : `Rendering page ${progress.done} of ${progress.total}`
              }
              className="space-y-3"
            >
              <span className="sr-only">
                {progress.total === 0
                  ? "Opening PDF pages"
                  : `Rendering page ${progress.done} of ${progress.total}`}
              </span>
              {progress.total > 0 && (
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full bg-primary transition-all duration-300"
                    style={{
                      width: `${Math.round((progress.done / progress.total) * 100)}%`,
                    }}
                  />
                </div>
              )}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {Array.from({ length: Math.min(Math.max(progress.total, 3), 6) }).map((_, index) => (
                  <div
                    key={index}
                    className="overflow-hidden rounded-xl border border-border bg-card p-2 space-y-2"
                  >
                    <Skeleton className="aspect-[3/4] w-full rounded-lg" />
                    <div className="flex items-center justify-between gap-2 px-1">
                      <Skeleton className="h-3.5 w-14 rounded-md" />
                      <Skeleton className="h-7 w-7 rounded-lg" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {pages.map((page) => (
                <li
                  key={page.pageNumber}
                  className="group overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-primary/40"
                >
                  <button
                    type="button"
                    aria-label={`Preview Page ${page.pageNumber}`}
                    onClick={() => setPreviewPageNumber(page.pageNumber)}
                    className="relative flex aspect-[3/4] w-full items-center justify-center overflow-hidden border-b border-border bg-secondary/20 p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <img
                      src={page.url}
                      alt={`Page ${page.pageNumber}`}
                      className="max-h-full max-w-full rounded bg-white object-contain shadow-sm transition-transform duration-200 group-hover:scale-[1.02]"
                    />
                    <span className="pointer-events-none absolute right-2 top-2 inline-flex items-center gap-1 rounded-md border border-border bg-card/90 px-2 py-0.5 text-[11px] font-medium text-foreground shadow-sm backdrop-blur sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100">
                      <Expand className="h-3 w-3" aria-hidden="true" />
                      Preview
                    </span>
                  </button>
                  <div className="flex items-center justify-between gap-2 px-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium">Page {page.pageNumber}</p>
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        {formatBytes(page.blob.size)}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={`Download Page ${page.pageNumber}`}
                      onClick={() => downloadBlob(page.blob, pageFileName(page.pageNumber))}
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <aside className="rounded-xl border border-border bg-card p-4 lg:sticky lg:top-4 lg:col-span-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Output Settings
          </h3>
          {renderOptionsForm}
        </aside>
      </div>

      <ImagePreviewDialog
        item={activePreview}
        hasPrev={activePreviewIdx > 0}
        hasNext={activePreviewIdx >= 0 && activePreviewIdx < previewItems.length - 1}
        onPrev={() => {
          if (activePreviewIdx > 0) {
            setPreviewPageNumber(Number(previewItems[activePreviewIdx - 1].id));
          }
        }}
        onNext={() => {
          if (activePreviewIdx < previewItems.length - 1) {
            setPreviewPageNumber(Number(previewItems[activePreviewIdx + 1].id));
          }
        }}
        onClose={() => setPreviewPageNumber(null)}
        onDownload={(item) => {
          if (item.outputBlob) downloadBlob(item.outputBlob, item.outputFilename);
        }}
      />
    </div>
  );
}
