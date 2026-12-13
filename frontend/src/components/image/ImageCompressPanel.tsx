import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { play } from "cuelume";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,
  Plus,
  Trash2,
  X,
  ZoomIn,
} from "lucide-react";
import { FileDropzone, type AcceptedFile } from "@/components/common/FileDropzone";
import { FileSizePreview } from "@/components/common/FileSizePreview";
import { PanelToolbar } from "@/components/common/PanelToolbar";
import { ImageCompressOptions } from "@/components/image/ImageCompressOptions";
import {
  ImagePreviewDialog,
  type PreviewableImage,
} from "@/components/image/ImagePreviewDialog";
import { ImageThumbnail } from "@/components/image/ImageThumbnail";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { dedupeNames, isConvertibleImage, sniffImageFormat } from "@/lib/image";
import {
  compressedOutputName,
  DEFAULT_COMPRESS_SETTINGS,
  EXTENSION_BY_FORMAT,
  resizeAndCompressImage,
  type CompressOutcome,
  type ImageCompressSettings,
} from "@/lib/imageCompress";
import { downloadBlob, formatBytes, zipFiles } from "@/lib/pdf";

interface RowResult {
  outcome: CompressOutcome | null;
  error: string | null;
}

const formatTargetChip = (targetBytes: number): string => {
  if (targetBytes >= 1_000_000 && targetBytes % 1_000_000 === 0) {
    return `< ${targetBytes / 1_000_000} MB`;
  }
  if (targetBytes >= 1_000_000) {
    return `< ${(targetBytes / 1_000_000).toFixed(1).replace(/\.0$/, "")} MB`;
  }
  return `< ${Math.round(targetBytes / 1000)} KB`;
};

export function ImageCompressPanel({
  onActiveChange,
}: {
  onActiveChange?: (active: boolean) => void;
} = {}) {
  const [files, setFiles] = useState<AcceptedFile[]>([]);
  const [results, setResults] = useState<Record<string, RowResult>>({});
  const [settings, setSettings] = useState<ImageCompressSettings>(DEFAULT_COMPRESS_SETTINGS);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [addError, setAddError] = useState<string | null>(null);
  const addInputRef = useRef<HTMLInputElement>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    onActiveChange?.(files.length > 0);
  }, [files.length, onActiveChange]);

  const addFiles = useCallback((incoming: AcceptedFile[]) => {
    setFiles((current) => [...current, ...incoming]);
    play("open", { theme: "bubble", emphasis: "subtle" });
  }, []);

  const handleMoreInput = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const accepted: AcceptedFile[] = [];
    const rejected: string[] = [];
    for (const file of Array.from(fileList)) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (!isConvertibleImage(bytes)) {
        rejected.push(file.name);
        continue;
      }
      accepted.push({
        id: crypto.randomUUID(),
        name: file.name,
        size: file.size,
        bytes,
      });
    }
    setAddError(
      rejected.length > 0 ? `Skipped unsupported file(s): ${rejected.join(", ")}` : null,
    );
    if (accepted.length > 0) addFiles(accepted);
  };

  const run = useCallback(
    async (current: AcceptedFile[], activeSettings: ImageCompressSettings) => {
      const requestId = ++requestIdRef.current;
      setProgress({ done: 0, total: current.length });

      for (let index = 0; index < current.length; index += 1) {
        if (requestId !== requestIdRef.current) return;
        const row = current[index];
        let outcome: CompressOutcome | null = null;
        let error: string | null = null;
        try {
          outcome = await resizeAndCompressImage(row.bytes, activeSettings);
        } catch (cause) {
          error = cause instanceof Error ? cause.message : "This image could not be processed.";
        }
        if (requestId !== requestIdRef.current) return;
        setResults((prev) => ({ ...prev, [row.id]: { outcome, error } }));
        setProgress({ done: index + 1, total: current.length });
      }

      if (requestId === requestIdRef.current) setProgress(null);
    },
    [],
  );

  useEffect(() => {
    setResults({});
    setProgress(files.length > 0 ? { done: 0, total: files.length } : null);
    const timer = window.setTimeout(() => {
      if (files.length > 0) void run(files, settings);
    }, 250);
    return () => {
      window.clearTimeout(timer);
      requestIdRef.current += 1;
    };
  }, [files, settings, run]);

  const onSettingsChange = (patch: Partial<ImageCompressSettings>) => {
    setSettings((current) => ({ ...current, ...patch }));
  };

  const rows = useMemo(
    () =>
      files.map((file) => {
        const format = sniffImageFormat(file.bytes);
        const res = results[file.id];
        return {
          ...file,
          outcome: res?.outcome ?? null,
          error: res?.error ?? null,
          note:
            format === "gif" || format === "webp"
              ? "Animated sources process their first frame."
              : null,
        };
      }),
    [files, results],
  );

  const completed = rows.filter((row) => row.outcome);
  const hasSvg = rows.some((row) => sniffImageFormat(row.bytes) === "svg");
  const settled = rows.length > 0 && rows.every((row) => row.outcome || row.error);
  const canDownload = settled && completed.length > 0 && progress === null;

  const rowOutputFilename = (row: (typeof rows)[number]): string => {
    if (!row.outcome) return row.name;
    const resized =
      row.outcome.outputWidth !== row.outcome.originalWidth ||
      row.outcome.outputHeight !== row.outcome.originalHeight;
    return compressedOutputName(row.name, row.outcome.outputFormat, resized);
  };

  const previewItems: PreviewableImage[] = useMemo(
    () =>
      completed.map((row) => {
        const outcome = row.outcome as CompressOutcome;
        const resized =
          outcome.outputWidth !== outcome.originalWidth ||
          outcome.outputHeight !== outcome.originalHeight;
        return {
          id: row.id,
          name: row.name,
          originalBytes: row.bytes,
          originalSize: row.size,
          outputBlob: outcome.blob,
          outputFilename: compressedOutputName(row.name, outcome.outputFormat, resized),
          primaryLabel: "Compressed",
          secondaryLabel: "Original",
        };
      }),
    [completed],
  );

  const activePreviewIdx = previewItems.findIndex((item) => item.id === previewId);
  const activePreviewItem = activePreviewIdx >= 0 ? previewItems[activePreviewIdx] : null;

  const onDownloadAll = async () => {
    if (completed.length === 1) {
      const [only] = completed;
      downloadBlob((only.outcome as CompressOutcome).blob, rowOutputFilename(only));
      play("success", { emphasis: "subtle" });
      return;
    }
    const names = dedupeNames(completed.map((row) => rowOutputFilename(row)));
    const zip = await zipFiles(
      completed.map((row, index) => ({
        name: names[index],
        blob: (row.outcome as CompressOutcome).blob,
      })),
    );
    downloadBlob(
      new Blob([zip as BlobPart], { type: "application/zip" }),
      "compressed-images.zip",
    );
    play("success", { emphasis: "subtle" });
  };

  if (rows.length === 0) {
    return (
      <div className="space-y-4">
        <FileDropzone
          kind="convertible"
          multiple
          label="Drop images here, or click to choose"
          onAccept={addFiles}
        />

        <p className="text-sm text-muted-foreground">
          JPEG, PNG, WebP, AVIF, GIF, BMP, and SVG supported. Everything runs locally in your
          browser — no file is ever uploaded.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <input
        ref={addInputRef}
        type="file"
        accept="image/*,.svg"
        multiple
        className="sr-only"
        onChange={(event) => {
          void handleMoreInput(event.target.files);
          event.target.value = "";
        }}
      />

      <PanelToolbar
        summary={
          <div className="space-y-0.5">
            <p className="text-sm font-medium tabular-nums" aria-live="polite">
              {progress
                ? `Optimizing ${progress.done} of ${progress.total}…`
                : `${completed.length} of ${rows.length} ready`}
            </p>
            <p className="text-xs text-muted-foreground" aria-live="polite" aria-atomic="true">
              <FileSizePreview
                originalSize={rows.reduce((total, row) => total + row.size, 0)}
                outputSize={
                  completed.length === rows.length
                    ? completed.reduce((total, row) => total + (row.outcome?.blob.size ?? 0), 0)
                    : undefined
                }
                pending={progress !== null}
              />
            </p>
          </div>
        }
        secondaryActions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => addInputRef.current?.click()}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add more
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="sm:border-transparent sm:bg-transparent sm:shadow-none sm:hover:bg-secondary/50"
              onClick={() => {
                setFiles([]);
                setPreviewId(null);
                setAddError(null);
              }}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Clear
            </Button>
          </>
        }
        primaryAction={
          canDownload ? (
            <Button size="sm" className="h-10 sm:h-9" onClick={() => void onDownloadAll()}>
              <Download className="h-4 w-4" aria-hidden="true" />
              {completed.length > 1 ? `Download ZIP (${completed.length})` : "Download"}
            </Button>
          ) : (
            <Button
              size="sm"
              className="h-10 sm:h-9"
              onClick={() => void run(rows, settings)}
              disabled={progress !== null}
            >
              {progress ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              Compress
            </Button>
          )
        }
      />

      {addError && (
        <p role="alert" className="text-sm text-destructive">
          {addError}
        </p>
      )}

      {settled && rows.some((row) => row.error) && (
        <p className="text-xs text-destructive">
          Some files failed. Check individual cards below for details.
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <div className="min-w-0 space-y-2 lg:col-span-8">
          {rows.length > 1 && (
            <div className="flex items-center justify-between text-xs text-muted-foreground sm:hidden">
              <span className="font-medium tabular-nums">{rows.length} images</span>
              <span>Swipe to browse →</span>
            </div>
          )}
          <ul
            className={cn(
              "stagger-list",
              rows.length > 1
                ? "-mx-3.5 flex gap-3.5 overflow-x-auto snap-x snap-mandatory hide-scrollbar px-3.5 scroll-px-3.5 pb-1 sm:mx-0 sm:px-0 sm:pb-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible"
                : "grid gap-4 sm:grid-cols-2",
            )}
          >
            {rows.map((row) => {
              const outcome = row.outcome;
              const outName = rowOutputFilename(row);
              const resolutionKept =
                outcome &&
                outcome.outputWidth === outcome.originalWidth &&
                outcome.outputHeight === outcome.originalHeight;

              return (
                <li
                  key={row.id}
                  className={cn(
                    "flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xs transition-colors hover:border-primary/35",
                    rows.length > 1 && "w-[84vw] max-w-[320px] shrink-0 snap-start sm:w-auto sm:max-w-none",
                  )}
                >
                {outcome ? (
                  <button
                    type="button"
                    onClick={() => setPreviewId(row.id)}
                    aria-label={`Preview ${outName}`}
                    className="group relative flex h-44 w-full items-center justify-center overflow-hidden border-b border-border checkerboard-bg p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <ImageThumbnail
                      blob={outcome.blob}
                      alt={`Optimized preview of ${row.name}`}
                      className="h-full w-full border-0 rounded-none transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:group-hover:scale-100"
                    />
                    <span className="pointer-events-none absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full border border-border/80 bg-card/90 px-2.5 py-1 text-[11px] font-medium text-foreground shadow-sm opacity-90 transition-opacity group-hover:opacity-100">
                      <ZoomIn className="h-3 w-3 text-primary" aria-hidden="true" />
                      Preview
                    </span>
                  </button>
                ) : (
                  <div className="flex h-44 w-full items-center justify-center border-b border-border bg-secondary/25 p-4 text-xs text-muted-foreground">
                    {row.error ? (
                      <span role="alert" className="text-center text-destructive">
                        {row.error}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
                        Optimizing…
                      </span>
                    )}
                  </div>
                )}

                <div className="flex flex-1 flex-col justify-between gap-3 p-3.5 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="truncate font-medium" title={row.name}>
                        {row.name}
                      </p>
                      <div className="text-xs text-muted-foreground">
                        <FileSizePreview
                          originalSize={row.size}
                          outputSize={outcome?.blob.size}
                          pending={!outcome && !row.error}
                        />
                      </div>

                      {outcome && (
                        <p className="text-[11px] text-muted-foreground tabular-nums">
                          {resolutionKept
                            ? `${outcome.outputWidth} × ${outcome.outputHeight} px · Resolution kept`
                            : `${outcome.originalWidth} × ${outcome.originalHeight} → ${outcome.outputWidth} × ${outcome.outputHeight} px`}
                        </p>
                      )}

                      {outcome && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          <span className="rounded-md bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-foreground">
                            {EXTENSION_BY_FORMAT[outcome.outputFormat]}
                          </span>

                          {outcome.qualityUsed !== null && !outcome.keptOriginal && (
                            <span className="rounded-md bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
                              Q {Math.round(outcome.qualityUsed * 100)}%
                            </span>
                          )}

                          {outcome.targetBytes !== null && outcome.targetMet && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              {outcome.keptOriginal
                                ? "Already under target"
                                : formatTargetChip(outcome.targetBytes)}
                            </span>
                          )}

                          {outcome.targetBytes !== null && !outcome.targetMet && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                              Min at full res ({formatBytes(outcome.blob.size)})
                            </span>
                          )}

                          {outcome.downscaledToFit && (
                            <span className="rounded-md bg-blue-500/12 px-1.5 py-0.5 text-[10px] font-medium text-blue-700 dark:text-blue-300">
                              Auto-scaled to fit
                            </span>
                          )}
                        </div>
                      )}

                      {row.note && !row.error && (
                        <p className="text-[11px] text-muted-foreground">{row.note}</p>
                      )}
                    </div>

                    <button
                      data-cuelume-tap=""
                      type="button"
                      aria-label={`Remove ${row.name}`}
                      onClick={() =>
                        setFiles((current) => current.filter((entry) => entry.id !== row.id))
                      }
                      className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  {outcome && (
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => setPreviewId(row.id)}
                      >
                        <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                        Preview
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="flex-1"
                        onClick={() => downloadBlob(outcome.blob, outName)}
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        {EXTENSION_BY_FORMAT[outcome.outputFormat].toUpperCase()}
                      </Button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
          </ul>
        </div>

        <aside className="min-w-0 space-y-4 lg:col-span-4 lg:sticky lg:top-4">
          <ImageCompressOptions
            sidebar
            settings={settings}
            hasSvg={hasSvg}
            onChange={onSettingsChange}
          />
          <FileDropzone
            kind="convertible"
            multiple
            label="Drop more images to add"
            onAccept={addFiles}
          />
        </aside>
      </div>

      <ImagePreviewDialog
        item={activePreviewItem}
        hasPrev={activePreviewIdx > 0}
        hasNext={activePreviewIdx >= 0 && activePreviewIdx < previewItems.length - 1}
        onPrev={() => {
          if (activePreviewIdx > 0) setPreviewId(previewItems[activePreviewIdx - 1].id);
        }}
        onNext={() => {
          if (activePreviewIdx >= 0 && activePreviewIdx < previewItems.length - 1) {
            setPreviewId(previewItems[activePreviewIdx + 1].id);
          }
        }}
        onClose={() => setPreviewId(null)}
        onDownload={(item) => {
          if (item.outputBlob) downloadBlob(item.outputBlob, item.outputFilename);
        }}
      />
    </div>
  );
}
