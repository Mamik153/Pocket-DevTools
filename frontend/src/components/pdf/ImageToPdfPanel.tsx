import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Reorder } from "framer-motion";
import { Download, Loader2, X } from "lucide-react";
import { FileDropzone, type AcceptedFile } from "@/components/common/FileDropzone";
import { PanelToolbar } from "@/components/common/PanelToolbar";
import { ImagePreviewDialog, type PreviewableImage } from "@/components/image/ImagePreviewDialog";
import { ReorderableRow } from "@/components/pdf/ReorderableRow";
import { Button } from "@/components/ui/button";
import { downloadBytes, formatBytes, imagesToPdf, moveItem } from "@/lib/pdf";

interface ImageRow extends AcceptedFile {
  previewUrl: string;
}

export function ImageToPdfPanel({ onActiveChange }: { onActiveChange?: (active: boolean) => void } = {}) {
  const [rows, setRows] = useState<ImageRow[]>([]);
  useEffect(() => {
    onActiveChange?.(rows.length > 0);
  }, [rows.length, onActiveChange]);

  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  // Generation counter: guards against a superseded export resolving after a
  // newer one. Same pattern as UnlockPanel, ToImagePanel and CompressPanel.
  const requestIdRef = useRef(0);
  const urlsRef = useRef(new Set<string>());

  useEffect(
    () => () => {
      urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      urlsRef.current.clear();
    },
    [],
  );

  // The dropzone already sniffed every file's header, so nothing needs
  // inspecting here — unlike Merge, where each PDF must be probed for encryption.
  const addFiles = useCallback((files: AcceptedFile[]) => {
    const nextRows: ImageRow[] = files.map((file) => {
      const previewUrl = URL.createObjectURL(new Blob([file.bytes as BlobPart]));
      urlsRef.current.add(previewUrl);
      return { ...file, previewUrl };
    });
    setRows((current) => [...current, ...nextRows]);
  }, []);

  const removeRow = (row: ImageRow) => {
    URL.revokeObjectURL(row.previewUrl);
    urlsRef.current.delete(row.previewUrl);
    setRows((current) => current.filter((item) => item.id !== row.id));
    if (previewId === row.id) setPreviewId(null);
  };

  const clearAll = () => {
    requestIdRef.current += 1;
    rows.forEach((row) => {
      URL.revokeObjectURL(row.previewUrl);
      urlsRef.current.delete(row.previewUrl);
    });
    setRows([]);
    setProgress(null);
    setFailure(null);
    setPreviewId(null);
  };

  const previewItems = useMemo<PreviewableImage[]>(
    () =>
      rows.map((row, idx) => ({
        id: row.id,
        name: row.name,
        outputFilename: row.name,
        outputUrl: row.previewUrl,
        outputSize: row.size,
        subtitle: `Page ${idx + 1} of ${rows.length} · ${formatBytes(row.size)}`,
      })),
    [rows],
  );

  const previewIdx = previewId === null ? -1 : previewItems.findIndex((item) => item.id === previewId);
  const activePreview = previewIdx >= 0 ? previewItems[previewIdx] : null;

  const onExport = async () => {
    const requestId = ++requestIdRef.current;
    setFailure(null);
    setProgress({ done: 0, total: rows.length });
    try {
      const pdf = await imagesToPdf(
        rows.map((row) => row.bytes),
        (done, total) => {
          if (requestId !== requestIdRef.current) return;
          setProgress({ done, total });
        },
      );
      if (requestId !== requestIdRef.current) return;
      downloadBytes(pdf, "images.pdf");
    } catch {
      if (requestId !== requestIdRef.current) return;
      setFailure("These images could not be converted. One of them may be corrupt.");
    } finally {
      if (requestId === requestIdRef.current) setProgress(null);
    }
  };

  if (rows.length === 0) {
    return (
      <div className="space-y-4">
        <FileDropzone
          kind="image"
          multiple
          label="Drop images here, or click to choose"
          onAccept={addFiles}
        />
        <p className="text-sm text-muted-foreground">
          JPEG, PNG, GIF, BMP and WebP. Each image becomes one page, sized to fit that
          image exactly.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PanelToolbar
        summary={
          <p className="text-sm font-medium text-muted-foreground tabular-nums" aria-live="polite">
            {progress
              ? `Adding image ${progress.done} of ${progress.total}`
              : `${rows.length} image${rows.length === 1 ? "" : "s"} · Drag or tap thumbnail`}
          </p>
        }
        secondaryActions={
          <>
            <FileDropzone compact kind="image" multiple label="Add images" onAccept={addFiles} />
            <Button
              variant="outline"
              size="sm"
              className="sm:border-transparent sm:bg-transparent sm:shadow-none sm:hover:bg-secondary/50"
              onClick={clearAll}
              disabled={progress !== null}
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
            disabled={progress !== null}
          >
            {progress ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            Export PDF
          </Button>
        }
      />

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
            meta={`Page ${index + 1} · ${formatBytes(row.size)}`}
            thumbnailUrl={row.previewUrl}
            onPreview={() => setPreviewId(row.id)}
            index={index}
            total={rows.length}
            onMove={(from, to) => setRows((current) => moveItem(current, from, to))}
            onRemove={() => removeRow(row)}
          />
        ))}
      </Reorder.Group>

      <ImagePreviewDialog
        item={activePreview}
        hasPrev={previewIdx > 0}
        hasNext={previewIdx >= 0 && previewIdx < previewItems.length - 1}
        onPrev={() => previewIdx > 0 && setPreviewId(previewItems[previewIdx - 1].id)}
        onNext={() =>
          previewIdx < previewItems.length - 1 && setPreviewId(previewItems[previewIdx + 1].id)
        }
        onClose={() => setPreviewId(null)}
      />
    </div>
  );
}
