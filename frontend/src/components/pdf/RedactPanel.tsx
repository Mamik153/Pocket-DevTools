import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Eraser,
  FileCheck2,
  Loader2,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { FileDropzone, type AcceptedFile } from "@/components/common/FileDropzone";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  downloadBytes,
  inspectPdf,
  renderPdfPagesWithMetrics,
  type PreviewPage,
} from "@/lib/pdf";
import {
  AUTO_DETECT_CATEGORIES,
  exportRedactedPdf,
  PII_CATEGORY_META,
  scanPdfForPii,
  type AutoDetectCategory,
  type ManualRedactionBox,
  type NormalizedBox,
  type OcrScanMode,
  type PiiFinding,
  type RedactScanResult,
} from "@/lib/pdfRedact";

const BAR_COLORS = [
  { label: "Black", hex: "#000000" },
  { label: "Charcoal", hex: "#1e293b" },
  { label: "White", hex: "#ffffff" },
];

const DEFAULT_ENABLED = new Set<AutoDetectCategory>(
  AUTO_DETECT_CATEGORIES.filter((c) => c.defaultEnabled).map((c) => c.id),
);

export function RedactPanel({ onActiveChange }: { onActiveChange?: (active: boolean) => void } = {}) {
  const [file, setFile] = useState<AcceptedFile | null>(null);
  useEffect(() => {
    onActiveChange?.(file !== null);
  }, [file, onActiveChange]);
  const [pages, setPages] = useState<PreviewPage[]>([]);
  const [activePageIdx, setActivePageIdx] = useState(0);
  const [scanResult, setScanResult] = useState<RedactScanResult | null>(null);
  const [findings, setFindings] = useState<PiiFinding[]>([]);
  const [manualBoxes, setManualBoxes] = useState<ManualRedactionBox[]>([]);

  // Find & redact sidebar controls
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [phrasesInput, setPhrasesInput] = useState("");
  const [enabledCategories, setEnabledCategories] =
    useState<Set<AutoDetectCategory>>(DEFAULT_ENABLED);
  const [ocrMode, setOcrMode] = useState<OcrScanMode>("all");

  // Canvas interaction
  const [dragToMark, setDragToMark] = useState(true);
  const [previewSolid, setPreviewSolid] = useState(false);
  const [draftBox, setDraftBox] = useState<NormalizedBox | null>(null);
  const [barColor, setBarColor] = useState("#000000");
  const [dpi, setDpi] = useState(200);

  // Progress & errors
  const [loadingPages, setLoadingPages] = useState(false);
  const [scanStatus, setScanStatus] = useState<string | null>(null);
  const [exporting, setExporting] = useState<{ done: number; total: number } | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const drawStartRef = useRef<{ xPct: number; yPct: number } | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => () => pages.forEach((p) => URL.revokeObjectURL(p.url)), [pages]);

  const parsedPhrases = useMemo(
    () =>
      phrasesInput
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean),
    [phrasesInput],
  );

  const runScan = useCallback(
    async (
      target: AcceptedFile,
      phrases: readonly string[],
      categories: ReadonlySet<AutoDetectCategory>,
      selectedOcrMode: OcrScanMode,
    ) => {
      const requestId = ++requestIdRef.current;
      setFailure(null);
      setScanStatus("Scanning PDF…");

      try {
        const result = await scanPdfForPii(target.bytes, {
          customTerms: phrases,
          enabledCategories: categories,
          ocrMode: selectedOcrMode,
          onStatus: (status) => {
            if (requestId === requestIdRef.current) setScanStatus(status);
          },
        });
        if (requestId !== requestIdRef.current) return;
        setScanResult(result);
        setFindings(result.findings);
      } catch {
        if (requestId !== requestIdRef.current) return;
        setFailure("Could not scan this PDF. It may be corrupt or unreadable.");
      } finally {
        if (requestId === requestIdRef.current) setScanStatus(null);
      }
    },
    [],
  );

  const onAccept = useCallback(
    async ([accepted]: AcceptedFile[]) => {
      const requestId = ++requestIdRef.current;
      setFile(accepted);
      setPages([]);
      setActivePageIdx(0);
      setScanResult(null);
      setFindings([]);
      setManualBoxes([]);
      setFailure(null);
      setLoadingPages(true);

      try {
        const info = await inspectPdf(accepted.bytes);
        if (requestId !== requestIdRef.current) return;
        if (info.isEncrypted) {
          setFailure("This PDF is locked. Unlock it in the Unlock tool first.");
          setLoadingPages(false);
          return;
        }

        const rendered = await renderPdfPagesWithMetrics(accepted.bytes, { dpi: 140 });
        if (requestId !== requestIdRef.current) {
          rendered.forEach((p) => URL.revokeObjectURL(p.url));
          return;
        }
        setPages(rendered);
        setLoadingPages(false);

        // Run initial fast text/metadata/invisible-text scan immediately on upload;
        // OCR runs automatically on scanned pages or when user clicks "Find and mark".
        await runScan(accepted, parsedPhrases, enabledCategories, "scanned-only");
      } catch {
        if (requestId !== requestIdRef.current) return;
        setFailure("Could not open this PDF. It may be corrupt or unreadable.");
        setLoadingPages(false);
      }
    },
    [enabledCategories, parsedPhrases, runScan],
  );

  const resetFile = () => {
    requestIdRef.current += 1;
    setFile(null);
    setPages([]);
    setScanResult(null);
    setFindings([]);
    setManualBoxes([]);
    setScanStatus(null);
    setFailure(null);
  };

  const toggleCategory = (id: AutoDetectCategory) => {
    setEnabledCategories((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const removeFinding = (id: string) => {
    setFindings((prev) => prev.filter((item) => item.id !== id));
  };

  const currentPage = pages[activePageIdx];

  const currentPageMarksCount = useMemo(() => {
    if (!currentPage) return 0;
    const pNum = currentPage.pageNumber;
    return (
      findings.filter((f) => f.pageNumber === pNum && f.boxes.length > 0).length +
      manualBoxes.filter((b) => b.pageNumber === pNum).length
    );
  }, [currentPage, findings, manualBoxes]);

  const clearCurrentPageMarks = () => {
    if (!currentPage) return;
    const pNum = currentPage.pageNumber;
    setFindings((prev) => prev.filter((f) => f.pageNumber !== pNum));
    setManualBoxes((prev) => prev.filter((b) => b.pageNumber !== pNum));
  };

  // Drag-to-mark rectangle drawing on page
  const onOverlayPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragToMark || !currentPage) return;
    if ((event.target as HTMLElement).closest("[data-mark-action]")) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const xPct = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const yPct = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    drawStartRef.current = { xPct, yPct };
    setDraftBox({ xPct, yPct, widthPct: 0, heightPct: 0 });
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onOverlayPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = drawStartRef.current;
    if (!start) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const curX = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const curY = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    setDraftBox({
      xPct: Math.min(start.xPct, curX),
      yPct: Math.min(start.yPct, curY),
      widthPct: Math.abs(curX - start.xPct),
      heightPct: Math.abs(curY - start.yPct),
    });
  };

  const onOverlayPointerUp = () => {
    if (!drawStartRef.current || !currentPage || !draftBox) {
      drawStartRef.current = null;
      setDraftBox(null);
      return;
    }
    if (draftBox.widthPct > 0.008 && draftBox.heightPct > 0.008) {
      setManualBoxes((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          pageNumber: currentPage.pageNumber,
          ...draftBox,
        },
      ]);
    }
    drawStartRef.current = null;
    setDraftBox(null);
  };

  const onApplyRedactions = async () => {
    if (!file) return;
    setFailure(null);
    setExporting({ done: 0, total: pages.length });

    const boxesByPage = new Map<number, NormalizedBox[]>();
    for (const item of findings) {
      if (!item.selected) continue;
      const existing = boxesByPage.get(item.pageNumber) ?? [];
      existing.push(...item.boxes);
      boxesByPage.set(item.pageNumber, existing);
    }
    for (const box of manualBoxes) {
      const existing = boxesByPage.get(box.pageNumber) ?? [];
      existing.push(box);
      boxesByPage.set(box.pageNumber, existing);
    }

    try {
      const redacted = await exportRedactedPdf(file.bytes, {
        dpi,
        barColor,
        boxesByPage,
        onProgress: (done, total) => setExporting({ done, total }),
      });
      downloadBytes(redacted, `redacted-${file.name}`);
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "Failed to apply redactions.");
    } finally {
      setExporting(null);
    }
  };

  const matchedPagesSet = useMemo(() => {
    const set = new Set<number>();
    findings.forEach((f) => set.add(f.pageNumber));
    manualBoxes.forEach((b) => set.add(b.pageNumber));
    return set;
  }, [findings, manualBoxes]);

  const totalMarkedCount = findings.length + manualBoxes.length;

  if (!file) {
    return (
      <div className="space-y-4">
        <div className="space-y-1.5 rounded-xl border border-border bg-card px-4 py-3">
          <p className="flex items-start gap-2 text-sm font-medium">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>Irreversible client-side PII redaction — nothing ever leaves your browser.</span>
          </p>
          <p className="text-sm text-muted-foreground">
            Detects Aadhaar, PAN, payment cards, phone numbers, emails, IFSC codes, text inside
            scanned images (OCR), invisible text, and hidden metadata. Redactions are burned
            directly into page pixels with all text layers and metadata stripped.
          </p>
        </div>

        <FileDropzone
          label="Drop a PDF to scan & redact, or click to choose"
          onAccept={(files) => void onAccept(files)}
        />

        {failure && (
          <p role="alert" className="text-sm text-destructive">
            {failure}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Toolbar matching attached reference UX */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card px-3 py-2.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button data-cuelume-tap=""
            type="button"
            onClick={() => setDragToMark((prev) => !prev)}
            className={`inline-flex max-w-full items-center gap-2 rounded-xl border px-3 py-1.5 text-left text-xs font-medium transition-colors ${
              dragToMark
                ? "border-primary/40 bg-primary/10 text-primary"
                : "border-border bg-background text-muted-foreground hover:text-foreground"
            }`}
          >
            <Eraser className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Drag to mark areas for permanent removal</span>
            <span className="sm:hidden">Drag to mark areas</span>
          </button>

          <button data-cuelume-tap=""
            type="button"
            disabled={currentPageMarksCount === 0}
            onClick={clearCurrentPageMarks}
            className="rounded-xl px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary/60 hover:text-foreground disabled:opacity-40 disabled:pointer-events-none"
          >
            Clear Page ({currentPageMarksCount})
          </button>

          <button data-cuelume-tap=""
            type="button"
            onClick={() => setPreviewSolid((prev) => !prev)}
            className={`rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              previewSolid
                ? "border-foreground bg-foreground text-background"
                : "border-border bg-background text-muted-foreground hover:text-foreground"
            }`}
          >
            {previewSolid ? "Preview: Blacked out" : "Preview: Outlined"}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {pages.length > 0 && (
            <div className="flex items-center gap-1 rounded-xl border border-border bg-background px-1.5 py-0.5 text-xs">
              <button data-cuelume-tap=""
                type="button"
                disabled={activePageIdx === 0}
                onClick={() => setActivePageIdx((i) => Math.max(0, i - 1))}
                aria-label="Previous page"
                className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-35"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="px-1.5 tabular-nums text-muted-foreground">
                {activePageIdx + 1} / {pages.length}
              </span>
              <button data-cuelume-tap=""
                type="button"
                disabled={activePageIdx >= pages.length - 1}
                onClick={() => setActivePageIdx((i) => Math.min(pages.length - 1, i + 1))}
                aria-label="Next page"
                className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-35"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <Button
            type="button"
            variant={sidebarOpen ? "secondary" : "outline"}
            size="sm"
            onClick={() => setSidebarOpen((prev) => !prev)}
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            Find &amp; redact
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={() => void onApplyRedactions()}
            disabled={exporting !== null || pages.length === 0}
          >
            {exporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {exporting
              ? `Applying (${exporting.done}/${exporting.total})…`
              : "Apply Redactions"}
          </Button>

          <button data-cuelume-tap=""
            type="button"
            onClick={resetFile}
            aria-label="Close file and choose another PDF"
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Hidden metadata notice */}
      {scanResult && scanResult.metadataFindings.length > 0 && (
        <div className="animate-pop-in flex flex-wrap items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-950">
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <span>
            <strong>Hidden metadata detected</strong> (
            {scanResult.metadataFindings.map((m) => m.label).join(", ")}) — automatically stripped
            when you click <strong>Apply Redactions</strong>.
          </span>
        </div>
      )}

      {loadingPages && (
        <div
          role="status"
          aria-busy="true"
          aria-label="Rendering PDF pages"
          className="grid gap-6 lg:grid-cols-12 items-start"
        >
          <span className="sr-only">Rendering PDF pages</span>
          <Skeleton className="h-[440px] w-full rounded-2xl lg:col-span-7" />
          <div className="space-y-3 rounded-2xl border border-border bg-card p-4 lg:col-span-5">
            <Skeleton className="h-5 w-40 rounded-lg" />
            <Skeleton className="h-12 w-full rounded-xl" />
            <Skeleton className="h-12 w-full rounded-xl" />
            <Skeleton className="h-12 w-full rounded-xl" />
          </div>
        </div>
      )}

      {failure && (
        <p role="alert" className="text-sm text-destructive">
          {failure}
        </p>
      )}

      {/* Main Split Workspace: Page Canvas + Find & Redact Sidebar */}
      {pages.length > 0 && (
        <div className="grid gap-5 lg:grid-cols-12 items-start">
          {/* Document Page Canvas */}
          <div className={sidebarOpen ? "lg:col-span-7 xl:col-span-8" : "lg:col-span-12"}>
            <div className="rounded-2xl border border-border bg-secondary/25 p-3 sm:p-5">
              {currentPage && (
                <div
                  onPointerDown={onOverlayPointerDown}
                  onPointerMove={onOverlayPointerMove}
                  onPointerUp={onOverlayPointerUp}
                  className={`relative mx-auto overflow-hidden rounded-lg border border-border bg-white shadow-sm ${
                    dragToMark ? "cursor-crosshair touch-none select-none" : ""
                  }`}
                >
                  <img
                    src={currentPage.url}
                    alt={`Page ${currentPage.pageNumber}`}
                    draggable={false}
                    className="block w-full h-auto select-none"
                  />

                  {/* Marked PII & phrase boxes */}
                  {findings
                    .filter((f) => f.pageNumber === currentPage.pageNumber)
                    .flatMap((finding) => {
                      const meta = PII_CATEGORY_META[finding.category];
                      return finding.boxes.map((box, idx) => (
                        <div
                          key={`${finding.id}-${idx}`}
                          title={`${meta.label}: ${finding.value}`}
                          style={{
                            left: `${box.xPct * 100}%`,
                            top: `${box.yPct * 100}%`,
                            width: `${box.widthPct * 100}%`,
                            height: `${box.heightPct * 100}%`,
                            borderColor: previewSolid ? barColor : "#0f172a",
                            backgroundColor: previewSolid ? barColor : meta.fillColor,
                          }}
                          className="group absolute rounded-[2px] border-[1.5px]"
                        >
                          <button data-cuelume-tap=""
                            type="button"
                            data-mark-action
                            aria-label={`Remove mark for ${finding.value}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              removeFinding(finding.id);
                            }}
                            className="absolute -right-2 -top-2 hidden h-4 w-4 items-center justify-center rounded-full bg-foreground text-background shadow group-hover:flex"
                          >
                            <X className="h-2.5 w-2.5" />
                          </button>
                        </div>
                      ));
                    })}

                  {/* Manually drawn boxes */}
                  {manualBoxes
                    .filter((b) => b.pageNumber === currentPage.pageNumber)
                    .map((box) => (
                      <div
                        key={box.id}
                        style={{
                          left: `${box.xPct * 100}%`,
                          top: `${box.yPct * 100}%`,
                          width: `${box.widthPct * 100}%`,
                          height: `${box.heightPct * 100}%`,
                          borderColor: previewSolid ? barColor : "#0f172a",
                          backgroundColor: previewSolid ? barColor : "rgba(15, 23, 42, 0.14)",
                        }}
                        className="group absolute rounded-[2px] border-[1.5px]"
                      >
                        <button data-cuelume-tap=""
                          type="button"
                          data-mark-action
                          aria-label="Remove manual redaction box"
                          onClick={(e) => {
                            e.stopPropagation();
                            setManualBoxes((prev) => prev.filter((item) => item.id !== box.id));
                          }}
                          className="absolute -right-2 -top-2 hidden h-4 w-4 items-center justify-center rounded-full bg-foreground text-background shadow group-hover:flex"
                        >
                          <X className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    ))}

                  {/* Draft drag box */}
                  {draftBox && (
                    <div
                      style={{
                        left: `${draftBox.xPct * 100}%`,
                        top: `${draftBox.yPct * 100}%`,
                        width: `${draftBox.widthPct * 100}%`,
                        height: `${draftBox.heightPct * 100}%`,
                      }}
                      className="pointer-events-none absolute border-2 border-dashed border-primary bg-primary/20"
                    />
                  )}

                  <span className="pointer-events-none absolute bottom-2 right-3 text-[11px] font-medium text-slate-400 tabular-nums">
                    {activePageIdx + 1} / {pages.length}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Right: Find & Redact Sidebar */}
          {sidebarOpen && (
            <aside className="space-y-4 rounded-2xl border border-border bg-card p-4 shadow-xs lg:col-span-5 xl:col-span-4">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                  <Search className="h-4 w-4 text-primary" aria-hidden="true" />
                  Find &amp; redact
                </h3>
                <button data-cuelume-tap=""
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  aria-label="Hide Find & redact panel"
                  className="rounded-lg p-1 text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Words or phrases — one per line */}
              <div className="space-y-1.5">
                <Label htmlFor="redact-phrases" className="text-xs text-muted-foreground">
                  Words or phrases — one per line
                </Label>
                <Textarea
                  id="redact-phrases"
                  rows={3}
                  value={phrasesInput}
                  onChange={(e) => setPhrasesInput(e.target.value)}
                  placeholder={"Jane Doe\nAccount 4471"}
                  className="text-sm"
                />
              </div>

              {/* Also find category chips */}
              <div className="space-y-2">
                <span className="block text-xs font-medium text-muted-foreground">Also find</span>
                <div className="flex flex-wrap gap-1.5">
                  {AUTO_DETECT_CATEGORIES.map((cat) => {
                    const active = enabledCategories.has(cat.id);
                    return (
                      <button data-cuelume-tap=""
                        key={cat.id}
                        type="button"
                        onClick={() => toggleCategory(cat.id)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                          active
                            ? "border-primary bg-primary text-primary-foreground shadow-xs"
                            : "border-border bg-background text-muted-foreground hover:bg-secondary/40 hover:text-foreground"
                        }`}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Text inside images (OCR) */}
              <div className="space-y-2">
                <span className="block text-xs font-medium text-muted-foreground">
                  Text inside images (OCR)
                </span>
                <div className="space-y-2 text-xs">
                  <label className="flex cursor-pointer items-start gap-2">
                    <input
                      type="radio"
                      name="redact-ocr-mode"
                      checked={ocrMode === "all"}
                      onChange={() => setOcrMode("all")}
                      className="mt-0.5"
                    />
                    <span>
                      <strong className="block font-medium text-foreground">
                        Read scans and images
                      </strong>
                      <span className="text-muted-foreground">
                        Finds text in photos, screenshots and scanned pages. Slower.
                      </span>
                    </span>
                  </label>

                  <label className="flex cursor-pointer items-start gap-2">
                    <input
                      type="radio"
                      name="redact-ocr-mode"
                      checked={ocrMode === "scanned-only"}
                      onChange={() => setOcrMode("scanned-only")}
                      className="mt-0.5"
                    />
                    <span>
                      <strong className="block font-medium text-foreground">
                        Scanned pages only
                      </strong>
                      <span className="text-muted-foreground">
                        OCR only pages with no text layer.
                      </span>
                    </span>
                  </label>

                  <label className="flex cursor-pointer items-start gap-2">
                    <input
                      type="radio"
                      name="redact-ocr-mode"
                      checked={ocrMode === "off"}
                      onChange={() => setOcrMode("off")}
                      className="mt-0.5"
                    />
                    <span>
                      <strong className="block font-medium text-foreground">
                        Text layer only (no OCR)
                      </strong>
                      <span className="text-muted-foreground">
                        Fastest. Skips embedded images.
                      </span>
                    </span>
                  </label>
                </div>
              </div>

              <Button
                type="button"
                className="w-full"
                disabled={scanStatus !== null}
                onClick={() =>
                  void runScan(file, parsedPhrases, enabledCategories, ocrMode)
                }
              >
                {scanStatus ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Search className="h-4 w-4" aria-hidden="true" />
                )}
                {scanStatus ?? "Find and mark"}
              </Button>

              {/* Match Summary */}
              {scanResult && (
                <p className="text-xs text-muted-foreground tabular-nums">
                  {totalMarkedCount} {totalMarkedCount === 1 ? "match" : "matches"} on{" "}
                  {matchedPagesSet.size} {matchedPagesSet.size === 1 ? "page" : "pages"} marked for
                  redaction
                  {scanResult.ocrPagesRead > 0
                    ? ` · ${scanResult.ocrPagesRead} ${scanResult.ocrPagesRead === 1 ? "page" : "pages"} read by OCR.`
                    : "."}
                </p>
              )}

              {/* Scrollable List of Matches */}
              {findings.length > 0 && (
                <ul className="max-h-64 space-y-1.5 overflow-y-auto pr-1 stagger-list">
                  {findings.map((item) => {
                    const meta = PII_CATEGORY_META[item.category];
                    return (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 py-2 text-xs"
                      >
                        <button data-cuelume-tap=""
                          type="button"
                          onClick={() => setActivePageIdx(item.pageNumber - 1)}
                          className="min-w-0 flex-1 text-left hover:text-primary"
                        >
                          <span className="block truncate font-mono font-medium text-foreground">
                            {item.value}
                          </span>
                          <span className="block text-[11px] text-muted-foreground">
                            p.{item.pageNumber} · {meta.label}
                            {item.source === "ocr" ? " (OCR)" : ""}
                          </span>
                        </button>
                        <button data-cuelume-tap=""
                          type="button"
                          aria-label={`Remove ${item.value}`}
                          onClick={() => removeFinding(item.id)}
                          className="shrink-0 rounded p-1 text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              {/* Output style options */}
              <div className="grid grid-cols-2 gap-3 border-t border-border pt-3">
                <div className="space-y-1">
                  <Label className="text-xs">Redaction colour</Label>
                  <div className="flex items-center gap-2 pt-1">
                    {BAR_COLORS.map((c) => (
                      <button data-cuelume-tap=""
                        key={c.hex}
                        type="button"
                        aria-label={c.label}
                        onClick={() => setBarColor(c.hex)}
                        className={`h-6 w-6 rounded-full border ${
                          barColor === c.hex ? "ring-2 ring-primary border-primary" : "border-border"
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="redact-dpi" className="text-xs">
                    Export quality
                  </Label>
                  <Select value={String(dpi)} onValueChange={(v) => setDpi(Number(v))}>
                    <SelectTrigger id="redact-dpi" className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="150">150 DPI</SelectItem>
                      <SelectItem value="200">200 DPI (sharp)</SelectItem>
                      <SelectItem value="300">300 DPI (print)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Everything runs in your browser. The first OCR search downloads the recognition
                model once (about 11 MB); your PDF is never uploaded. OCR can misread blurry or
                stylised text — check each page before applying.
              </p>
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
