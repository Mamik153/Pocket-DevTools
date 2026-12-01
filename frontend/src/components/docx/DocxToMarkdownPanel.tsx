import { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, Loader2, X } from "lucide-react";
import { MarkdownPreview } from "@/components/MarkdownPreview";
import { FileDropzone, type AcceptedFile } from "@/components/common/FileDropzone";
import { PanelToolbar } from "@/components/common/PanelToolbar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { docxToMarkdown, type MarkdownResult } from "@/lib/docx";
import { downloadBlob, formatBytes, zipFiles } from "@/lib/pdf";

/** "report.docx" -> "report" */
const stemOf = (filename: string): string => filename.replace(/\.docx$/i, "");

export function DocxToMarkdownPanel({ onActiveChange }: { onActiveChange?: (active: boolean) => void } = {}) {
  const [file, setFile] = useState<AcceptedFile | null>(null);
  useEffect(() => {
    onActiveChange?.(file !== null);
  }, [file, onActiveChange]);

  const [result, setResult] = useState<MarkdownResult | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [isConverting, setIsConverting] = useState(false);
  const [viewMode, setViewMode] = useState<"raw" | "preview">("raw");
  const [copied, setCopied] = useState(false);
  // Generation counter: guards against a superseded conversion resolving after
  // a newer one. Same pattern as ImageToPdfPanel and ConvertPanel.
  const requestIdRef = useRef(0);

  const onAccept = async (files: AcceptedFile[]) => {
    const next = files[0];
    const requestId = ++requestIdRef.current;
    setFile(next);
    setResult(null);
    setFailure(null);
    setCopied(false);
    setIsConverting(true);
    try {
      const converted = await docxToMarkdown(next.bytes);
      if (requestId !== requestIdRef.current) return;
      setResult(converted);
    } catch (cause) {
      if (requestId !== requestIdRef.current) return;
      setFailure(cause instanceof Error ? cause.message : "This document could not be converted.");
    } finally {
      if (requestId === requestIdRef.current) setIsConverting(false);
    }
  };

  const onDownload = async () => {
    if (!result || !file) return;
    const stem = stemOf(file.name);

    // A document with no images has nothing to archive, and a one-entry ZIP
    // just makes the user unzip it again.
    if (result.images.length === 0) {
      downloadBlob(
        new Blob([result.markdown], { type: "text/markdown;charset=utf-8" }),
        `${stem}.md`,
      );
      return;
    }

    const zip = await zipFiles([
      { name: `${stem}.md`, blob: new Blob([result.markdown], { type: "text/markdown" }) },
      ...result.images.map((image) => ({
        name: image.name,
        blob: new Blob([image.bytes as BlobPart]),
      })),
    ]);
    downloadBlob(new Blob([zip as BlobPart], { type: "application/zip" }), `${stem}.zip`);
  };

  const onCopy = async () => {
    if (!result) return;
    await navigator.clipboard.writeText(result.markdown);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  if (!file) {
    return (
      <div className="space-y-4">
        <FileDropzone
          kind="docx"
          label="Drop a .docx here, or click to choose"
          onAccept={(files) => void onAccept(files)}
        />
        <p className="text-sm text-muted-foreground">
          Headings, bold, italic, lists, tables and links are preserved. Images come back in a ZIP
          alongside the Markdown. Everything runs in this tab — nothing is uploaded.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PanelToolbar
        summary={
          <div className="min-w-0 text-sm">
            <p className="truncate font-medium">{file.name}</p>
            <p className="text-xs text-muted-foreground tabular-nums">
              {formatBytes(file.size)}
              {result ? ` · ${result.markdown.length.toLocaleString()} characters` : ""}
              {result && result.images.length > 0 ? ` · ${result.images.length} image(s)` : ""}
            </p>
          </div>
        }
        secondaryActions={
          <>
            <FileDropzone
              compact
              kind="docx"
              label="Change DOCX"
              onAccept={(files) => void onAccept(files)}
            />
            <Button
              variant="outline"
              size="sm"
              className="sm:border-transparent sm:bg-transparent sm:shadow-none sm:hover:bg-secondary/50"
              onClick={() => {
                requestIdRef.current += 1;
                setFile(null);
                setResult(null);
                setFailure(null);
                setIsConverting(false);
                setCopied(false);
              }}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </Button>
            {result ? (
              <Button variant="outline" size="sm" onClick={() => void onCopy()}>
                {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                {copied ? "Copied" : "Copy MD"}
              </Button>
            ) : null}
          </>
        }
        primaryAction={
          result ? (
            <Button size="sm" className="h-10 sm:h-9" onClick={() => void onDownload()}>
              <Download className="h-4 w-4" aria-hidden="true" />
              {result.images.length > 0 ? "Download ZIP" : "Download .md"}
            </Button>
          ) : undefined
        }
      />

      {failure && (
        <p role="alert" className="text-sm text-destructive">
          {failure}
        </p>
      )}

      {isConverting && (
        <div
          role="status"
          aria-busy="true"
          aria-live="polite"
          aria-label="Converting document"
          className="space-y-3 rounded-2xl border border-border bg-card p-5"
        >
          <span className="sr-only">Converting document</span>
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-8 w-40 rounded-lg" />
            <Skeleton className="h-8 w-28 rounded-lg" />
          </div>
          <Skeleton className="h-56 w-full rounded-xl" />
        </div>
      )}

      {result && (
        <>
          {result.warnings.length > 0 && (
            <details className="rounded-xl border border-border bg-card px-4 py-3 text-sm">
              <summary className="cursor-pointer text-muted-foreground">
                {result.warnings.length} thing(s) could not be converted exactly
              </summary>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-muted-foreground">
                {result.warnings.slice(0, 20).map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </details>
          )}

          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-4 py-2">
              <div className="inline-flex rounded-lg border border-border bg-secondary/40 p-0.5 text-xs">
                <button
                  type="button"
                  aria-pressed={viewMode === "raw"}
                  onClick={() => setViewMode("raw")}
                  className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                    viewMode === "raw"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Raw Markdown
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === "preview"}
                  onClick={() => setViewMode("preview")}
                  className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                    viewMode === "preview"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Rendered Preview
                </button>
              </div>
              {result.images.length > 0 && (
                <span className="text-xs text-muted-foreground">
                  Includes {result.images.length} image{result.images.length === 1 ? "" : "s"} in ZIP
                </span>
              )}
            </div>

            {viewMode === "raw" ? (
              <pre className="max-h-[65vh] overflow-auto p-4 text-xs leading-relaxed">
                {result.markdown}
              </pre>
            ) : (
              <div className="prose prose-sm max-h-[65vh] max-w-none overflow-auto p-4 dark:prose-invert">
                <MarkdownPreview markdown={result.markdown} />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
