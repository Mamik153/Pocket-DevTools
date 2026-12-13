import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { play } from "cuelume";
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Download,
  Expand,
  FileText,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { FileDropzone, type AcceptedFile } from "@/components/common/FileDropzone";
import { ImagePreviewDialog, type PreviewableImage } from "@/components/image/ImagePreviewDialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { isMobileViewport, MobileFullScreenDrawer } from "@/components/ui/mobile-drawer";
import { ToolIcon } from "@/components/home/ToolIcon";
import { MobileOptionList, type MobileOptionItem } from "@/components/ui/mobile-option-list";
import { Textarea } from "@/components/ui/textarea";
import {
  DEFAULT_HANDWRITING_OPTIONS,
  ensureHandwritingFontsLoaded,
  exportHandwrittenPagesToPdf,
  extractPdfLayoutForHandwriting,
  HANDWRITING_STYLES,
  INK_COLORS,
  PAGE_DIMENSIONS_PT,
  registerCustomHandwritingFont,
  renderPdfLayoutToHandwritingPages,
  renderTextToHandwritingPages,
  type ExtractedPdfDocument,
  type HandwritingOptions,
  type HandwritingStyleId,
  type HandwrittenPageImage,
  type InkColorId,
  type PageSizeId,
  type PaperStyleId,
  type PdfHandwritingLayout,
  type PenThickness,
} from "@/lib/handwriting";
import { loadSourcePagesFromFiles, recognizeHandwritingPages } from "@/lib/handwritingOcr";
import {
  downloadBytes,
  formatBytes,
  inspectPdf,
  isPdfBytes,
  renderPdfPagesWithMetrics,
  type PreviewPage,
} from "@/lib/pdf";

type InputMode = "pdf" | "text";
type PdfPreviewMode = "handwritten" | "original";

const PAPERS: Array<{ id: PaperStyleId; label: string }> = [
  { id: "ruled", label: "Ruled" },
  { id: "legal", label: "Legal" },
  { id: "grid", label: "Grid" },
  { id: "plain", label: "Plain" },
];

const PENS: Array<{ id: PenThickness; label: string }> = [
  { id: "fine", label: "Fine" },
  { id: "medium", label: "Medium" },
  { id: "bold", label: "Bold" },
];

const PAGE_SIZES: Array<{ id: PageSizeId; label: string }> = [
  { id: "a4", label: "A4" },
  { id: "letter", label: "Letter" },
  { id: "legal", label: "Legal" },
];

const MOBILE_HANDWRITING_OPTIONS: MobileOptionItem<InputMode>[] = [
  {
    id: "text",
    title: "Type or paste",
    description: "Enter notes, essays, or maths formulas and preview handwritten pages",
    badge: "Instant",
    icon: "type-text",
  },
  {
    id: "pdf",
    title: "PDF file",
    description: "Upload a typed PDF or scanned notes and convert pages to handwriting",
    badge: "PDF / OCR",
    icon: "pdf-file",
  },
];

export function TextToHandwritingTool({
  onActiveChange,
}: { onActiveChange?: (active: boolean) => void } = {}) {
  const [inputMode, setInputMode] = useState<InputMode>("text");
  const [mobileOpenMode, setMobileOpenMode] = useState<InputMode | null>(null);
  const [text, setText] = useState("");
  const [options, setOptions] = useState<HandwritingOptions>(DEFAULT_HANDWRITING_OPTIONS);
  const [moreOpen, setMoreOpen] = useState(true);
  const [showCustomFontPanel, setShowCustomFontPanel] = useState(false);
  const [customFontLabel, setCustomFontLabel] = useState<string | null>(null);
  const [showTip, setShowTip] = useState(false);

  // PDF mode state
  const [pdfFile, setPdfFile] = useState<AcceptedFile | null>(null);
  const [extractedPdf, setExtractedPdf] = useState<ExtractedPdfDocument | null>(null);
  const [originalPages, setOriginalPages] = useState<PreviewPage[]>([]);
  const [pdfLayout, setPdfLayout] = useState<PdfHandwritingLayout>("same-as-pdf");
  const [pdfPreviewMode, setPdfPreviewMode] = useState<PdfPreviewMode>("handwritten");
  const [ocrStatus, setOcrStatus] = useState<string | null>(null);

  // Rendered output pages
  const [handwrittenPages, setHandwrittenPages] = useState<HandwrittenPageImage[]>([]);
  const [rendering, setRendering] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [previewPageNumber, setPreviewPageNumber] = useState<number | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const renderSeqRef = useRef(0);
  const pdfSeqRef = useRef(0);

  useEffect(() => {
    void ensureHandwritingFontsLoaded();
  }, []);

  useEffect(
    () => () => handwrittenPages.forEach((p) => URL.revokeObjectURL(p.url)),
    [handwrittenPages],
  );
  useEffect(
    () => () => originalPages.forEach((p) => URL.revokeObjectURL(p.url)),
    [originalPages],
  );

  const handlePdfAccepted = useCallback(async (accepted: AcceptedFile) => {
    const seq = ++pdfSeqRef.current;
    setFailure(null);
    setOcrStatus(null);
    setPdfFile(accepted);
    setExtractedPdf(null);
    setOriginalPages([]);
    setPdfPreviewMode("handwritten");
    setOptions((prev) => ({ ...prev, ink: "as-printed" }));
    setRendering(true);

    try {
      const info = await inspectPdf(accepted.bytes);
      if (seq !== pdfSeqRef.current) return;
      if (info.isEncrypted) {
        setFailure("This PDF is locked. Unlock it in the Unlock tool first.");
        setRendering(false);
        return;
      }

      const [layoutDoc, originals] = await Promise.all([
        extractPdfLayoutForHandwriting(accepted.bytes),
        renderPdfPagesWithMetrics(accepted.bytes, { dpi: 120 }),
      ]);
      if (seq !== pdfSeqRef.current) {
        originals.forEach((p) => URL.revokeObjectURL(p.url));
        return;
      }
      setOriginalPages(originals);

      // If it's a scanned PDF with no embedded text layer, run browser OCR automatically.
      if (layoutDoc.characterCount === 0 && layoutDoc.pageCount > 0) {
        setOcrStatus("Scanned PDF detected — reading text in your browser…");
        const scanPages = await loadSourcePagesFromFiles([
          { name: accepted.name, bytes: accepted.bytes, isPdf: true },
        ]);
        try {
          const ocrResults = await recognizeHandwritingPages(scanPages, (update) => {
            if (seq !== pdfSeqRef.current) return;
            setOcrStatus(
              `Reading page ${update.pageNumber} of ${update.totalPages} (${Math.round(update.progress * 100)}%)…`,
            );
          });
          if (seq !== pdfSeqRef.current) return;
          const combinedText = ocrResults.map((r) => r.text).filter(Boolean).join("\n\n");
          const synthesized: ExtractedPdfDocument = {
            ...layoutDoc,
            fullText: combinedText,
            characterCount: combinedText.replace(/\s+/g, "").length,
          };
          setExtractedPdf(synthesized);
          setPdfLayout("notebook");
          setOptions((prev) => ({
            ...prev,
            ink: prev.ink === "as-printed" ? "blue" : prev.ink,
          }));
        } finally {
          scanPages.forEach((p) => URL.revokeObjectURL(p.url));
          if (seq === pdfSeqRef.current) setOcrStatus(null);
        }
      } else {
        setExtractedPdf(layoutDoc);
      }
    } catch {
      if (seq !== pdfSeqRef.current) return;
      setFailure("Could not read this PDF. It may be corrupt.");
    } finally {
      if (seq === pdfSeqRef.current) setRendering(false);
    }
  }, []);

  // Support Cmd/Ctrl+V pasting a PDF file directly when on the PDF tab.
  useEffect(() => {
    if (inputMode !== "pdf") return;
    const onPaste = async (event: ClipboardEvent) => {
      const files = Array.from(event.clipboardData?.files ?? []);
      const candidate = files.find(
        (f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf"),
      );
      if (!candidate) return;
      const bytes = new Uint8Array(await candidate.arrayBuffer());
      if (!isPdfBytes(bytes)) {
        setFailure(`${candidate.name} is not a valid PDF.`);
        return;
      }
      void handlePdfAccepted({
        id: crypto.randomUUID(),
        name: candidate.name || "pasted.pdf",
        size: candidate.size,
        bytes,
      });
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [inputMode, handlePdfAccepted]);

  // Re-render live preview pages whenever text, extracted PDF, or style options change.
  const hasActiveText = inputMode === "text" && text.trim().length > 0;
  const hasActivePdf = inputMode === "pdf" && extractedPdf !== null;

  useEffect(() => {
    if (!hasActiveText && !hasActivePdf) {
      setHandwrittenPages([]);
      return;
    }

    const seq = ++renderSeqRef.current;
    const timer = window.setTimeout(async () => {
      setRendering(true);
      try {
        const pages =
          inputMode === "text"
            ? await renderTextToHandwritingPages(text, options, 1.5)
            : await renderPdfLayoutToHandwritingPages(
                extractedPdf!,
                pdfLayout,
                options,
                1.5,
              );

        if (seq !== renderSeqRef.current) {
          pages.forEach((p) => URL.revokeObjectURL(p.url));
          return;
        }
        setHandwrittenPages(pages);
      } catch {
        if (seq === renderSeqRef.current) {
          setFailure("Could not render handwritten preview.");
        }
      } finally {
        if (seq === renderSeqRef.current) setRendering(false);
      }
    }, 180);

    return () => {
      window.clearTimeout(timer);
      renderSeqRef.current += 1;
    };
  }, [hasActiveText, hasActivePdf, inputMode, text, extractedPdf, pdfLayout, options]);

  const onUploadCustomFont = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0];
    event.target.value = "";
    if (!chosen) return;
    try {
      const bytes = new Uint8Array(await chosen.arrayBuffer());
      const familyName = await registerCustomHandwritingFont(bytes);
      setCustomFontLabel(chosen.name);
      setOptions((prev) => ({
        ...prev,
        style: "custom",
        customFontFamily: familyName,
      }));
      setShowCustomFontPanel(false);
      setFailure(null);
    } catch {
      setFailure("Could not load that font file. Use a valid .ttf, .otf, or .woff2 font.");
    }
  };

  const onDownloadPdf = async () => {
    if (!hasActiveText && !hasActivePdf) return;
    setExporting(true);
    setFailure(null);
    try {
      // Export at crisp 2.2x print resolution.
      const hiResPages =
        inputMode === "text"
          ? await renderTextToHandwritingPages(text, options, 2.2)
          : await renderPdfLayoutToHandwritingPages(extractedPdf!, pdfLayout, options, 2.2);
      try {
        const pdfBytes = await exportHandwrittenPagesToPdf(hiResPages);
        const filename =
          inputMode === "pdf" && pdfFile
            ? `handwritten-${pdfFile.name}`
            : "handwritten-notes.pdf";
        downloadBytes(pdfBytes, filename);
      } finally {
        hiResPages.forEach((p) => URL.revokeObjectURL(p.url));
      }
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "Failed to generate PDF.");
    } finally {
      setExporting(false);
    }
  };

  const showWorkspace = hasActiveText || (inputMode === "pdf" && pdfFile !== null);
  useEffect(() => {
    onActiveChange?.(showWorkspace);
  }, [showWorkspace, onActiveChange]);
  const showPaperSelector = inputMode === "text" || pdfLayout === "notebook";
  const showAsPrintedInk = inputMode === "pdf" && pdfLayout === "same-as-pdf";

  const previewItems = useMemo<PreviewableImage[]>(() => {
    if (pdfPreviewMode === "original" && inputMode === "pdf" && originalPages.length > 0) {
      return originalPages.map((page, idx) => ({
        id: String(page.pageNumber),
        name: `Page ${page.pageNumber}`,
        outputFilename: `${pdfFile?.name.replace(/\.pdf$/i, "") ?? "document"} — Page ${page.pageNumber}`,
        outputUrl: handwrittenPages[idx]?.url ?? page.url,
        originalUrl: handwrittenPages[idx] ? page.url : undefined,
        primaryLabel: "Handwritten",
        secondaryLabel: "Original",
        subtitle: `Page ${page.pageNumber} of ${originalPages.length}`,
        transparentStage: false,
      }));
    }
    return handwrittenPages.map((page, idx) => ({
      id: String(page.pageNumber),
      name: `Page ${page.pageNumber}`,
      outputFilename: `Handwritten — Page ${page.pageNumber}`,
      outputUrl: page.url,
      originalUrl: inputMode === "pdf" ? originalPages[idx]?.url : undefined,
      primaryLabel: "Handwritten",
      secondaryLabel: "Original",
      subtitle: `Page ${page.pageNumber} of ${handwrittenPages.length}`,
      transparentStage: false,
    }));
  }, [pdfPreviewMode, inputMode, originalPages, handwrittenPages, pdfFile]);

  const activePreviewIdx =
    previewPageNumber === null
      ? -1
      : previewItems.findIndex((item) => item.id === String(previewPageNumber));
  const activePreview = activePreviewIdx >= 0 ? previewItems[activePreviewIdx] : null;

  const selectInputMode = useCallback((nextMode: InputMode) => {
    setInputMode(nextMode);
    if (nextMode === "text") {
      setOptions((prev) =>
        prev.ink === "as-printed" ? { ...prev, ink: "blue" } : prev,
      );
    }
  }, []);

  const openMobileMode = useCallback(
    (nextMode: InputMode) => {
      selectInputMode(nextMode);
      setMobileOpenMode(nextMode);
    },
    [selectInputMode],
  );

  const closeMobileDrawer = useCallback(() => {
    setMobileOpenMode(null);
    play("navigate", { direction: "back", emphasis: "subtle" });
  }, []);

  const renderWorkspace = () => (
    <div
      className={
        showWorkspace ? "grid min-w-0 gap-6 lg:grid-cols-12 items-start" : "mx-auto max-w-2xl"
      }
    >
        {/* Left Column: Input + Live Page Previews */}
        <div className={showWorkspace ? "min-w-0 space-y-3 lg:col-span-7" : "min-w-0 space-y-3"}>
          {inputMode === "text" ? (
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={showWorkspace ? 4 : 7}
              placeholder="Type or paste your text here. Maths works too: ∫ x² dx = x³/3 + c"
              className={
                showWorkspace
                  ? "rounded-xl border-border bg-card p-3 text-sm"
                  : "min-h-44 rounded-2xl border-border bg-card p-4 text-sm sm:text-base shadow-xs"
              }
              aria-label="Text to convert to handwriting"
            />
          ) : !pdfFile ? (
            <FileDropzone
              label="Choose a PDF — Notes, assignments, even maths and scans. Drag & drop, or paste with ⌘V"
              onAccept={([accepted]) => void handlePdfAccepted(accepted)}
            />
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="truncate font-medium">{pdfFile.name}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {extractedPdf?.pageCount ?? 1} page
                    {(extractedPdf?.pageCount ?? 1) === 1 ? "" : "s"} ·{" "}
                    {formatBytes(pdfFile.size)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-lg border border-border bg-secondary/40 p-0.5 text-xs">
                  <button data-cuelume-tap=""
                    type="button"
                    onClick={() => setPdfPreviewMode("handwritten")}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                      pdfPreviewMode === "handwritten"
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Handwritten
                  </button>
                  <button data-cuelume-tap=""
                    type="button"
                    onClick={() => setPdfPreviewMode("original")}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                      pdfPreviewMode === "original"
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Original
                  </button>
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setPdfFile(null);
                    setExtractedPdf(null);
                    setHandwrittenPages([]);
                    setPreviewPageNumber(null);
                  }}
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear
                </Button>
              </div>
            </div>
          )}

          {showWorkspace && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <span className="tabular-nums">
                  {rendering ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      Rendering handwriting…
                    </span>
                  ) : pdfPreviewMode === "original" && inputMode === "pdf" ? (
                    `${originalPages.length} original page${originalPages.length === 1 ? "" : "s"} · Click page to inspect`
                  ) : (
                    `${handwrittenPages.length} page${handwrittenPages.length === 1 ? "" : "s"} · Click page to inspect`
                  )}
                </span>

                <div className="flex items-center gap-1.5">
                  <button data-cuelume-tap=""
                    type="button"
                    onClick={() => setZoomed((z) => !z)}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-secondary/60 hover:text-foreground"
                  >
                    {zoomed ? <ZoomOut className="h-3.5 w-3.5" /> : <ZoomIn className="h-3.5 w-3.5" />}
                    {zoomed ? "Fit width" : "Zoom"}
                  </button>
                  <Button
                    size="sm"
                    onClick={() => void onDownloadPdf()}
                    disabled={exporting || rendering || (!hasActiveText && !hasActivePdf)}
                  >
                    {exporting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    Download PDF
                  </Button>
                </div>
              </div>

              <div
                className={`space-y-4 overflow-auto rounded-xl border border-border/70 bg-secondary/20 p-3 ${
                  zoomed ? "max-h-[75vh]" : ""
                }`}
              >
                {pdfPreviewMode === "original" && inputMode === "pdf"
                  ? originalPages.map((page) => (
                      <button
                        key={page.pageNumber}
                        type="button"
                        aria-label={`Preview Original page ${page.pageNumber}`}
                        onClick={() => setPreviewPageNumber(page.pageNumber)}
                        className="group relative block w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <img
                          src={page.url}
                          alt={`Original page ${page.pageNumber}`}
                          className={`mx-auto rounded-lg border border-border bg-white shadow-sm ${
                            zoomed ? "w-[135%] max-w-none" : "w-full"
                          }`}
                        />
                        <span className="pointer-events-none absolute right-2 top-2 inline-flex items-center gap-1 rounded-md border border-border bg-card/90 px-2 py-0.5 text-[11px] font-medium text-foreground opacity-0 shadow-sm backdrop-blur transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                          <Expand className="h-3 w-3" aria-hidden="true" />
                          Preview
                        </span>
                      </button>
                    ))
                  : handwrittenPages.map((page) => (
                      <button
                        key={page.pageNumber}
                        type="button"
                        aria-label={`Preview Handwritten page ${page.pageNumber}`}
                        onClick={() => setPreviewPageNumber(page.pageNumber)}
                        className="group relative block w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <img
                          src={page.url}
                          alt={`Handwritten page ${page.pageNumber}`}
                          className={`mx-auto rounded-lg border border-border bg-white shadow-sm animate-pop-in ${
                            zoomed ? "w-[135%] max-w-none" : "w-full"
                          }`}
                        />
                        <span className="pointer-events-none absolute right-2 top-2 inline-flex items-center gap-1 rounded-md border border-border bg-card/90 px-2 py-0.5 text-[11px] font-medium text-foreground opacity-0 shadow-sm backdrop-blur transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                          <Expand className="h-3 w-3" aria-hidden="true" />
                          Preview
                        </span>
                      </button>
                    ))}
              </div>

              {inputMode === "pdf" && extractedPdf && (
                <p className="text-xs text-muted-foreground tabular-nums">
                  Read all {extractedPdf.characterCount.toLocaleString()} characters.
                </p>
              )}
            </>
          )}
        </div>

        {/* Right Column: Sticky Style, Ink, Paper/Layout, More Options, Download */}
        {showWorkspace && (
          <div className="space-y-4 rounded-xl border border-border bg-card p-4 lg:sticky lg:top-4 lg:col-span-5 lg:max-h-[calc(100vh-5rem)] lg:overflow-y-auto">
            {/* Handwriting Style Cards */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Handwriting
              </Label>
              <div className="grid grid-cols-2 gap-2">
                {HANDWRITING_STYLES.map((style) => {
                  const selected = options.style === style.id;
                  return (
                    <button data-cuelume-tap=""
                      key={style.id}
                      type="button"
                      onClick={() =>
                        setOptions((prev) => ({
                          ...prev,
                          style: style.id as HandwritingStyleId,
                        }))
                      }
                      className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                        selected
                          ? "border-primary bg-primary text-primary-foreground shadow-sm"
                          : "border-border bg-background hover:bg-secondary/40"
                      }`}
                    >
                      <span
                        className="block text-lg leading-tight"
                        style={{ fontFamily: `"${style.fontFamily}", cursive` }}
                      >
                        Handwriting
                      </span>
                      <span
                        className={`block text-[11px] ${
                          selected ? "text-primary-foreground/85" : "text-muted-foreground"
                        }`}
                      >
                        {style.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              <button data-cuelume-tap=""
                type="button"
                onClick={() => setShowCustomFontPanel((prev) => !prev)}
                className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs font-medium text-muted-foreground hover:bg-secondary/40 hover:text-foreground"
              >
                <span>
                  {customFontLabel
                    ? `Custom font: ${customFontLabel}`
                    : "Use my own handwriting"}
                </span>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              {showCustomFontPanel && (
                <div className="space-y-2 rounded-lg border border-border/80 bg-secondary/20 p-3 text-xs">
                  <p className="text-muted-foreground">
                    Upload a personal handwriting font (.ttf, .otf, or .woff2) — loaded strictly
                    in your browser.
                  </p>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 font-medium hover:bg-secondary/40">
                    <Upload className="h-3.5 w-3.5" />
                    Choose font file
                    <input
                      type="file"
                      accept=".ttf,.otf,.woff,.woff2"
                      className="sr-only"
                      onChange={(e) => void onUploadCustomFont(e)}
                    />
                  </label>
                </div>
              )}
            </div>

            {/* Ink Color */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Ink
              </Label>
              <div className="flex flex-wrap items-center gap-2.5">
                {showAsPrintedInk && (
                  <button data-cuelume-tap=""
                    type="button"
                    onClick={() => setOptions((prev) => ({ ...prev, ink: "as-printed" }))}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      options.ink === "as-printed"
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background hover:bg-secondary/40"
                    }`}
                  >
                    As printed
                  </button>
                )}
                {(Object.keys(INK_COLORS) as Array<Exclude<InkColorId, "as-printed">>).map(
                  (inkKey) => {
                    const entry = INK_COLORS[inkKey];
                    const selected = options.ink === inkKey;
                    return (
                      <button data-cuelume-tap=""
                        key={inkKey}
                        type="button"
                        aria-label={entry.label}
                        onClick={() => setOptions((prev) => ({ ...prev, ink: inkKey }))}
                        className={`h-7 w-7 rounded-full border-2 transition-transform ${
                          selected
                            ? "scale-110 border-foreground ring-2 ring-primary/40"
                            : "border-transparent hover:scale-105"
                        }`}
                        style={{ backgroundColor: entry.hex }}
                      />
                    );
                  },
                )}
              </div>
            </div>

            {/* Layout mode (PDF File only) */}
            {inputMode === "pdf" && (
              <div className="space-y-2">
                <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Layout
                </Label>
                <div className="grid grid-cols-2 rounded-xl border border-border bg-secondary/40 p-1">
                  <button data-cuelume-tap=""
                    type="button"
                    onClick={() => setPdfLayout("same-as-pdf")}
                    className={`rounded-lg py-1.5 text-xs font-medium transition-colors ${
                      pdfLayout === "same-as-pdf"
                        ? "bg-primary text-primary-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Same as PDF
                  </button>
                  <button data-cuelume-tap=""
                    type="button"
                    onClick={() => {
                      setPdfLayout("notebook");
                      if (options.ink === "as-printed") {
                        setOptions((prev) => ({ ...prev, ink: "blue" }));
                      }
                    }}
                    className={`rounded-lg py-1.5 text-xs font-medium transition-colors ${
                      pdfLayout === "notebook"
                        ? "bg-primary text-primary-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Notebook
                  </button>
                </div>
              </div>
            )}

            {/* Paper style */}
            {showPaperSelector && (
              <div className="space-y-2">
                <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Paper
                </Label>
                <div className="grid grid-cols-4 gap-1.5">
                  {PAPERS.map((paper) => (
                    <button data-cuelume-tap=""
                      key={paper.id}
                      type="button"
                      onClick={() => setOptions((prev) => ({ ...prev, paper: paper.id }))}
                      className={`rounded-lg border py-1.5 text-xs font-medium transition-colors ${
                        options.paper === paper.id
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background hover:bg-secondary/40"
                      }`}
                    >
                      {paper.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* More options accordion */}
            <div className="border-t border-border pt-3">
              <button data-cuelume-tap=""
                type="button"
                onClick={() => setMoreOpen((prev) => !prev)}
                className="flex w-full items-center justify-between text-xs font-semibold uppercase tracking-wide text-muted-foreground hover:text-foreground"
              >
                <span>More options</span>
                {moreOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>

              {moreOpen && (
                <div className="mt-3 space-y-3.5">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Pen</Label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {PENS.map((pen) => (
                        <button data-cuelume-tap=""
                          key={pen.id}
                          type="button"
                          onClick={() => setOptions((prev) => ({ ...prev, pen: pen.id }))}
                          className={`rounded-lg border py-1.5 text-xs font-medium transition-colors ${
                            options.pen === pen.id
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-background hover:bg-secondary/40"
                          }`}
                        >
                          {pen.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="hw-neatness" className="text-xs">
                      Neatness
                    </Label>
                    <input
                      id="hw-neatness"
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={options.neatness}
                      onChange={(e) =>
                        setOptions((prev) => ({ ...prev, neatness: Number(e.target.value) }))
                      }
                      className="w-full"
                    />
                    <div className="flex justify-between text-[11px] text-muted-foreground">
                      <span>Rushed</span>
                      <span>Careful</span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="hw-lean" className="text-xs">
                      Lean
                    </Label>
                    <input
                      id="hw-lean"
                      type="range"
                      min={-1}
                      max={1}
                      step={0.1}
                      value={options.lean}
                      onChange={(e) =>
                        setOptions((prev) => ({ ...prev, lean: Number(e.target.value) }))
                      }
                      className="w-full"
                    />
                    <div className="flex justify-between text-[11px] text-muted-foreground">
                      <span>Left</span>
                      <span>Right</span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="hw-size" className="text-xs">
                      Writing size
                    </Label>
                    <input
                      id="hw-size"
                      type="range"
                      min={0.7}
                      max={1.4}
                      step={0.05}
                      value={options.writingSize}
                      onChange={(e) =>
                        setOptions((prev) => ({ ...prev, writingSize: Number(e.target.value) }))
                      }
                      className="w-full"
                    />
                    <div className="flex justify-between text-[11px] text-muted-foreground">
                      <span>Small</span>
                      <span>Large</span>
                    </div>
                  </div>

                  {showPaperSelector && (
                    <div className="space-y-1.5">
                      <Label className="text-xs">Page size</Label>
                      <div className="grid grid-cols-3 gap-1.5">
                        {PAGE_SIZES.map((sz) => (
                          <button data-cuelume-tap=""
                            key={sz.id}
                            type="button"
                            onClick={() =>
                              setOptions((prev) => ({ ...prev, pageSize: sz.id }))
                            }
                            className={`rounded-lg border py-1.5 text-xs font-medium transition-colors ${
                              options.pageSize === sz.id
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border bg-background hover:bg-secondary/40"
                            }`}
                          >
                            {PAGE_DIMENSIONS_PT[sz.id].label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={() =>
                      setOptions((prev) => ({
                        ...prev,
                        variationSeed: prev.variationSeed + 1,
                      }))
                    }
                  >
                    <RefreshCw
                      className="h-3.5 w-3.5 transition-transform duration-300 motion-reduce:transition-none"
                      style={{ transform: `rotate(${(options.variationSeed - 1) * 180}deg)` }}
                      aria-hidden="true"
                    />
                    Vary the writing
                  </Button>
                </div>
              )}
            </div>

            <Button
              className="w-full"
              onClick={() => void onDownloadPdf()}
              disabled={exporting || rendering || (!hasActiveText && !hasActivePdf)}
            >
              {exporting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4" aria-hidden="true" />
              )}
              {exporting ? "Building PDF…" : "Download PDF"}
            </Button>
          </div>
        )}
      </div>
  );

  return (
    <div className="space-y-4">
      {/* Privacy banner + helper links hidden once actively editing/converting on desktop */}
      {!showWorkspace && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm">
            <p className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span>
                Everything runs in your browser. Your notes and PDFs are never uploaded.
              </span>
            </p>
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              {inputMode === "text" && (
                <button
                  data-cuelume-tap=""
                  type="button"
                  onClick={() => {
                    if (isMobileViewport()) {
                      openMobileMode("pdf");
                    } else {
                      selectInputMode("pdf");
                    }
                  }}
                  className="underline underline-offset-4 hover:text-primary"
                >
                  Have a PDF? Convert the whole PDF to handwriting
                </button>
              )}
              <button
                data-cuelume-tap=""
                type="button"
                onClick={() => setShowTip((prev) => !prev)}
                className="underline underline-offset-4 hover:text-primary"
              >
                How to make a handwritten assignment
              </button>
            </div>
          </div>

          {showTip && (
            <div className="rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-xs sm:text-sm text-foreground space-y-1">
              <p className="font-medium">Tips for realistic assignments & notes:</p>
              <p className="text-muted-foreground">
                1. Pick <strong>Ruled</strong> or <strong>Legal</strong> paper and set Ink to{" "}
                <strong>Blue</strong> or <strong>Black</strong>. 2. Lower <strong>Neatness</strong>{" "}
                slightly (65–80%) and click <strong>Vary the writing</strong> so repeated letters look
                naturally handwritten. 3. Maths symbols like <code>∫ x² dx = x³/3 + c</code> work out
                of the box!
              </p>
            </div>
          )}
        </>
      )}

      {/* Mobile: Options-first selection -> opens full-screen drawer */}
      <MobileOptionList
        heading="Choose Input Source"
        options={MOBILE_HANDWRITING_OPTIONS}
        onSelect={openMobileMode}
      />

      {/* Desktop: Two-Option Tab Switcher + Persistent Workspace */}
      <div className="hidden md:block space-y-4">
        <div className="mx-auto max-w-2xl">
          <div
            role="tablist"
            aria-label="Input source"
            className="grid grid-cols-2 rounded-2xl border border-border bg-card p-1 shadow-xs"
          >
            <button
              data-cuelume-tap=""
              type="button"
              role="tab"
              aria-selected={inputMode === "pdf"}
              onClick={() => selectInputMode("pdf")}
              className={`flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-all ${
                inputMode === "pdf"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <ToolIcon id="pdf-file" className="size-6" />
              PDF file
            </button>
            <button
              data-cuelume-tap=""
              type="button"
              role="tab"
              aria-selected={inputMode === "text"}
              onClick={() => selectInputMode("text")}
              className={`flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-all ${
                inputMode === "text"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <ToolIcon id="type-text" className="size-6" />
              Type or paste
            </button>
          </div>
        </div>

        {failure && (
          <p role="alert" className="text-sm text-destructive text-center">
            {failure}
          </p>
        )}

        {ocrStatus && (
          <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            {ocrStatus}
          </p>
        )}

        {/* Keep one persistent container + Textarea tree so typing the first character
            opens the preview without unmounting the Textarea or dropping focus. */}
        {renderWorkspace()}
      </div>

      {/* Mobile Full-Screen Converter Drawer */}
      <MobileFullScreenDrawer
        open={mobileOpenMode !== null}
        onClose={closeMobileDrawer}
        title={mobileOpenMode === "pdf" ? "PDF to Handwriting" : "Type or paste"}
        backLabel="Input Source"
        rightAction={
          showWorkspace ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => void onDownloadPdf()}
              disabled={exporting || rendering || (!hasActiveText && !hasActivePdf)}
              className="h-8 rounded-full px-3 text-xs"
            >
              {exporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              PDF
            </Button>
          ) : null
        }
      >
        {mobileOpenMode !== null ? (
          <div className="space-y-4">
            {failure && (
              <p role="alert" className="text-sm text-destructive text-center">
                {failure}
              </p>
            )}

            {ocrStatus && (
              <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                {ocrStatus}
              </p>
            )}

            {renderWorkspace()}
          </div>
        ) : null}
      </MobileFullScreenDrawer>

      <ImagePreviewDialog
        item={activePreview}
        hasPrev={activePreviewIdx > 0}
        hasNext={activePreviewIdx >= 0 && activePreviewIdx < previewItems.length - 1}
        onPrev={() =>
          activePreviewIdx > 0 && setPreviewPageNumber(Number(previewItems[activePreviewIdx - 1].id))
        }
        onNext={() =>
          activePreviewIdx < previewItems.length - 1 &&
          setPreviewPageNumber(Number(previewItems[activePreviewIdx + 1].id))
        }
        onClose={() => setPreviewPageNumber(null)}
        onDownload={() => void onDownloadPdf()}
        downloadLabel="Download PDF"
      />
    </div>
  );
}
