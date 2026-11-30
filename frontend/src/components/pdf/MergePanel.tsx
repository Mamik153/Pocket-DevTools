import { useCallback, useEffect, useState } from "react";
import { Reorder } from "framer-motion";
import { Download, Loader2, X } from "lucide-react";
import { FileDropzone, type AcceptedFile } from "@/components/common/FileDropzone";
import { ReorderableRow } from "@/components/pdf/ReorderableRow";
import { Button } from "@/components/ui/button";
import { downloadBytes, formatBytes, inspectPdf, mergePdfs, moveItem } from "@/lib/pdf";

interface MergeRow extends AcceptedFile {
  pageCount: number | null;
  error: string | null;
}

export function MergePanel({ onActiveChange }: { onActiveChange?: (active: boolean) => void } = {}) {
  const [rows, setRows] = useState<MergeRow[]>([]);
  useEffect(() => {
    onActiveChange?.(rows.length > 0);
  }, [rows.length, onActiveChange]);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const addFiles = useCallback(async (files: AcceptedFile[]) => {
    // FileDropzone already assigns a collision-free id, so do not override it here.
    const pending: MergeRow[] = files.map((file) => ({
      ...file,
      pageCount: null,
      error: null,
    }));
    setRows((current) => [...current, ...pending]);

    // Inspect each file individually: one corrupt or locked file must not
    // invalidate the others.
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

  // A row only counts once inspectPdf has actually resolved for it — otherwise
  // a file dropped while loadPdfLib is still loading (a ~1MB dynamic import)
  // could be merged unvalidated, and one bad file would fail the whole batch.
  const usable = rows.filter((row) => row.pageCount !== null && row.error === null);
  const pendingCount = rows.filter((row) => row.pageCount === null && row.error === null).length;

  const onExport = async () => {
    setFailure(null);
    setProgress({ done: 0, total: usable.length });
    try {
      const merged = await mergePdfs(
        usable.map((row) => row.bytes),
        (done, total) => setProgress({ done, total }),
      );
      downloadBytes(merged, "merged.pdf");
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "Merge failed.");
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
        <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
          {progress
            ? `Merging file ${progress.done} of ${progress.total}`
            : pendingCount > 0
              ? `Checking ${pendingCount} file${pendingCount === 1 ? "" : "s"}…`
              : `${usable.length} PDF${usable.length === 1 ? "" : "s"} ready to merge`}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <FileDropzone
            compact
            multiple
            label="Add more PDFs"
            onAccept={(files) => void addFiles(files)}
          />
          <Button
            variant="ghost"
            size="sm"
            disabled={progress !== null}
            onClick={() => {
              setRows([]);
              setFailure(null);
            }}
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Clear
          </Button>
          <Button
            size="sm"
            onClick={() => void onExport()}
            disabled={usable.length < 2 || progress !== null}
          >
            {progress ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            Export merged PDF
          </Button>
        </div>
      </div>

      {failure && (
        <p role="alert" className="text-sm text-destructive">
          {failure}
        </p>
      )}

      <Reorder.Group axis="y" values={rows} onReorder={setRows} className="space-y-2">
        {rows.map((row, index) => (
          <ReorderableRow
            key={row.id}
            value={row}
            name={row.name}
            error={row.error}
            meta={`${formatBytes(row.size)}${row.pageCount === null ? "" : ` · ${row.pageCount} page${row.pageCount === 1 ? "" : "s"}`}`}
            index={index}
            total={rows.length}
            onMove={(from, to) => setRows((current) => moveItem(current, from, to))}
            onRemove={() => setRows((current) => current.filter((item) => item.id !== row.id))}
          />
        ))}
      </Reorder.Group>
    </div>
  );
}
