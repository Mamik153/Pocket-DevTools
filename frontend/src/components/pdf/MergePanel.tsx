import { useCallback, useEffect, useRef, useState } from "react";
import { Reorder } from "framer-motion";
import { play } from "cuelume";
import { Download, Eye, Loader2, RotateCcw, X } from "lucide-react";
import { FileDropzone, type AcceptedFile } from "@/components/common/FileDropzone";
import { PanelToolbar } from "@/components/common/PanelToolbar";
import {
  PdfMergePreviewModal,
  type PreviewPageItem,
} from "@/components/pdf/PdfMergePreviewModal";
import { ReorderableRow } from "@/components/pdf/ReorderableRow";
import { Button } from "@/components/ui/button";
import {
  downloadBytes,
  formatBytes,
  inspectPdf,
  mergePdfPages,
  mergePdfs,
  moveItem,
  renderPdfToImages,
  type RenderedPage,
} from "@/lib/pdf";

interface MergeRow extends AcceptedFile {
  pageCount: number | null;
  error: string | null;
}

type PreviewState =
  | { kind: "closed" }
  | { kind: "single"; row: MergeRow; pages: PreviewPageItem[] }
  | { kind: "merged"; pages: PreviewPageItem[] };

export function MergePanel({ onActiveChange }: { onActiveChange?: (active: boolean) => void } = {}) {
  const [rows, setRows] = useState<MergeRow[]>([]);
  useEffect(() => {
    onActiveChange?.(rows.length > 0);
  }, [rows.length, onActiveChange]);

  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [previewState, setPreviewState] = useState<PreviewState>({ kind: "closed" });
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewLoadingLabel, setPreviewLoadingLabel] = useState("Rendering PDF pages…");
  const [customPageOrder, setCustomPageOrder] = useState<PreviewPageItem[] | null>(null);

  const renderedCacheRef = useRef<Map<string, RenderedPage[]>>(new Map());
  const previewSeqRef = useRef(0);

  const revokeFileCache = useCallback((fileId: string) => {
    const cached = renderedCacheRef.current.get(fileId);
    if (cached) {
      cached.forEach((p) => URL.revokeObjectURL(p.url));
      renderedCacheRef.current.delete(fileId);
    }
  }, []);

  const clearAllCache = useCallback(() => {
    renderedCacheRef.current.forEach((pages) => {
      pages.forEach((p) => URL.revokeObjectURL(p.url));
    });
    renderedCacheRef.current.clear();
  }, []);

  useEffect(() => {
    return () => {
      clearAllCache();
    };
  }, [clearAllCache]);

  const ensureRenderedPages = useCallback(async (row: MergeRow): Promise<PreviewPageItem[]> => {
    let rendered = renderedCacheRef.current.get(row.id);
    if (!rendered) {
      rendered = await renderPdfToImages(row.bytes, {
        dpi: 110,
        format: "jpeg",
        quality: 0.84,
      });
      renderedCacheRef.current.set(row.id, rendered);
    }
    return rendered.map((page) => ({
      id: `${row.id}-p${page.pageNumber - 1}`,
      fileId: row.id,
      fileName: row.name,
      pageIndex: page.pageNumber - 1,
      sourcePageNumber: page.pageNumber,
      bytes: row.bytes,
      thumbnailUrl: page.url,
    }));
  }, []);

  const addFiles = useCallback(async (files: AcceptedFile[]) => {
    const pending: MergeRow[] = files.map((file) => ({
      ...file,
      pageCount: null,
      error: null,
    }));
    setRows((current) => [...current, ...pending]);
    setCustomPageOrder(null);

    for (const row of pending) {
      let patch: Partial<MergeRow>;
      try {
        const info = await inspectPdf(row.bytes);
        patch = info.isEncrypted
          ? { error: "Locked. Unlock it in the Unlock tool first." }
          : { pageCount: info.pageCount };
      } catch {
        patch = { error: "Could not be read. It may be corrupt." };
      }
      setRows((current) =>
        current.map((item) => (item.id === row.id ? { ...item, ...patch } : item)),
      );
    }
  }, []);

  const usable = rows.filter((row) => row.pageCount !== null && row.error === null);
  const pendingCount = rows.filter((row) => row.pageCount === null && row.error === null).length;

  const openSinglePreview = async (row: MergeRow) => {
    if (row.error || row.pageCount === null) return;
    const seq = ++previewSeqRef.current;
    setFailure(null);
    setPreviewLoading(true);
    setPreviewLoadingLabel(`Rendering ${row.name}…`);
    setPreviewState({ kind: "single", row, pages: [] });
    play("open", { emphasis: "subtle" });

    try {
      const items = await ensureRenderedPages(row);
      if (previewSeqRef.current !== seq) return;
      setPreviewState({ kind: "single", row, pages: items });
    } catch {
      if (previewSeqRef.current !== seq) return;
      setFailure(`Could not render preview for ${row.name}.`);
      setPreviewState({ kind: "closed" });
      play("error");
    } finally {
      if (previewSeqRef.current === seq) {
        setPreviewLoading(false);
      }
    }
  };

  const openMergedPreview = async () => {
    if (usable.length === 0) return;
    const seq = ++previewSeqRef.current;
    setFailure(null);

    if (customPageOrder && customPageOrder.length > 0) {
      setPreviewState({ kind: "merged", pages: customPageOrder });
      play("open", { emphasis: "subtle" });
      return;
    }

    setPreviewLoading(true);
    setPreviewLoadingLabel(`Rendering ${usable.length} PDF${usable.length === 1 ? "" : "s"}…`);
    setPreviewState({ kind: "merged", pages: [] });
    play("open", { emphasis: "subtle" });

    try {
      const allPages: PreviewPageItem[] = [];
      for (let i = 0; i < usable.length; i += 1) {
        const row = usable[i];
        setPreviewLoadingLabel(`Rendering ${row.name} (${i + 1}/${usable.length})…`);
        const items = await ensureRenderedPages(row);
        if (previewSeqRef.current !== seq) return;
        allPages.push(...items);
      }
      setPreviewState({ kind: "merged", pages: allPages });
    } catch {
      if (previewSeqRef.current !== seq) return;
      setFailure("Could not render merged preview. One of the PDFs may be unreadable.");
      setPreviewState({ kind: "closed" });
      play("error");
    } finally {
      if (previewSeqRef.current === seq) {
        setPreviewLoading(false);
      }
    }
  };

  const handleReorderMergedPages = (nextPages: PreviewPageItem[]) => {
    setCustomPageOrder(nextPages);
    setPreviewState({ kind: "merged", pages: nextPages });
  };

  const handleRemoveMergedPage = (pageId: string) => {
    setPreviewState((curr) => {
      if (curr.kind !== "merged") return curr;
      const next = curr.pages.filter((p) => p.id !== pageId);
      setCustomPageOrder(next);
      return { kind: "merged", pages: next };
    });
  };

  const handleResetPageOrder = async () => {
    setCustomPageOrder(null);
    play("close", { emphasis: "subtle" });
    if (previewState.kind === "merged") {
      const allPages: PreviewPageItem[] = [];
      for (const row of usable) {
        const items = await ensureRenderedPages(row);
        allPages.push(...items);
      }
      setPreviewState({ kind: "merged", pages: allPages });
    }
  };

  const handleReorderFiles = (nextRows: MergeRow[]) => {
    setRows(nextRows);
    setCustomPageOrder(null);
  };

  const handleRemoveFile = (id: string) => {
    revokeFileCache(id);
    setRows((current) => current.filter((item) => item.id !== id));
    setCustomPageOrder(null);
  };

  const onExport = async (overridePages?: PreviewPageItem[]) => {
    const pagesToExport = overridePages ?? customPageOrder;
    setFailure(null);

    try {
      if (pagesToExport && pagesToExport.length > 0) {
        setProgress({ done: 0, total: pagesToExport.length });
        const merged = await mergePdfPages(
          pagesToExport.map((p) => ({ bytes: p.bytes, pageIndex: p.pageIndex })),
          (done, total) => setProgress({ done, total }),
        );
        downloadBytes(merged, "merged.pdf");
      } else {
        setProgress({ done: 0, total: usable.length });
        const merged = await mergePdfs(
          usable.map((row) => row.bytes),
          (done, total) => setProgress({ done, total }),
        );
        downloadBytes(merged, "merged.pdf");
      }
      play("success", { emphasis: "subtle" });
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "Merge failed.");
      play("error");
    } finally {
      setProgress(null);
    }
  };

  if (rows.length === 0) {
    return (
      <FileDropzone
        multiple
        label="Drop PDFs here, or click to choose"
        onAccept={(files) => void addFiles(files)}
      />
    );
  }

  const totalPagesCount = customPageOrder
    ? customPageOrder.length
    : usable.reduce((sum, r) => sum + (r.pageCount ?? 0), 0);

  return (
    <div className="space-y-4">
      <PanelToolbar
        summary={
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-medium text-muted-foreground tabular-nums" aria-live="polite">
              {progress
                ? `Merging ${progress.done} of ${progress.total}`
                : pendingCount > 0
                  ? `Checking ${pendingCount} file${pendingCount === 1 ? "" : "s"}…`
                  : `${usable.length} PDF${usable.length === 1 ? "" : "s"} · ${totalPagesCount} page${totalPagesCount === 1 ? "" : "s"}`}
            </p>
            {customPageOrder && (
              <button
                type="button"
                onClick={() => void handleResetPageOrder()}
                className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary hover:bg-primary/15"
              >
                <RotateCcw className="h-3 w-3" />
                Custom page order · Reset
              </button>
            )}
          </div>
        }
        secondaryActions={
          <>
            <FileDropzone
              compact
              multiple
              label="Add more PDFs"
              onAccept={(files) => void addFiles(files)}
            />
            <Button
              variant="outline"
              size="sm"
              disabled={usable.length === 0 || progress !== null}
              onClick={() => void openMergedPreview()}
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              Preview &amp; Reorder
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="sm:border-transparent sm:bg-transparent sm:shadow-none sm:hover:bg-secondary/50"
              disabled={progress !== null}
              onClick={() => {
                clearAllCache();
                setRows([]);
                setCustomPageOrder(null);
                setFailure(null);
              }}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </Button>
          </>
        }
        primaryAction={
          <Button
            size="sm"
            className="h-10 sm:h-9"
            onClick={() => void onExport()}
            disabled={(usable.length < 2 && !customPageOrder) || progress !== null}
          >
            {progress ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            Export merged PDF
          </Button>
        }
      />

      {failure && (
        <p role="alert" className="text-sm text-destructive">
          {failure}
        </p>
      )}

      <Reorder.Group axis="y" values={rows} onReorder={handleReorderFiles} className="space-y-2">
        {rows.map((row, index) => (
          <ReorderableRow
            key={row.id}
            value={row}
            name={row.name}
            error={row.error}
            meta={`${formatBytes(row.size)}${row.pageCount === null ? "" : ` · ${row.pageCount} page${row.pageCount === 1 ? "" : "s"}`}`}
            index={index}
            total={rows.length}
            onPreview={
              row.error === null && row.pageCount !== null
                ? () => void openSinglePreview(row)
                : undefined
            }
            onMove={(from, to) => handleReorderFiles(moveItem(rows, from, to))}
            onRemove={() => handleRemoveFile(row.id)}
          />
        ))}
      </Reorder.Group>

      <PdfMergePreviewModal
        open={previewState.kind !== "closed"}
        mode={previewState.kind === "merged" ? "merged" : "single"}
        title={
          previewState.kind === "single"
            ? previewState.row.name
            : "Preview & Reorder Merged PDF"
        }
        subtitle={
          previewState.kind === "single"
            ? `${formatBytes(previewState.row.size)} · ${previewState.row.pageCount ?? 0} page${previewState.row.pageCount === 1 ? "" : "s"}`
            : previewState.kind === "merged"
              ? `${previewState.pages.length} page${previewState.pages.length === 1 ? "" : "s"} across ${usable.length} PDF${usable.length === 1 ? "" : "s"}`
              : undefined
        }
        loading={previewLoading}
        loadingLabel={previewLoadingLabel}
        pages={previewState.kind === "closed" ? [] : previewState.pages}
        onReorderPages={handleReorderMergedPages}
        onRemovePage={handleRemoveMergedPage}
        onResetOrder={() => void handleResetPageOrder()}
        canResetOrder={Boolean(customPageOrder)}
        onExportMerged={
          previewState.kind === "merged"
            ? () => void onExport(previewState.pages)
            : undefined
        }
        exporting={progress !== null}
        onClose={() => {
          previewSeqRef.current += 1;
          setPreviewLoading(false);
          setPreviewState({ kind: "closed" });
          play("close", { emphasis: "subtle" });
        }}
      />
    </div>
  );
}
