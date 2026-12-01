import { useEffect, useRef, useState } from "react";
import { Loader2, Printer, X } from "lucide-react";
import { FileDropzone, type AcceptedFile } from "@/components/common/FileDropzone";
import { PanelToolbar } from "@/components/common/PanelToolbar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatBytes } from "@/lib/pdf";

export function DocxToPdfPanel({ onActiveChange }: { onActiveChange?: (active: boolean) => void } = {}) {
  const [file, setFile] = useState<AcceptedFile | null>(null);
  useEffect(() => {
    onActiveChange?.(file !== null);
  }, [file, onActiveChange]);

  const [failure, setFailure] = useState<string | null>(null);
  const [isRendering, setIsRendering] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);
  const requestIdRef = useRef(0);

  // Abandon an in-flight render when this panel unmounts.
  useEffect(
    () => () => {
      requestIdRef.current += 1;
    },
    [],
  );

  const onAccept = async (files: AcceptedFile[]) => {
    const next = files[0];
    const requestId = ++requestIdRef.current;
    setFile(next);
    setFailure(null);
    setIsReady(false);
    setIsRendering(true);
    try {
      const { renderAsync } = await import("docx-preview");
      const container = previewRef.current;
      if (!container || requestId !== requestIdRef.current) return;
      container.replaceChildren();
      await renderAsync(new Blob([next.bytes as BlobPart]), container, undefined, {
        inWrapper: true,
        breakPages: true,
        ignoreWidth: false,
        ignoreHeight: false,
        // Data URIs rather than blob: URLs. The export clones this container's
        // innerHTML into an about:blank popup, and a data URI survives that
        // with no cross-document lifetime to reason about.
        useBase64URL: true,
      });
      if (requestId !== requestIdRef.current) return;
      setIsReady(true);
    } catch (cause) {
      if (requestId !== requestIdRef.current) return;
      setFailure(cause instanceof Error ? cause.message : "This document could not be rendered.");
    } finally {
      if (requestId === requestIdRef.current) setIsRendering(false);
    }
  };

  const onPrint = async () => {
    const node = previewRef.current;
    if (!node) return;

    const printWindow = window.open("", "_blank", "width=1200,height=900");
    if (!printWindow) {
      setFailure(
        "Your browser blocked the print window. Allow pop-ups for this site and try again.",
      );
      return;
    }

    printWindow.document.open();
    // Deliberately NOT cloning the app's stylesheets. Tailwind's preflight would
    // override Word's own margins and line heights, and reproducing Word's
    // layout is the entire point of this tool. docx-preview writes its styles
    // into the container itself, so they travel with innerHTML.
    printWindow.document.write(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <base href="${document.baseURI}" />
    <title>${file ? file.name.replace(/\.docx$/i, "") : "Document"}</title>
    <style>
      html, body { margin: 0; padding: 0; background: #fff; }
      @page { margin: 0; }
    </style>
  </head>
  <body>${node.innerHTML}</body>
</html>`);
    printWindow.document.close();

    printWindow.addEventListener("afterprint", () => printWindow.close(), { once: true });

    if (printWindow.document.readyState !== "complete") {
      await new Promise<void>((resolve) => {
        printWindow.addEventListener("load", () => resolve(), { once: true });
      });
    }
    if ("fonts" in printWindow.document) {
      await printWindow.document.fonts.ready;
    }
    // Images must be decoded before the dialog opens or they print blank.
    await Promise.all(
      Array.from(printWindow.document.images)
        .filter((image) => !image.complete)
        .map(
          (image) =>
            new Promise<void>((resolve) => {
              image.addEventListener("load", () => resolve(), { once: true });
              image.addEventListener("error", () => resolve(), { once: true });
            }),
        ),
    );
    printWindow.print();
  };

  const clearFile = () => {
    requestIdRef.current += 1;
    previewRef.current?.replaceChildren();
    setFile(null);
    setFailure(null);
    setIsReady(false);
    setIsRendering(false);
  };

  return (
    <div className="space-y-4">
      {!file ? (
        <>
          <FileDropzone
            kind="docx"
            label="Drop a .docx here, or click to choose"
            onAccept={(files) => void onAccept(files)}
          />
          <p className="text-sm text-muted-foreground">
            The document is rendered with its own fonts, margins and page breaks, then sent to your
            browser's print dialog — choose "Save as PDF". Nothing is uploaded.
          </p>
        </>
      ) : (
        <PanelToolbar
          summary={
            <div className="min-w-0 text-sm">
              <p className="truncate font-medium">{file.name}</p>
              <p className="text-xs text-muted-foreground tabular-nums">
                {formatBytes(file.size)}
                {isRendering ? " · Rendering preview…" : isReady ? " · Ready to save as PDF" : ""}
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
                onClick={clearFile}
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Clear
              </Button>
            </>
          }
          primaryAction={
            isReady ? (
              <Button size="sm" className="h-10 sm:h-9" onClick={() => void onPrint()}>
                <Printer className="h-4 w-4" aria-hidden="true" />
                Save as PDF
              </Button>
            ) : undefined
          }
        />
      )}

      {failure && (
        <p role="alert" className="text-sm text-destructive">
          {failure}
        </p>
      )}

      {isRendering && (
        <div
          role="status"
          aria-busy="true"
          aria-live="polite"
          aria-label="Rendering document preview"
          className="mx-auto max-w-3xl space-y-4 rounded-2xl border border-border bg-card p-6 sm:p-8"
        >
          <span className="sr-only">Rendering document preview</span>
          <Skeleton className="h-7 w-2/3 rounded-lg" />
          <Skeleton className="h-4 w-full rounded-md" />
          <Skeleton className="h-4 w-11/12 rounded-md" />
          <Skeleton className="h-4 w-4/5 rounded-md" />
          <Skeleton className="h-44 w-full rounded-xl" />
          <Skeleton className="h-4 w-full rounded-md" />
          <Skeleton className="h-4 w-3/4 rounded-md" />
        </div>
      )}

      {/*
        Always mounted: docx-preview renders into this node, so it must exist
        before the render starts. Hidden until there is something to show.
      */}
      <div
        ref={previewRef}
        className={
          isReady
            ? "max-h-[75vh] overflow-auto rounded-xl border border-border bg-white p-2 shadow-sm"
            : "hidden"
        }
      />
    </div>
  );
}
