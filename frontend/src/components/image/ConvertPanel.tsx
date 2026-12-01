import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, Loader2, Plus, Trash2, X, ZoomIn } from "lucide-react";
import { FileDropzone, type AcceptedFile } from "@/components/common/FileDropzone";
import { FileSizePreview } from "@/components/common/FileSizePreview";
import { PanelToolbar } from "@/components/common/PanelToolbar";
import { ConvertOptions } from "@/components/image/ConvertOptions";
import {
  ImagePreviewDialog,
  type PreviewableImage,
} from "@/components/image/ImagePreviewDialog";
import { ImageThumbnail } from "@/components/image/ImageThumbnail";
import { Button } from "@/components/ui/button";
import {
  convertImage,
  dedupeNames,
  isConvertibleImage,
  outputName,
  sniffImageFormat,
  DEFAULT_ICO_SIZES,
  DEFAULT_SVG_RENDER_PX,
  type ConvertSettings,
  type ConvertTarget,
} from "@/lib/image";
import { downloadBlob, zipFiles } from "@/lib/pdf";

interface Result {
  output: Blob | null;
  error: string | null;
}

const initialSettings = (target: ConvertTarget): ConvertSettings => ({
  target,
  quality: 0.92,
  // JPEG cannot store alpha, so it starts on a white ground; the rest keep it.
  backdrop: target === "jpeg" ? "#ffffff" : null,
  maxWidth: null,
  maxHeight: null,
  icoSizes: [...DEFAULT_ICO_SIZES],
  svgRenderSize: DEFAULT_SVG_RENDER_PX,
});

export function ConvertPanel({
  target,
  onActiveChange,
}: {
  target: ConvertTarget;
  onActiveChange?: (active: boolean) => void;
}) {
  const [files, setFiles] = useState<AcceptedFile[]>([]);
  const [results, setResults] = useState<Record<string, Result>>({});
  const [settings, setSettings] = useState<ConvertSettings>(() => initialSettings(target));
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [addError, setAddError] = useState<string | null>(null);
  const addInputRef = useRef<HTMLInputElement>(null);
  // Generation counter: guards against a superseded run resolving after a newer
  // one. Same pattern as ImageToPdfPanel, UnlockPanel and CompressPanel.
  const requestIdRef = useRef(0);

  useEffect(() => {
    onActiveChange?.(files.length > 0);
  }, [files.length, onActiveChange]);

  const addFiles = useCallback((incoming: AcceptedFile[]) => {
    setFiles((current) => [...current, ...incoming]);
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

  const run = useCallback(async (current: AcceptedFile[], activeSettings: ConvertSettings) => {
    const requestId = ++requestIdRef.current;
    setProgress({ done: 0, total: current.length });

    // Sequential on purpose: converting thirty large images in parallel is how
    // a tab runs out of memory.
    for (let index = 0; index < current.length; index += 1) {
      if (requestId !== requestIdRef.current) return;
      const row = current[index];
      let output: Blob | null = null;
      let error: string | null = null;
      try {
        output = await convertImage(row.bytes, activeSettings);
      } catch (cause) {
        error = cause instanceof Error ? cause.message : "This image could not be converted.";
      }
      if (requestId !== requestIdRef.current) return;
      // One bad file fails its own row; the rest of the batch carries on.
      setResults((current) => ({ ...current, [row.id]: { output, error } }));
      setProgress({ done: index + 1, total: current.length });
    }

    if (requestId === requestIdRef.current) setProgress(null);
  }, []);

  useEffect(() => {
    setResults({});
    setProgress(files.length > 0 ? { done: 0, total: files.length } : null);
    // Coalesce slider events before decoding full-resolution images.
    const timer = window.setTimeout(() => {
      if (files.length > 0) void run(files, settings);
    }, 250);
    return () => {
      window.clearTimeout(timer);
      requestIdRef.current += 1;
    };
  }, [files, settings, run]);

  const onSettingsChange = (patch: Partial<ConvertSettings>) => {
    setSettings((current) => ({ ...current, ...patch }));
  };

  const rows = useMemo(
    () =>
      files.map((file) => {
        const format = sniffImageFormat(file.bytes);
        return {
          ...file,
          output: results[file.id]?.output ?? null,
          error: results[file.id]?.error ?? null,
          note:
            format === "gif" || format === "webp"
              ? "Animated sources convert their first frame."
              : null,
        };
      }),
    [files, results],
  );

  const converted = rows.filter((row) => row.output);
  const hasSvg = rows.some((row) => sniffImageFormat(row.bytes) === "svg");
  const settled = rows.length > 0 && rows.every((row) => row.output || row.error);
  const canDownload = settled && converted.length > 0 && progress === null;

  const previewItems: PreviewableImage[] = useMemo(
    () =>
      converted.map((row) => ({
        id: row.id,
        name: row.name,
        originalBytes: row.bytes,
        originalSize: row.size,
        outputBlob: row.output as Blob,
        outputFilename: outputName(row.name, target),
      })),
    [converted, target],
  );

  const activePreviewIdx = previewItems.findIndex((item) => item.id === previewId);
  const activePreviewItem = activePreviewIdx >= 0 ? previewItems[activePreviewIdx] : null;

  const onDownloadAll = async () => {
    // Zipping a single file just makes the user unzip it again.
    if (converted.length === 1) {
      const [only] = converted;
      downloadBlob(only.output as Blob, outputName(only.name, target));
      return;
    }
    const names = dedupeNames(converted.map((row) => outputName(row.name, target)));
    const zip = await zipFiles(
      converted.map((row, index) => ({ name: names[index], blob: row.output as Blob })),
    );
    downloadBlob(
      new Blob([zip as BlobPart], { type: "application/zip" }),
      `converted-${target}.zip`,
    );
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
          JPEG, PNG, GIF, BMP, WebP, AVIF and SVG in. Everything is converted in this tab — no file
          is uploaded.
        </p>

        <ConvertOptions
          target={target}
          settings={settings}
          hasSvg={hasSvg}
          onChange={onSettingsChange}
        />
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

      {/* Top Action & Summary Bar — keeps results front and center */}
      <PanelToolbar
        summary={
          <div className="space-y-0.5">
            <p className="text-sm font-medium tabular-nums" aria-live="polite">
              {progress
                ? `Converting ${progress.done} of ${progress.total}…`
                : `${converted.length} of ${rows.length} converted`}
            </p>
            <p className="text-xs text-muted-foreground" aria-live="polite" aria-atomic="true">
              <FileSizePreview
                originalSize={rows.reduce((total, row) => total + row.size, 0)}
                outputSize={
                  converted.length === rows.length
                    ? converted.reduce((total, row) => total + (row.output?.size ?? 0), 0)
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
              {converted.length > 1 ? `Download ZIP (${converted.length})` : "Download"}
            </Button>
          ) : (
            <Button
              size="sm"
              className="h-10 sm:h-9"
              onClick={() => void run(rows, settings)}
              disabled={progress !== null}
            >
              {progress ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              Convert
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

      {/* Results-First Split Layout: Converted Gallery Left, Live Settings Right */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <ul className="grid gap-4 sm:grid-cols-2 lg:col-span-8 stagger-list">
          {rows.map((row) => {
            const convertedFileName = outputName(row.name, target);
            return (
              <li
                key={row.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xs transition-colors hover:border-primary/35"
              >
                {/* Clickable Preview Stage */}
                {row.output ? (
                  <button
                    type="button"
                    onClick={() => setPreviewId(row.id)}
                    aria-label={`Preview ${convertedFileName}`}
                    className="group relative flex h-44 w-full items-center justify-center overflow-hidden border-b border-border checkerboard-bg p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <ImageThumbnail
                      blob={row.output}
                      alt={`Converted preview of ${row.name}`}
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
                        Converting…
                      </span>
                    )}
                  </div>
                )}

                {/* Card Metadata & Actions */}
                <div className="flex flex-1 flex-col justify-between gap-3 p-3.5 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="truncate font-medium" title={row.name}>
                        {row.name}
                      </p>
                      <div className="text-xs text-muted-foreground">
                        <FileSizePreview
                          originalSize={row.size}
                          outputSize={row.output?.size}
                          pending={!row.output && !row.error}
                        />
                      </div>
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

                  {row.output && (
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
                        onClick={() => downloadBlob(row.output as Blob, convertedFileName)}
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        {convertedFileName.split(".").pop()?.toUpperCase()}
                      </Button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        {/* Live Conversion Options Sidebar */}
        <aside className="space-y-4 lg:col-span-4 lg:sticky lg:top-4">
          <ConvertOptions
            sidebar
            target={target}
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
