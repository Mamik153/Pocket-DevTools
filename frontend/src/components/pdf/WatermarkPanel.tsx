import { SearchSelect } from "@/components/ui/search-select";
import { ChoiceCards } from "@/components/ui/choice-cards";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Expand,
  Loader2,
  MoveRight,
  Stamp,
  X,
} from "lucide-react";
import { FileDropzone, type AcceptedFile } from "@/components/common/FileDropzone";
import { PanelToolbar } from "@/components/common/PanelToolbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  downloadBytes,
  formatBytes,
  inspectPdf,
  parsePageRange,
  renderPdfPagesWithMetrics,
  watermarkPdf,
  type PreviewPage,
  type WatermarkFontFamily,
  type WatermarkPattern,
} from "@/lib/pdf";

const PRESET_COLORS = [
  { label: "Slate", hex: "#475569" },
  { label: "Red", hex: "#dc2626" },
  { label: "Blue", hex: "#2563eb" },
  { label: "Emerald", hex: "#059669" },
  { label: "Amber", hex: "#d97706" },
  { label: "Black", hex: "#0f172a" },
];

const PATTERNS: Array<{ id: WatermarkPattern; label: string }> = [
  { id: "center", label: "Single Center" },
  { id: "tiled", label: "Tiled Grid" },
  { id: "top-left", label: "Top Left" },
  { id: "top-right", label: "Top Right" },
  { id: "bottom-left", label: "Bottom Left" },
  { id: "bottom-right", label: "Bottom Right" },
];

export function WatermarkPanel({ onActiveChange }: { onActiveChange?: (active: boolean) => void } = {}) {
  const [file, setFile] = useState<AcceptedFile | null>(null);
  useEffect(() => {
    onActiveChange?.(file !== null);
  }, [file, onActiveChange]);
  const [pages, setPages] = useState<PreviewPage[]>([]);
  const [previewIdx, setPreviewIdx] = useState(0);
  const [text, setText] = useState("CONFIDENTIAL");
  const [pattern, setPattern] = useState<WatermarkPattern>("center");
  const [colorHex, setColorHex] = useState("#dc2626");
  const [fontSize, setFontSize] = useState(48);
  const [opacity, setOpacity] = useState(0.28);
  const [rotationDeg, setRotationDeg] = useState(-35);
  const [fontFamily, setFontFamily] = useState<WatermarkFontFamily>("sans");
  const [bold, setBold] = useState(true);
  const [tileSpacing, setTileSpacing] = useState(1);
  const [allPages, setAllPages] = useState(true);
  const [pageRangeText, setPageRangeText] = useState("");
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutsideRef = useRef(false);
  const previewTitleId = useId();
  const requestIdRef = useRef(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (previewOpen && !dialog.open) dialog.showModal();
    else if (!previewOpen && dialog.open) dialog.close();
  }, [previewOpen]);

  useEffect(() => () => pages.forEach((p) => URL.revokeObjectURL(p.url)), [pages]);

  const onAccept = useCallback(async ([accepted]: AcceptedFile[]) => {
    const requestId = ++requestIdRef.current;
    setFile(accepted);
    setPages([]);
    setPreviewIdx(0);
    setFailure(null);
    setLoading(true);

    try {
      const info = await inspectPdf(accepted.bytes);
      if (requestId !== requestIdRef.current) return;
      if (info.isEncrypted) {
        setFailure("This PDF is locked. Unlock it in the Unlock tool first.");
        return;
      }
      const rendered = await renderPdfPagesWithMetrics(accepted.bytes, { dpi: 110 });
      if (requestId !== requestIdRef.current) {
        rendered.forEach((p) => URL.revokeObjectURL(p.url));
        return;
      }
      setPages(rendered);
    } catch {
      if (requestId !== requestIdRef.current) return;
      setFailure("Could not open this PDF. It may be corrupt.");
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, []);

  const currentPage = pages[previewIdx];
  const selectedPageNumbers = useMemo(() => {
    if (allPages || pages.length === 0) return undefined;
    return parsePageRange(pageRangeText, pages.length);
  }, [allPages, pageRangeText, pages.length]);

  const currentPageHasWatermark = useMemo(() => {
    if (!currentPage) return false;
    if (!selectedPageNumbers) return true;
    return selectedPageNumbers.includes(currentPage.pageNumber);
  }, [currentPage, selectedPageNumbers]);

  const cssFontFamily =
    fontFamily === "serif"
      ? 'Georgia, "Times New Roman", serif'
      : fontFamily === "mono"
        ? '"JetBrains Mono", monospace'
        : 'system-ui, -apple-system, "Segoe UI", sans-serif';

  const onExport = async () => {
    if (!file || !text.trim()) return;
    setExporting(true);
    setFailure(null);
    try {
      const targetNumbers =
        !allPages && pages.length > 0 ? parsePageRange(pageRangeText, pages.length) : undefined;
      if (targetNumbers && targetNumbers.length === 0) {
        setFailure("Page range matched no pages in this PDF.");
        setExporting(false);
        return;
      }
      const out = await watermarkPdf(file.bytes, {
        text,
        pattern,
        colorHex,
        fontSize,
        opacity,
        rotationDeg,
        fontFamily,
        bold,
        tileSpacing,
        pageNumbers: targetNumbers,
      });
      downloadBytes(out, `watermarked-${file.name}`);
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "Failed to apply watermark.");
    } finally {
      setExporting(false);
    }
  };

  const renderWatermarkOverlay = (page: PreviewPage) =>
    currentPageHasWatermark && text.trim() ? (
      <svg
        viewBox={`0 0 ${page.pdfWidth} ${page.pdfHeight}`}
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        {pattern === "center" && (
          <text
            x={page.pdfWidth / 2}
            y={page.pdfHeight / 2}
            fill={colorHex}
            fillOpacity={opacity}
            fontSize={fontSize}
            fontFamily={cssFontFamily}
            fontWeight={bold ? 700 : 400}
            textAnchor="middle"
            dominantBaseline="central"
            transform={`rotate(${-rotationDeg} ${page.pdfWidth / 2} ${page.pdfHeight / 2})`}
          >
            {text}
          </text>
        )}

        {pattern === "tiled" &&
          (() => {
            const approxW = text.length * fontSize * 0.58;
            const stepX = Math.max(approxW + 60, 140) * tileSpacing;
            const stepY = Math.max(fontSize + 90, 120) * tileSpacing;
            const diag = Math.hypot(page.pdfWidth, page.pdfHeight);
            const nodes: React.JSX.Element[] = [];
            const rad = (rotationDeg * Math.PI) / 180;
            let key = 0;
            for (let row = -diag; row <= diag; row += stepY) {
              const offset = Math.round(row / stepY) % 2 === 0 ? 0 : stepX * 0.5;
              for (let col = -diag; col <= diag; col += stepX) {
                const rx = col + offset;
                const ry = row;
                const cx =
                  page.pdfWidth / 2 +
                  rx * Math.cos(rad * 0.25) -
                  ry * Math.sin(rad * 0.25);
                const cy =
                  page.pdfHeight / 2 -
                  (rx * Math.sin(rad * 0.25) + ry * Math.cos(rad * 0.25));
                if (
                  cx > -approxW &&
                  cx < page.pdfWidth + approxW &&
                  cy > -fontSize &&
                  cy < page.pdfHeight + fontSize
                ) {
                  nodes.push(
                    <text
                      key={key++}
                      x={cx}
                      y={cy}
                      fill={colorHex}
                      fillOpacity={opacity}
                      fontSize={fontSize}
                      fontFamily={cssFontFamily}
                      fontWeight={bold ? 700 : 400}
                      textAnchor="middle"
                      dominantBaseline="central"
                      transform={`rotate(${-rotationDeg} ${cx} ${cy})`}
                    >
                      {text}
                    </text>,
                  );
                }
              }
            }
            return nodes;
          })()}

        {pattern !== "center" &&
          pattern !== "tiled" &&
          (() => {
            const margin = 36;
            const approxW = text.length * fontSize * 0.55;
            const cx = pattern.endsWith("left")
              ? margin + approxW / 2
              : page.pdfWidth - margin - approxW / 2;
            const cy = pattern.startsWith("top")
              ? margin + fontSize / 2
              : page.pdfHeight - margin - fontSize / 2;
            return (
              <text
                x={cx}
                y={cy}
                fill={colorHex}
                fillOpacity={opacity}
                fontSize={fontSize}
                fontFamily={cssFontFamily}
                fontWeight={bold ? 700 : 400}
                textAnchor="middle"
                dominantBaseline="central"
                transform={`rotate(${-rotationDeg} ${cx} ${cy})`}
              >
                {text}
              </text>
            );
          })()}
      </svg>
    ) : null;

  const isOutsideDialog = (event: React.PointerEvent<HTMLDialogElement>, dialog: HTMLDialogElement) => {
    const rect = dialog.getBoundingClientRect();
    return (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    );
  };

  if (!file) {
    return (
      <div className="space-y-4">
        <FileDropzone label="Drop a PDF here, or click to choose" onAccept={(files) => void onAccept(files)} />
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
      <PanelToolbar
        summary={
          <div className="min-w-0 text-sm">
            <span className="break-words font-medium">{file.name}</span>{" "}
            <span className="text-xs text-muted-foreground tabular-nums">
              · {formatBytes(file.size)}
              {pages.length > 0 ? ` · ${pages.length} page${pages.length === 1 ? "" : "s"}` : ""}
            </span>
          </div>
        }
        secondaryActions={
          <>
            <FileDropzone compact label="Change PDF" onAccept={(files) => void onAccept(files)} />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="sm:border-transparent sm:bg-transparent sm:shadow-none sm:hover:bg-secondary/50"
              onClick={() => {
                requestIdRef.current += 1;
                setFile(null);
                setPages([]);
                setPreviewIdx(0);
                setPreviewOpen(false);
                setFailure(null);
              }}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </Button>
          </>
        }
        primaryAction={
          pages.length > 0 ? (
            <Button
              size="sm"
              className="h-10 sm:h-9"
              onClick={() => void onExport()}
              disabled={!text.trim() || exporting}
            >
              {exporting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Stamp className="h-4 w-4" aria-hidden="true" />
              )}
              {exporting ? "Applying…" : "Download PDF"}
            </Button>
          ) : undefined
        }
      />

      {loading && (
        <div
          role="status"
          aria-busy="true"
          aria-label="Rendering preview"
          className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start"
        >
          <span className="sr-only">Rendering preview</span>
          <Skeleton className="h-[420px] w-full rounded-2xl lg:col-span-7" />
          <div className="space-y-3 rounded-2xl border border-border bg-card p-4 lg:col-span-5">
            <Skeleton className="h-5 w-32 rounded-lg" />
            <Skeleton className="h-10 w-full rounded-xl" />
            <Skeleton className="h-10 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
        </div>
      )}

      {failure && (
        <p role="alert" className="text-sm text-destructive">
          {failure}
        </p>
      )}

      {pages.length > 0 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* Left: Live Page Preview */}
          <div className="min-w-0 space-y-3 lg:col-span-7">
            <div className="flex items-center justify-between rounded-xl border border-border bg-card px-3 py-2 text-sm">
              <span className="text-xs text-muted-foreground">Preview</span>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={previewIdx === 0}
                  onClick={() => setPreviewIdx((i) => Math.max(0, i - 1))}
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="px-2 text-xs text-muted-foreground tabular-nums">
                  Page {previewIdx + 1} / {pages.length}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={previewIdx >= pages.length - 1}
                  onClick={() => setPreviewIdx((i) => Math.min(pages.length - 1, i + 1))}
                  aria-label="Next page"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {currentPage && (
              <button
                type="button"
                aria-label={`Open full preview of Page ${currentPage.pageNumber}`}
                onClick={() => setPreviewOpen(true)}
                className="group relative mx-auto block w-full overflow-hidden rounded-xl border border-border bg-white shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <img
                  src={currentPage.url}
                  alt={`Page ${currentPage.pageNumber} preview`}
                  className="block w-full h-auto select-none"
                />
                {renderWatermarkOverlay(currentPage)}
                <span className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1 rounded-md border border-border bg-card/90 px-2.5 py-1 text-xs font-medium text-foreground shadow-sm backdrop-blur sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100">
                  <Expand className="h-3.5 w-3.5" aria-hidden="true" />
                  Preview
                </span>
              </button>
            )}
          </div>

          {/* Right: Watermark Controls */}
          <div className="min-w-0 space-y-4 rounded-xl border border-border bg-card p-4 lg:col-span-5">
            <div className="space-y-1.5">
              <Label htmlFor="wm-text">Watermark text</Label>
              <Input
                id="wm-text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="e.g. CONFIDENTIAL"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Pattern</Label>
              <div className="grid grid-cols-2 gap-1.5">
                {PATTERNS.map((item) => (
                  <button data-cuelume-tap=""
                    key={item.id}
                    type="button"
                    onClick={() => setPattern(item.id)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      pattern === item.id
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background hover:bg-secondary/50"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wm-color">Colour</Label>
              <div className="flex flex-wrap items-center gap-2">
                <SearchSelect
                  label="Watermark color"
                  value={colorHex.toLowerCase()}
                  placeholder="Custom color"
                  options={PRESET_COLORS.map(({ hex, label }) => ({ id: hex, label, color: hex }))}
                  onChange={setColorHex}
                />
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2 py-1 text-xs cursor-pointer">
                  <input
                    id="wm-color"
                    type="color"
                    value={colorHex}
                    onChange={(e) => setColorHex(e.target.value)}
                    className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0"
                  />
                  <span>Custom</span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="wm-font">Font</Label>
                <Select value={fontFamily} onValueChange={(v) => setFontFamily(v as WatermarkFontFamily)}>
                  <SelectTrigger id="wm-font">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sans">Sans (Helvetica)</SelectItem>
                    <SelectItem value="serif">Serif (Times)</SelectItem>
                    <SelectItem value="mono">Mono (Courier)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-end pb-1.5">
                <div className="flex items-center gap-2">
                  <Switch id="wm-bold" checked={bold} onCheckedChange={setBold} />
                  <Label htmlFor="wm-bold" className="cursor-pointer">Bold</Label>
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="wm-size">
                Size <span className="tabular-nums text-muted-foreground">{fontSize}pt</span>
              </Label>
              <input
                id="wm-size"
                type="range"
                min={12}
                max={120}
                step={2}
                value={fontSize}
                onChange={(e) => setFontSize(Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="wm-opacity">
                Opacity <span className="tabular-nums text-muted-foreground">{Math.round(opacity * 100)}%</span>
              </Label>
              <input
                id="wm-opacity"
                type="range"
                min={0.05}
                max={1}
                step={0.05}
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <Label htmlFor="wm-rotation">
                  Angle <span className="tabular-nums text-muted-foreground">{rotationDeg}°</span>
                </Label>
              </div>
              <ChoiceCards
                label="Angle presets"
                choices={[-45, 0, 45].map((angle) => ({
                  id: angle,
                  title: `${angle}°`,
                  description: angle === 0 ? "Horizontal text" : angle < 0 ? "Slopes down" : "Slopes up",
                  icon: <MoveRight size={20} style={{ transform: `rotate(${-angle}deg)` }} />,
                  selected: rotationDeg === angle,
                  onSelect: () => setRotationDeg(angle),
                }))}
              />
              <input
                id="wm-rotation"
                type="range"
                min={-90}
                max={90}
                step={5}
                value={rotationDeg}
                onChange={(e) => setRotationDeg(Number(e.target.value))}
                className="w-full"
              />
            </div>

            {pattern === "tiled" && (
              <div className="space-y-1">
                <Label htmlFor="wm-spacing">
                  Tile spacing <span className="tabular-nums text-muted-foreground">{tileSpacing.toFixed(1)}×</span>
                </Label>
                <input
                  id="wm-spacing"
                  type="range"
                  min={0.6}
                  max={2}
                  step={0.1}
                  value={tileSpacing}
                  onChange={(e) => setTileSpacing(Number(e.target.value))}
                  className="w-full"
                />
              </div>
            )}

            <div className="space-y-2 border-t border-border pt-3">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="wm-all-pages" className="cursor-pointer">Apply to all pages</Label>
                <Switch id="wm-all-pages" checked={allPages} onCheckedChange={setAllPages} />
              </div>
              {!allPages && (
                <Input
                  value={pageRangeText}
                  onChange={(e) => setPageRangeText(e.target.value)}
                  placeholder={`e.g. 1-${Math.min(2, pages.length)}, ${pages.length}`}
                  aria-label="Page range"
                />
              )}
            </div>

            <Button
              className="w-full"
              onClick={() => void onExport()}
              disabled={!text.trim() || exporting}
            >
              {exporting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Stamp className="h-4 w-4" aria-hidden="true" />
              )}
              {exporting ? "Applying watermark…" : "Download watermarked PDF"}
              {!exporting && <Download className="h-4 w-4" aria-hidden="true" />}
            </Button>
          </div>
        </div>
      )}

      <dialog
        ref={dialogRef}
        {...({ closedby: "any" } as Record<string, string>)}
        aria-labelledby={previewTitleId}
        onClose={() => setPreviewOpen(false)}
        onPointerDown={(event) => {
          if ("closedBy" in HTMLDialogElement.prototype) return;
          pressedOutsideRef.current = isOutsideDialog(event, event.currentTarget);
        }}
        onPointerUp={(event) => {
          if ("closedBy" in HTMLDialogElement.prototype) return;
          if (pressedOutsideRef.current && isOutsideDialog(event, event.currentTarget)) {
            event.currentTarget.close();
          }
          pressedOutsideRef.current = false;
        }}
        className="image-preview-dialog m-auto w-[min(94vw,58rem)] max-h-[90dvh] overflow-hidden rounded-2xl border border-border bg-card p-0 text-card-foreground shadow-2xl"
      >
        {currentPage && (
          <div className="flex max-h-[90dvh] flex-col">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
              <div className="min-w-0 flex-1">
                <h2 id={previewTitleId} className="truncate text-sm font-semibold sm:text-base">
                  {file.name} — Page {currentPage.pageNumber} of {pages.length}
                </h2>
                <p className="truncate text-xs text-muted-foreground">
                  {currentPageHasWatermark && text.trim()
                    ? `Live "${text.trim()}" watermark preview`
                    : "No watermark on this page range"}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Button
                  size="sm"
                  onClick={() => void onExport()}
                  disabled={!text.trim() || exporting}
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Download PDF</span>
                  <span className="sm:hidden">Save</span>
                </Button>
                <button
                  type="button"
                  autoFocus
                  onClick={() => dialogRef.current?.close()}
                  aria-label="Close watermark preview"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="relative flex min-h-0 flex-1 overflow-hidden bg-secondary/30">
              {previewIdx > 0 && (
                <button
                  type="button"
                  onClick={() => setPreviewIdx((i) => Math.max(0, i - 1))}
                  aria-label="Previous page"
                  className="absolute left-2.5 sm:left-3 top-1/2 z-10 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card/90 text-foreground shadow-md backdrop-blur-sm transition-transform hover:scale-105"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
              )}

              <div className="flex min-h-[220px] w-full flex-1 items-center justify-center overflow-auto p-4 sm:p-6">
                <div className="relative max-h-[65dvh] overflow-hidden rounded-lg border border-border bg-white shadow-sm">
                  <img
                    src={currentPage.url}
                    alt={`Page ${currentPage.pageNumber} preview`}
                    className="block max-h-[65dvh] w-auto max-w-full object-contain select-none"
                  />
                  {renderWatermarkOverlay(currentPage)}
                </div>
              </div>

              {previewIdx < pages.length - 1 && (
                <button
                  type="button"
                  onClick={() => setPreviewIdx((i) => Math.min(pages.length - 1, i + 1))}
                  aria-label="Next page"
                  className="absolute right-2.5 sm:right-3 top-1/2 z-10 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card/90 text-foreground shadow-md backdrop-blur-sm transition-transform hover:scale-105"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
