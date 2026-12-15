import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { play } from "cuelume";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Expand,
  Loader2,
  RotateCw,
  ScanText,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { FileDropzone, type AcceptedFile } from "@/components/common/FileDropzone";
import { ImagePreviewDialog, type PreviewableImage } from "@/components/image/ImagePreviewDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MobileFullScreenDrawer } from "@/components/ui/mobile-drawer";
import { ToolIcon } from "@/components/home/ToolIcon";
import { MobileOptionList, type MobileOptionItem } from "@/components/ui/mobile-option-list";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  createCleanedPreviewBlob,
  DEFAULT_SCAN_CLEANUP_OPTIONS,
  DEFAULT_TYPESET_OPTIONS,
  exportCleanedScansToPdf,
  loadSourcePagesFromFiles,
  recognizeHandwritingPages,
  typesetTextToPdf,
  type OcrProgressUpdate,
  type ScanCleanupOptions,
  type ScanColorMode,
  type SourcePageInput,
  type TypesetFontFamily,
  type TypesetPageSize,
  type TypesetPdfOptions,
} from "@/lib/handwritingOcr";
import { downloadBytes, inspectPdf, isPdfBytes } from "@/lib/pdf";

type OutputMode = "retypeset" | "clean-scan";

const MOBILE_OCR_OPTIONS: MobileOptionItem<OutputMode>[] = [
  {
    id: "retypeset",
    title: "Read & re-typeset",
    description: "Recognize handwritten notes into editable text and export crisp typed PDF pages",
    badge: "OCR",
    icon: "retypeset",
  },
  {
    id: "clean-scan",
    title: "Clean up scan",
    description: "Whiten lined paper, boost pen ink contrast, and save cleaned PDF scans",
    badge: "Enhance",
    icon: "clean-scan",
  },
];

export function HandwritingToPdfTool({
  onActiveChange,
}: { onActiveChange?: (active: boolean) => void } = {}) {
  const [mode, setMode] = useState<OutputMode>("retypeset");
  const [mobileOpenMode, setMobileOpenMode] = useState<OutputMode | null>(null);
  const [pages, setPages] = useState<SourcePageInput[]>([]);
  useEffect(() => {
    onActiveChange?.(pages.length > 0);
  }, [pages.length, onActiveChange]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  // OCR / Re-typeset state
  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState<OcrProgressUpdate | null>(null);
  const [recognizedById, setRecognizedById] = useState<Record<string, { text: string; confidence: number }>>({});
  const [keepPageBreaks, setKeepPageBreaks] = useState(true);
  const [typesetOpts, setTypesetOpts] = useState<TypesetPdfOptions>(DEFAULT_TYPESET_OPTIONS);
  const [copied, setCopied] = useState(false);

  // Clean scan state
  const [scanOpts, setScanOpts] = useState<ScanCleanupOptions>(DEFAULT_SCAN_CLEANUP_OPTIONS);
  const [showOriginalScan, setShowOriginalScan] = useState(false);
  const [cleanedPreviewUrl, setCleanedPreviewUrl] = useState<string | null>(null);
  const [cleaningPreview, setCleaningPreview] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const previewSeqRef = useRef(0);
  const pagesRef = useRef<SourcePageInput[]>([]);
  pagesRef.current = pages;

  useEffect(
    () => () => {
      pagesRef.current.forEach((p) => URL.revokeObjectURL(p.url));
    },
    [],
  );

  useEffect(
    () => () => {
      if (cleanedPreviewUrl) URL.revokeObjectURL(cleanedPreviewUrl);
    },
    [cleanedPreviewUrl],
  );

  const onAcceptFiles = useCallback(async (accepted: AcceptedFile[]) => {
    setFailure(null);
    setLoadingFiles(true);

    try {
      const prepared: Array<{ name: string; bytes: Uint8Array; isPdf: boolean }> = [];
      for (const file of accepted) {
        const isPdf = isPdfBytes(file.bytes);
        if (isPdf) {
          const info = await inspectPdf(file.bytes);
          if (info.isEncrypted) {
            setFailure(`${file.name} is password-locked. Unlock it in the Unlock tool first.`);
            continue;
          }
        }
        prepared.push({ name: file.name, bytes: file.bytes, isPdf });
      }

      if (prepared.length > 0) {
        const loaded = await loadSourcePagesFromFiles(prepared);
        setPages((prev) => {
          const next = [...prev, ...loaded].map((item, idx) => ({
            ...item,
            pageNumber: idx + 1,
          }));
          return next;
        });
      }
    } catch {
      setFailure("Could not load one or more files. They may be corrupt.");
    } finally {
      setLoadingFiles(false);
    }
  }, []);

  const currentPage = pages[activeIdx];

  // Update live cleaned scan preview when in clean-scan mode.
  useEffect(() => {
    if (mode !== "clean-scan" || !currentPage || showOriginalScan) return;
    const seq = ++previewSeqRef.current;
    setCleaningPreview(true);
    const timer = window.setTimeout(async () => {
      try {
        const blob = await createCleanedPreviewBlob(currentPage, scanOpts);
        if (seq !== previewSeqRef.current) return;
        const url = URL.createObjectURL(blob);
        setCleanedPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return url;
        });
      } catch {
        // Ignore transient preview errors
      } finally {
        if (seq === previewSeqRef.current) setCleaningPreview(false);
      }
    }, 150);

    return () => {
      window.clearTimeout(timer);
      previewSeqRef.current += 1;
    };
  }, [mode, currentPage, scanOpts, showOriginalScan]);

  const rotateCurrentPage = () => {
    if (!currentPage) return;
    setPages((prev) =>
      prev.map((p) =>
        p.id === currentPage.id
          ? { ...p, rotation: ((p.rotation + 90) % 360) as SourcePageInput["rotation"] }
          : p,
      ),
    );
  };

  const removeCurrentPage = () => {
    if (!currentPage) return;
    URL.revokeObjectURL(currentPage.url);
    setPages((prev) => {
      const next = prev
        .filter((p) => p.id !== currentPage.id)
        .map((p, idx) => ({ ...p, pageNumber: idx + 1 }));
      setActiveIdx((idx) => Math.max(0, Math.min(idx, next.length - 1)));
      return next;
    });
  };

  const runOcr = async () => {
    if (pages.length === 0) return;
    setFailure(null);
    setOcrRunning(true);
    setOcrProgress({
      pageNumber: 1,
      totalPages: pages.length,
      status: "Starting OCR engine",
      progress: 0,
    });

    try {
      const results = await recognizeHandwritingPages(pages, (update) => {
        setOcrProgress(update);
      });
      const nextMap: Record<string, { text: string; confidence: number }> = {};
      results.forEach((res, idx) => {
        const page = pages[idx];
        if (page) {
          nextMap[page.id] = { text: res.text, confidence: res.confidence };
        }
      });
      setRecognizedById(nextMap);
    } catch {
      setFailure(
        "OCR could not finish. Make sure your browser can load the local OCR engine and try again.",
      );
    } finally {
      setOcrRunning(false);
      setOcrProgress(null);
    }
  };

  const hasRecognizedAny = pages.some((p) => p.id in recognizedById);
  const currentText = currentPage ? (recognizedById[currentPage.id]?.text ?? "") : "";
  const currentConfidence = currentPage ? recognizedById[currentPage.id]?.confidence : undefined;

  const updateCurrentText = (nextText: string) => {
    if (!currentPage) return;
    setRecognizedById((prev) => ({
      ...prev,
      [currentPage.id]: {
        text: nextText,
        confidence: prev[currentPage.id]?.confidence ?? 100,
      },
    }));
  };

  const copyAllText = async () => {
    const combined = pages
      .map((p) => recognizedById[p.id]?.text ?? "")
      .filter(Boolean)
      .join("\n\n");
    if (!combined) return;
    await navigator.clipboard.writeText(combined);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const onExportRetypeset = async () => {
    if (pages.length === 0) return;
    setExporting(true);
    setFailure(null);
    try {
      const texts = pages.map((p) => recognizedById[p.id]?.text ?? "");
      const payload = keepPageBreaks ? texts : [texts.filter(Boolean).join("\n\n")];
      const pdfBytes = await typesetTextToPdf(payload, typesetOpts);
      downloadBytes(pdfBytes, "typeset-notes.pdf");
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "Could not generate PDF.");
    } finally {
      setExporting(false);
    }
  };

  const onExportCleanScan = async () => {
    if (pages.length === 0) return;
    setExporting(true);
    setFailure(null);
    try {
      const pdfBytes = await exportCleanedScansToPdf(pages, scanOpts);
      downloadBytes(pdfBytes, "cleaned-handwriting.pdf");
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "Could not export cleaned PDF.");
    } finally {
      setExporting(false);
    }
  };

  const activePreviewItem = useMemo<PreviewableImage | null>(() => {
    if (!previewOpen || !currentPage) return null;
    const isCleaned = mode === "clean-scan" && Boolean(cleanedPreviewUrl);
    return {
      id: currentPage.id,
      name: currentPage.name,
      outputFilename: `${currentPage.name} — Page ${activeIdx + 1} of ${pages.length}`,
      outputUrl: isCleaned ? (cleanedPreviewUrl ?? currentPage.url) : currentPage.url,
      originalUrl: isCleaned ? currentPage.url : undefined,
      primaryLabel: "Cleaned",
      secondaryLabel: "Original",
      subtitle: `Page ${activeIdx + 1} of ${pages.length}`,
      transparentStage: false,
    };
  }, [previewOpen, currentPage, mode, cleanedPreviewUrl, activeIdx, pages.length]);

  const modeSwitcher = (
    <div
      role="tablist"
      aria-label="Handwriting to PDF mode"
      className="grid grid-cols-2 rounded-2xl border border-border bg-card p-1 shadow-xs"
    >
      <button data-cuelume-tap=""
        type="button"
        role="tab"
        aria-selected={mode === "retypeset"}
        onClick={() => setMode("retypeset")}
        className={`flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-all ${
          mode === "retypeset"
            ? "bg-primary text-primary-foreground shadow-sm"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <ToolIcon id="retypeset" className="size-6" />
        Read & re-typeset
      </button>
      <button data-cuelume-tap=""
        type="button"
        role="tab"
        aria-selected={mode === "clean-scan"}
        onClick={() => setMode("clean-scan")}
        className={`flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-all ${
          mode === "clean-scan"
            ? "bg-primary text-primary-foreground shadow-sm"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <ToolIcon id="clean-scan" className="size-6" />
        Clean up scan
      </button>
    </div>
  );

  const openMobileMode = (nextMode: OutputMode) => {
    setMode(nextMode);
    setMobileOpenMode(nextMode);
  };

  const closeMobileDrawer = () => {
    setMobileOpenMode(null);
    play("navigate", { direction: "back", emphasis: "subtle" });
  };

  const renderWorkspace = (showModeSwitcher: boolean) => (
    <>
      {pages.length === 0 && (
        <>
          {showModeSwitcher && (
            <div className="mx-auto max-w-2xl">{modeSwitcher}</div>
          )}

          <FileDropzone
            kind="pdfOrImage"
            multiple
            label="Drop handwritten PDFs or photos (JPEG, PNG, WebP) here, or click to choose"
            onAccept={(files) => void onAcceptFiles(files)}
          />
        </>
      )}

      {pages.length > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:rounded-xl sm:px-4 sm:py-2.5">
          {showModeSwitcher && (
            <div className="w-full sm:w-auto sm:min-w-72">{modeSwitcher}</div>
          )}
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <span className="text-xs text-muted-foreground tabular-nums">
              {pages.length} page{pages.length === 1 ? "" : "s"} loaded
            </span>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
              <FileDropzone
                compact
                kind="pdfOrImage"
                multiple
                label="Add pages"
                onAccept={(files) => void onAcceptFiles(files)}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="sm:border-transparent sm:bg-transparent sm:shadow-none sm:hover:bg-secondary/50"
                onClick={() => {
                  previewSeqRef.current += 1;
                  pages.forEach((p) => URL.revokeObjectURL(p.url));
                  setPages([]);
                  setActiveIdx(0);
                  setRecognizedById({});
                  setPreviewOpen(false);
                  setFailure(null);
                }}
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Clear
              </Button>
            </div>
          </div>
        </div>
      )}

      {loadingFiles && (
        <div
          role="status"
          aria-busy="true"
          aria-label="Preparing pages"
          className="grid gap-6 lg:grid-cols-12 items-start"
        >
          <span className="sr-only">Preparing pages</span>
          <Skeleton className="h-[400px] w-full rounded-2xl lg:col-span-6" />
          <div className="space-y-3 rounded-2xl border border-border bg-card p-4 lg:col-span-6">
            <Skeleton className="h-5 w-36 rounded-lg" />
            <Skeleton className="h-44 w-full rounded-xl" />
            <Skeleton className="h-10 w-36 rounded-xl" />
          </div>
        </div>
      )}

      {failure && (
        <p role="alert" className="text-sm text-destructive">
          {failure}
        </p>
      )}

      {pages.length > 0 && currentPage && (
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          {/* Left: Page Preview + Pagination + Rotate/Remove */}
          <div className="space-y-3 lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm">
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={rotateCurrentPage}
                  title="Rotate 90°"
                >
                  <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Rotate
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={removeCurrentPage}
                  title="Remove page"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
                {mode === "clean-scan" && (
                  <div className="inline-flex rounded-lg border border-border bg-secondary/40 p-0.5 text-xs">
                    <button data-cuelume-tap=""
                      type="button"
                      onClick={() => setShowOriginalScan(false)}
                      className={`rounded-md px-2 py-1 font-medium ${
                        !showOriginalScan ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                      }`}
                    >
                      Cleaned
                    </button>
                    <button data-cuelume-tap=""
                      type="button"
                      onClick={() => setShowOriginalScan(true)}
                      className={`rounded-md px-2 py-1 font-medium ${
                        showOriginalScan ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                      }`}
                    >
                      Original
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={activeIdx === 0}
                  onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="px-2 text-xs text-muted-foreground tabular-nums">
                  Page {activeIdx + 1} / {pages.length}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={activeIdx >= pages.length - 1}
                  onClick={() => setActiveIdx((i) => Math.min(pages.length - 1, i + 1))}
                  aria-label="Next page"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <button
              type="button"
              aria-label={`Open preview of ${currentPage.name}`}
              onClick={() => setPreviewOpen(true)}
              className="group relative block w-full overflow-hidden rounded-xl border border-border bg-white shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {mode === "clean-scan" && !showOriginalScan && cleanedPreviewUrl ? (
                <img
                  src={cleanedPreviewUrl}
                  alt={`Cleaned page ${currentPage.pageNumber}`}
                  className="block w-full h-auto"
                />
              ) : (
                <img
                  src={currentPage.url}
                  alt={currentPage.name}
                  style={{ transform: `rotate(${currentPage.rotation}deg)` }}
                  className="block w-full h-auto"
                />
              )}
              <span className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1 rounded-md border border-border bg-card/90 px-2.5 py-1 text-xs font-medium text-foreground shadow-sm backdrop-blur sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100">
                <Expand className="h-3.5 w-3.5" aria-hidden="true" />
                Preview
              </span>
              {mode === "clean-scan" && cleaningPreview && !showOriginalScan && (
                <div className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-card/90 px-2.5 py-1 text-xs shadow">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                  Cleaning…
                </div>
              )}
            </button>

            <p className="text-xs text-muted-foreground truncate">{currentPage.name}</p>
          </div>

          {/* Right: Either OCR + Typeset Controls OR Scan Cleanup Controls */}
          <div className="space-y-4 rounded-xl border border-border bg-card p-4 lg:col-span-6">
            {mode === "retypeset" ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold">Read & re-typeset</h3>
                    <p className="text-xs text-muted-foreground">
                      Recognize handwriting in your browser, review or edit the text, then export
                      a clean searchable PDF.
                    </p>
                  </div>
                  <Button
                    type="button"
                    onClick={() => void runOcr()}
                    disabled={ocrRunning}
                  >
                    {ocrRunning ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <ScanText className="h-4 w-4" aria-hidden="true" />
                    )}
                    {ocrRunning
                      ? "Reading…"
                      : hasRecognizedAny
                        ? "Re-read handwriting"
                        : "Read handwriting"}
                  </Button>
                </div>

                {ocrProgress && (
                  <div className="space-y-1.5 rounded-lg border border-border/80 bg-secondary/20 p-3 text-xs">
                    <div className="flex justify-between">
                      <span>
                        Page {ocrProgress.pageNumber} of {ocrProgress.totalPages} —{" "}
                        {ocrProgress.status}
                      </span>
                      <span className="tabular-nums font-medium">
                        {Math.round(ocrProgress.progress * 100)}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full bg-primary transition-all"
                        style={{ width: `${Math.round(ocrProgress.progress * 100)}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="ocr-page-text" className="text-xs font-medium">
                      Extracted text (Page {activeIdx + 1})
                      {currentConfidence !== undefined && (
                        <span className="ml-2 font-normal text-muted-foreground tabular-nums">
                          · {currentConfidence}% OCR confidence
                        </span>
                      )}
                    </Label>
                    {hasRecognizedAny && (
                      <button data-cuelume-tap=""
                        type="button"
                        onClick={() => void copyAllText()}
                        className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                      >
                        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        {copied ? "Copied" : "Copy all text"}
                      </button>
                    )}
                  </div>
                  <Textarea
                    id="ocr-page-text"
                    style={{ height: "15rem" }}
                    value={currentText}
                    onChange={(e) => updateCurrentText(e.target.value)}
                    placeholder={
                      hasRecognizedAny
                        ? "No text found on this page — type or edit here."
                        : 'Click "Read handwriting" above to transcribe this page automatically, or type text manually.'
                    }
                    className="font-sans text-sm leading-relaxed"
                  />
                </div>

                <div className="grid gap-3 border-t border-border pt-3 sm:grid-cols-2">
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="ts-title" className="text-xs">
                      Document title (optional)
                    </Label>
                    <Input
                      id="ts-title"
                      value={typesetOpts.title ?? ""}
                      onChange={(e) =>
                        setTypesetOpts((prev) => ({ ...prev, title: e.target.value }))
                      }
                      placeholder="e.g. Lecture Notes — Week 4"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="ts-font" className="text-xs">
                      Computer font
                    </Label>
                    <Select
                      value={typesetOpts.fontFamily}
                      onValueChange={(v) =>
                        setTypesetOpts((prev) => ({
                          ...prev,
                          fontFamily: v as TypesetFontFamily,
                        }))
                      }
                    >
                      <SelectTrigger id="ts-font">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="sans">Sans-serif (Helvetica)</SelectItem>
                        <SelectItem value="serif">Serif (Times Roman)</SelectItem>
                        <SelectItem value="mono">Monospace (Courier)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="ts-pagesize" className="text-xs">
                      Page size
                    </Label>
                    <Select
                      value={typesetOpts.pageSize}
                      onValueChange={(v) =>
                        setTypesetOpts((prev) => ({
                          ...prev,
                          pageSize: v as TypesetPageSize,
                        }))
                      }
                    >
                      <SelectTrigger id="ts-pagesize">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="a4">A4</SelectItem>
                        <SelectItem value="letter">US Letter</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="ts-size" className="text-xs">
                      Font size{" "}
                      <span className="tabular-nums text-muted-foreground">
                        {typesetOpts.fontSizePt}pt
                      </span>
                    </Label>
                    <input
                      id="ts-size"
                      type="range"
                      min={9.5}
                      max={16}
                      step={0.5}
                      value={typesetOpts.fontSizePt}
                      onChange={(e) =>
                        setTypesetOpts((prev) => ({
                          ...prev,
                          fontSizePt: Number(e.target.value),
                        }))
                      }
                      className="w-full"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="ts-leading" className="text-xs">
                      Line spacing{" "}
                      <span className="tabular-nums text-muted-foreground">
                        {typesetOpts.lineHeight}×
                      </span>
                    </Label>
                    <input
                      id="ts-leading"
                      type="range"
                      min={1.2}
                      max={2}
                      step={0.1}
                      value={typesetOpts.lineHeight}
                      onChange={(e) =>
                        setTypesetOpts((prev) => ({
                          ...prev,
                          lineHeight: Number(e.target.value),
                        }))
                      }
                      className="w-full"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-lg border border-border/70 px-3 py-2">
                    <Label htmlFor="ts-breaks" className="text-xs cursor-pointer">
                      Keep original page breaks
                    </Label>
                    <Switch
                      id="ts-breaks"
                      checked={keepPageBreaks}
                      onCheckedChange={setKeepPageBreaks}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-lg border border-border/70 px-3 py-2">
                    <Label htmlFor="ts-nums" className="text-xs cursor-pointer">
                      Page numbers
                    </Label>
                    <Switch
                      id="ts-nums"
                      checked={typesetOpts.includePageNumbers}
                      onCheckedChange={(checked) =>
                        setTypesetOpts((prev) => ({ ...prev, includePageNumbers: checked }))
                      }
                    />
                  </div>
                </div>

                <Button
                  className="w-full"
                  onClick={() => void onExportRetypeset()}
                  disabled={exporting || ocrRunning || !hasRecognizedAny}
                >
                  {exporting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Download className="h-4 w-4" aria-hidden="true" />
                  )}
                  {exporting ? "Typesetting PDF…" : "Download clean typeset PDF"}
                </Button>
              </>
            ) : (
              <>
                <div>
                  <h3 className="text-sm font-semibold">Clean up scan</h3>
                  <p className="text-xs text-muted-foreground">
                    Keep your original handwriting while removing uneven camera shadows, yellowing,
                    and optional notebook lines.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Output style</Label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: "color-clean", label: "Color ink" },
                        { id: "grayscale", label: "Grayscale" },
                        { id: "bw-ink", label: "Crisp B&W" },
                      ] as const
                    ).map((opt) => (
                      <button data-cuelume-tap=""
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setScanOpts((prev) => ({
                            ...prev,
                            colorMode: opt.id as ScanColorMode,
                          }))
                        }
                        className={`rounded-lg border py-1.5 text-xs font-medium transition-colors ${
                          scanOpts.colorMode === opt.id
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-background hover:bg-secondary/40"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="scan-white" className="text-xs">
                    Paper whitening{" "}
                    <span className="tabular-nums text-muted-foreground">
                      {scanOpts.paperWhitening}%
                    </span>
                  </Label>
                  <input
                    id="scan-white"
                    type="range"
                    min={15}
                    max={95}
                    step={5}
                    value={scanOpts.paperWhitening}
                    onChange={(e) =>
                      setScanOpts((prev) => ({
                        ...prev,
                        paperWhitening: Number(e.target.value),
                      }))
                    }
                    className="w-full"
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="scan-contrast" className="text-xs">
                    Ink contrast{" "}
                    <span className="tabular-nums text-muted-foreground">
                      {scanOpts.inkContrast}%
                    </span>
                  </Label>
                  <input
                    id="scan-contrast"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={scanOpts.inkContrast}
                    onChange={(e) =>
                      setScanOpts((prev) => ({
                        ...prev,
                        inkContrast: Number(e.target.value),
                      }))
                    }
                    className="w-full"
                  />
                </div>

                <div className="flex items-center justify-between gap-3 rounded-lg border border-border/70 px-3 py-2.5">
                  <div className="space-y-0.5">
                    <Label htmlFor="scan-lines" className="text-xs font-medium cursor-pointer">
                      Suppress faint ruled / grid lines
                    </Label>
                    <p className="text-[11px] text-muted-foreground">
                      Fades light notebook ruling while preserving darker pen strokes.
                    </p>
                  </div>
                  <Switch
                    id="scan-lines"
                    checked={scanOpts.removeNotebookLines}
                    onCheckedChange={(checked) =>
                      setScanOpts((prev) => ({ ...prev, removeNotebookLines: checked }))
                    }
                  />
                </div>

                <Button
                  className="w-full"
                  onClick={() => void onExportCleanScan()}
                  disabled={exporting}
                >
                  {exporting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Download className="h-4 w-4" aria-hidden="true" />
                  )}
                  {exporting
                    ? "Building cleaned PDF…"
                    : `Download cleaned PDF (${pages.length} page${pages.length === 1 ? "" : "s"})`}
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );

  return (
    <div className="space-y-4">
      {pages.length === 0 && (
        <div className="flex items-start gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <span>
            Everything runs in your browser. Handwriting recognition and scan cleanup happen locally
            on your device — your notes and photos are never uploaded.
          </span>
        </div>
      )}

      {/* Mobile: Options-first selection -> opens full-screen drawer */}
      <MobileOptionList
        heading="Choose Workflow"
        options={MOBILE_OCR_OPTIONS}
        onSelect={openMobileMode}
      />

      {/* Desktop: Tab Switcher + Workspace */}
      <div className="hidden md:block space-y-4">
        {renderWorkspace(true)}
      </div>

      {/* Mobile Full-Screen Converter Drawer */}
      <MobileFullScreenDrawer
        open={mobileOpenMode !== null}
        onClose={closeMobileDrawer}
        title={mobileOpenMode === "clean-scan" ? "Clean up scan" : "Read & re-typeset"}
        backLabel="Workflows"
      >
        {mobileOpenMode !== null ? (
          <div className="space-y-4">{renderWorkspace(false)}</div>
        ) : null}
      </MobileFullScreenDrawer>

      <ImagePreviewDialog
        item={activePreviewItem}
        hasPrev={activeIdx > 0}
        hasNext={activeIdx < pages.length - 1}
        onPrev={() => setActiveIdx((i) => Math.max(0, i - 1))}
        onNext={() => setActiveIdx((i) => Math.min(pages.length - 1, i + 1))}
        onClose={() => setPreviewOpen(false)}
      />
    </div>
  );
}
