import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Download, Loader2, RefreshCw, X } from "lucide-react";
import { FileDropzone, type AcceptedFile } from "@/components/common/FileDropzone";
import { FileSizePreview } from "@/components/common/FileSizePreview";
import { PanelToolbar } from "@/components/common/PanelToolbar";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  compressAggressive,
  compressLossless,
  downloadBytes,
  formatBytes,
  inspectPdf,
} from "@/lib/pdf";

interface Result {
  bytes: Uint8Array;
  saved: number;
  originalSize: number;
  // The mode that actually produced these bytes — not the live Switch state,
  // which can change after the run finishes. The result block must describe
  // the file it is offering, not whatever the toggle currently reads.
  aggressive: boolean;
}

export function CompressPanel({ onActiveChange }: { onActiveChange?: (active: boolean) => void } = {}) {
  const [file, setFile] = useState<AcceptedFile | null>(null);
  useEffect(() => {
    onActiveChange?.(file !== null);
  }, [file, onActiveChange]);
  const [aggressive, setAggressive] = useState(false);
  const [dpi, setDpi] = useState(150);
  const [quality, setQuality] = useState(0.7);
  const [result, setResult] = useState<Result | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  // Generation counter: guards against a superseded drop/re-run resolving
  // after a newer one and overwriting its result. Same pattern as UnlockPanel
  // and ToImagePanel.
  const requestIdRef = useRef(0);

  const run = useCallback(
    async (target: AcceptedFile) => {
      const requestId = ++requestIdRef.current;
      const usedAggressive = aggressive;
      setFailure(null);
      setResult(null);
      setProgress({ done: 0, total: 0 });

      // Detect a locked file up front rather than guessing from a caught
      // compress failure — that catch-all also fires for corrupt files and
      // decode failures, where "unlock it first" is actively misleading. This
      // also resolves M5: pdf-lib's lossless load throws on a permission-only
      // PDF while pdf.js's aggressive path opens it fine, so without this check
      // the same file would fail one mode and succeed the other.
      try {
        const info = await inspectPdf(target.bytes);
        if (requestId !== requestIdRef.current) return;
        if (info.isEncrypted) {
          setFailure("This PDF is locked. Unlock it in the Unlock tool first.");
          setProgress(null);
          return;
        }
      } catch {
        if (requestId !== requestIdRef.current) return;
        setFailure("This PDF could not be read. It may be corrupt or unreadable.");
        setProgress(null);
        return;
      }

      try {
        const outcome = usedAggressive
          ? await compressAggressive(target.bytes, {
              dpi,
              quality,
              onProgress: (done, total) => {
                // Throw between pages so superseded previews release their resources.
                if (requestId !== requestIdRef.current) throw new Error("Preview superseded");
                setProgress({ done, total });
              },
            })
          : await compressLossless(target.bytes);
        if (requestId !== requestIdRef.current) return;
        setResult({ ...outcome, originalSize: target.bytes.length, aggressive: usedAggressive });
      } catch {
        if (requestId !== requestIdRef.current) return;
        setFailure("This PDF could not be compressed. It may be corrupt or unreadable.");
      } finally {
        if (requestId === requestIdRef.current) setProgress(null);
      }
    },
    [aggressive, dpi, quality],
  );

  useEffect(() => {
    if (!file) return;
    setResult(null);
    setFailure(null);
    setProgress({ done: 0, total: 0 });
    const timer = window.setTimeout(() => void run(file), 300);
    return () => {
      window.clearTimeout(timer);
      requestIdRef.current += 1;
    };
  }, [file, run]);

  const renderOptions = (
    <div className="space-y-3 rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor="aggressive" className="cursor-pointer font-medium">
          Aggressive (rasterise pages)
        </Label>
        <Switch id="aggressive" checked={aggressive} onCheckedChange={setAggressive} />
      </div>

      {aggressive ? (
        <>
          <p className="flex items-start gap-2 text-xs sm:text-sm text-destructive">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            Every page becomes a picture. Text will not be selectable or searchable,
            and links will stop working. Good for scans, bad for documents.
          </p>
          <div className="space-y-3 pt-1">
            <div className="space-y-1">
              <Label htmlFor="compress-dpi">Resolution</Label>
              <Select value={String(dpi)} onValueChange={(v) => setDpi(Number(v))}>
                <SelectTrigger id="compress-dpi" className="w-full" aria-label="Resolution">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[100, 150, 200].map((option) => (
                    <SelectItem key={option} value={String(option)}>
                      {option} DPI
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="compress-quality">
                JPEG quality <span className="tabular-nums">{Math.round(quality * 100)}%</span>
              </Label>
              <input
                id="compress-quality"
                type="range"
                min={0.3}
                max={1}
                step={0.05}
                value={quality}
                onChange={(event) => setQuality(Number(event.target.value))}
                className="w-full"
              />
            </div>
          </div>
        </>
      ) : (
        <p className="text-xs sm:text-sm text-muted-foreground">
          Lossless. Drops unused objects and edit history, then recompresses. Text,
          links and search all keep working. Often saves little on an already-optimised file.
        </p>
      )}

      {file && (
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => void run(file)}
          disabled={progress !== null}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${progress ? "animate-spin" : ""}`} aria-hidden="true" />
          Re-run compression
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
            setFile(accepted);
          }}
        />
        {renderOptions}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PanelToolbar
        summary={
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{file.name}</p>
            <p className="text-xs text-muted-foreground tabular-nums">
              Original: {formatBytes(file.size)}
            </p>
          </div>
        }
        secondaryActions={
          <>
            <FileDropzone
              compact
              label="Change PDF"
              onAccept={([accepted]) => setFile(accepted)}
            />
            <Button
              variant="outline"
              size="sm"
              className="sm:border-transparent sm:bg-transparent sm:shadow-none sm:hover:bg-secondary/50"
              onClick={() => {
                requestIdRef.current += 1;
                setFile(null);
                setResult(null);
                setProgress(null);
                setFailure(null);
              }}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </Button>
          </>
        }
        primaryAction={
          result && result.saved > 0 ? (
            <Button
              size="sm"
              className="h-10 sm:h-9"
              onClick={() => downloadBytes(result.bytes, `compressed-${file.name}`)}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Download compressed PDF
            </Button>
          ) : undefined
        }
      />

      {/* Results-first split layout */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="space-y-4 lg:col-span-7">
          {progress && (
            <div className="flex items-center gap-2 rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground tabular-nums">
              <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
              {progress.total === 0
                ? "Compressing PDF…"
                : `Rendering page ${progress.done} of ${progress.total}`}
            </div>
          )}

          {failure && (
            <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
              {failure}
            </p>
          )}

          {!result && !progress && !failure && (
            <div className="rounded-xl border border-border bg-card p-5">
              <FileSizePreview originalSize={file.size} pending />
            </div>
          )}

          {result && (
            <div className="space-y-3 rounded-xl border border-border bg-card p-5">
              <h3 className="text-sm font-semibold">Compression Result</h3>
              <p aria-live="polite">
                <FileSizePreview originalSize={result.originalSize} outputSize={result.bytes.length} />
              </p>
              {result.saved === 0 ? (
                // Never dress a non-saving as a win, and never offer a bigger download.
                <p className="text-sm text-muted-foreground">
                  {result.aggressive ? (
                    <>
                      Rasterising made this document larger, so the original file was
                      kept — there is nothing smaller to download. Try lossless mode
                      for text documents.
                    </>
                  ) : (
                    <>
                      Already optimised — nothing to save. The original is{" "}
                      <span className="tabular-nums">{formatBytes(result.originalSize)}</span>.
                      Try aggressive mode if this is a scanned document.
                    </>
                  )}
                </p>
              ) : (
                <>
                  {result.aggressive && (
                    // Describes the file behind the download button below, not the
                    // live Switch — the toggle may have been flipped since this run.
                    <p className="flex items-start gap-2 text-sm text-destructive">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      This file's pages are pictures. Text is not selectable or searchable,
                      and links do not work.
                    </p>
                  )}
                  <Button onClick={() => downloadBytes(result.bytes, `compressed-${file.name}`)}>
                    <Download className="h-4 w-4" aria-hidden="true" />
                    Download compressed PDF
                  </Button>
                </>
              )}
            </div>
          )}
        </div>

        <aside className="lg:col-span-5">{renderOptions}</aside>
      </div>
    </div>
  );
}
