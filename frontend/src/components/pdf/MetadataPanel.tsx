import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Eraser, Loader2, Save, ShieldCheck, X } from "lucide-react";
import { FileDropzone, type AcceptedFile } from "@/components/common/FileDropzone";
import { PanelToolbar } from "@/components/common/PanelToolbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  downloadBytes,
  formatBytes,
  inspectPdf,
  readPdfMetadata,
  updatePdfMetadata,
  type PdfMetadata,
} from "@/lib/pdf";

const EMPTY_META: Omit<PdfMetadata, "hasXmpMetadata"> = {
  title: "",
  author: "",
  subject: "",
  keywords: "",
  creator: "",
  producer: "",
  creationDate: "",
  modificationDate: "",
};

export function MetadataPanel({ onActiveChange }: { onActiveChange?: (active: boolean) => void } = {}) {
  const [file, setFile] = useState<AcceptedFile | null>(null);
  useEffect(() => {
    onActiveChange?.(file !== null);
  }, [file, onActiveChange]);
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [form, setForm] = useState<Omit<PdfMetadata, "hasXmpMetadata">>(EMPTY_META);
  const [hasXmp, setHasXmp] = useState(false);
  const [stripXmp, setStripXmp] = useState(true);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [resultBytes, setResultBytes] = useState<Uint8Array | null>(null);
  const requestIdRef = useRef(0);

  const onAccept = useCallback(async ([accepted]: AcceptedFile[]) => {
    const requestId = ++requestIdRef.current;
    setFile(accepted);
    setPageCount(null);
    setFailure(null);
    setResultBytes(null);
    setLoading(true);

    try {
      const info = await inspectPdf(accepted.bytes);
      if (requestId !== requestIdRef.current) return;
      if (info.isEncrypted) {
        setFailure("This PDF is locked. Unlock it in the Unlock tool first.");
        return;
      }
      const meta = await readPdfMetadata(accepted.bytes);
      if (requestId !== requestIdRef.current) return;
      setPageCount(info.pageCount);
      setHasXmp(meta.hasXmpMetadata);
      setForm({
        title: meta.title,
        author: meta.author,
        subject: meta.subject,
        keywords: meta.keywords,
        creator: meta.creator,
        producer: meta.producer,
        creationDate: meta.creationDate,
        modificationDate: meta.modificationDate,
      });
    } catch {
      if (requestId !== requestIdRef.current) return;
      setFailure("Could not read metadata from this PDF. It may be corrupt.");
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, []);

  const updateField = (key: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setResultBytes(null);
  };

  const clearAll = () => {
    setForm(EMPTY_META);
    setStripXmp(true);
    setResultBytes(null);
  };

  const onSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!file) return;
    const requestId = ++requestIdRef.current;
    setSaving(true);
    setFailure(null);
    setResultBytes(null);
    try {
      const updated = await updatePdfMetadata(file.bytes, form, { stripXmp });
      if (requestId !== requestIdRef.current) return;
      setResultBytes(updated);
    } catch (error) {
      if (requestId !== requestIdRef.current) return;
      setFailure(error instanceof Error ? error.message : "Could not update metadata.");
    } finally {
      if (requestId === requestIdRef.current) setSaving(false);
    }
  };

  if (!file) {
    return (
      <div className="space-y-4">
        <div className="space-y-1.5 rounded-xl border border-border bg-card px-4 py-3">
          <p className="flex items-start gap-2 text-sm font-medium">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>Inspect, edit, or completely scrub hidden PDF properties locally.</span>
          </p>
          <p className="text-sm text-muted-foreground">
            PDFs often store your name, software version, timestamps, and an embedded XMP XML
            packet without showing them on the page. Leave fields blank to delete them.
          </p>
        </div>

        <FileDropzone label="Drop a PDF here, or click to choose" onAccept={(files) => void onAccept(files)} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PanelToolbar
        summary={
          <div className="text-sm min-w-0">
            <span className="break-words font-medium">{file.name}</span>{" "}
            <span className="text-muted-foreground tabular-nums">
              · {formatBytes(file.size)}
              {pageCount !== null ? ` · ${pageCount} page${pageCount === 1 ? "" : "s"}` : ""}
            </span>
          </div>
        }
        secondaryActions={
          <>
            {pageCount !== null && !loading && (
              <Button type="button" variant="outline" size="sm" onClick={clearAll}>
                <Eraser className="h-4 w-4" aria-hidden="true" />
                Reset fields
              </Button>
            )}
            <FileDropzone compact label="Change PDF" onAccept={(files) => void onAccept(files)} />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="sm:border-transparent sm:bg-transparent sm:shadow-none sm:hover:bg-secondary/50"
              onClick={() => {
                requestIdRef.current += 1;
                setFile(null);
                setPageCount(null);
                setFailure(null);
                setResultBytes(null);
              }}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </Button>
          </>
        }
        primaryAction={
          resultBytes ? (
            <Button
              size="sm"
              className="h-10 sm:h-9"
              onClick={() => downloadBytes(resultBytes, `metadata-${file.name}`)}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Download PDF
            </Button>
          ) : undefined
        }
      />

      {loading && (
        <div
          role="status"
          aria-busy="true"
          aria-label="Reading PDF metadata"
          className="grid grid-cols-1 gap-4 rounded-xl border border-border bg-card p-5 sm:grid-cols-2"
        >
          <span className="sr-only">Reading PDF metadata</span>
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="space-y-2">
              <Skeleton className="h-3.5 w-24 rounded-md" />
              <Skeleton className="h-10 w-full rounded-xl" />
            </div>
          ))}
        </div>
      )}

      {failure && (
        <p role="alert" className="text-sm text-destructive">
          {failure}
        </p>
      )}

      {resultBytes && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3">
          <div className="text-sm">
            <p className="font-medium">Metadata updated.</p>
            <p className="text-xs text-muted-foreground tabular-nums">
              Output size: {formatBytes(resultBytes.length)}
            </p>
          </div>
          <Button onClick={() => downloadBytes(resultBytes, `metadata-${file.name}`)}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Download PDF
          </Button>
        </div>
      )}

      {pageCount !== null && !loading && (
        <form onSubmit={(e) => void onSave(e)} className="space-y-4">

          <div className="grid grid-cols-1 gap-4 rounded-xl border border-border bg-card p-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="meta-title">Title</Label>
              <Input
                id="meta-title"
                value={form.title}
                onChange={(e) => updateField("title", e.target.value)}
                placeholder="Document title"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="meta-author">Author</Label>
              <Input
                id="meta-author"
                value={form.author}
                onChange={(e) => updateField("author", e.target.value)}
                placeholder="Author name"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="meta-subject">Subject</Label>
              <Input
                id="meta-subject"
                value={form.subject}
                onChange={(e) => updateField("subject", e.target.value)}
                placeholder="Subject or summary"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="meta-keywords">Keywords (comma-separated)</Label>
              <Input
                id="meta-keywords"
                value={form.keywords}
                onChange={(e) => updateField("keywords", e.target.value)}
                placeholder="invoice, finance, 2026"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="meta-creator">Creator application</Label>
              <Input
                id="meta-creator"
                value={form.creator}
                onChange={(e) => updateField("creator", e.target.value)}
                placeholder="e.g. Microsoft Word"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="meta-producer">PDF producer</Label>
              <Input
                id="meta-producer"
                value={form.producer}
                onChange={(e) => updateField("producer", e.target.value)}
                placeholder="e.g. Quartz PDFContext"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="meta-created">Creation date (UTC)</Label>
              <Input
                id="meta-created"
                type="datetime-local"
                value={form.creationDate}
                onChange={(e) => updateField("creationDate", e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="meta-modified">Modification date (UTC)</Label>
              <Input
                id="meta-modified"
                type="datetime-local"
                value={form.modificationDate}
                onChange={(e) => updateField("modificationDate", e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
            <div className="space-y-0.5">
              <Label htmlFor="strip-xmp" className="text-sm font-medium cursor-pointer">
                Strip hidden XMP metadata stream
              </Label>
              <p className="text-xs text-muted-foreground">
                {hasXmp
                  ? "This PDF contains an embedded XMP XML stream in its catalog. Keeping this on removes it."
                  : "No XMP stream detected, or keep enabled to ensure none remains."}
              </p>
            </div>
            <Switch id="strip-xmp" checked={stripXmp} onCheckedChange={setStripXmp} />
          </div>

          <Button type="submit" disabled={saving}>
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4" aria-hidden="true" />
            )}
            Apply metadata changes
          </Button>
        </form>
      )}
    </div>
  );
}
