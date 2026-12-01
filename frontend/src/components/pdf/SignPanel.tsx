import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  PenLine,
  Plus,
  Trash2,
  Type,
  Undo2,
  X,
} from "lucide-react";
import { FileDropzone, type AcceptedFile } from "@/components/common/FileDropzone";
import { PanelToolbar } from "@/components/common/PanelToolbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ensureHandwritingFontsLoaded,
  HANDWRITING_STYLES,
} from "@/lib/handwriting";
import {
  downloadBytes,
  formatBytes,
  inspectPdf,
  renderPdfPagesWithMetrics,
  signPdf,
  type PreviewPage,
  type SignaturePlacement,
} from "@/lib/pdf";

type SignatureMode = "draw" | "type" | "photo";

interface PreparedSignature {
  id: string;
  label: string;
  pngBytes: Uint8Array;
  url: string;
  aspectRatio: number;
}

interface PlacedItem {
  id: string;
  signatureId: string;
  pageNumber: number;
  xPct: number;
  yPct: number;
  widthPct: number;
  heightPct: number;
  url: string;
  pngBytes: Uint8Array;
}

const INK_CHOICES = [
  { label: "Black", hex: "#0f172a" },
  { label: "Blue", hex: "#1e3a8a" },
  { label: "Red", hex: "#991b1b" },
];

/** Trim transparent margins around a canvas and return a tight PNG + aspect ratio. */
const exportTrimmedCanvasPng = async (
  canvas: HTMLCanvasElement,
): Promise<{ pngBytes: Uint8Array; aspectRatio: number } | null> => {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const { width, height } = canvas;
  const { data } = ctx.getImageData(0, 0, width, height);

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (alpha > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return null;

  const pad = 8;
  const sx = Math.max(0, minX - pad);
  const sy = Math.max(0, minY - pad);
  const sw = Math.min(width - sx, maxX - minX + 1 + pad * 2);
  const sh = Math.min(height - sy, maxY - minY + 1 + pad * 2);

  const trimmed = document.createElement("canvas");
  trimmed.width = sw;
  trimmed.height = sh;
  const tCtx = trimmed.getContext("2d");
  if (!tCtx) return null;
  tCtx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);

  const blob = await new Promise<Blob>((resolve, reject) => {
    trimmed.toBlob(
      (result) => (result ? resolve(result) : reject(new Error("Could not encode signature."))),
      "image/png",
    );
  });
  trimmed.width = 0;
  trimmed.height = 0;

  return {
    pngBytes: new Uint8Array(await blob.arrayBuffer()),
    aspectRatio: sw / sh,
  };
};

export function SignPanel({ onActiveChange }: { onActiveChange?: (active: boolean) => void } = {}) {
  const [file, setFile] = useState<AcceptedFile | null>(null);
  useEffect(() => {
    onActiveChange?.(file !== null);
  }, [file, onActiveChange]);
  const [pages, setPages] = useState<PreviewPage[]>([]);
  const [activePageIdx, setActivePageIdx] = useState(0);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  // Signature creator state
  const [sigMode, setSigMode] = useState<SignatureMode>("draw");
  const [inkColor, setInkColor] = useState("#0f172a");
  const [strokeWidth, setStrokeWidth] = useState(3);
  const drawCanvasRef = useRef<HTMLCanvasElement>(null);
  const strokeHistoryRef = useRef<ImageData[]>([]);
  const isDrawingRef = useRef(false);

  const [typedName, setTypedName] = useState("");
  const [typedFont, setTypedFont] = useState(HANDWRITING_STYLES[0].fontFamily);

  const [photoSource, setPhotoSource] = useState<ImageBitmap | null>(null);
  const [photoThreshold, setPhotoThreshold] = useState(195);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);

  const [signatures, setSignatures] = useState<PreparedSignature[]>([]);
  const [activeSigId, setActiveSigId] = useState<string | null>(null);
  const [placements, setPlacements] = useState<PlacedItem[]>([]);
  const [selectedPlacementId, setSelectedPlacementId] = useState<string | null>(null);

  const pageContainerRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<{
    id: string;
    kind: "move" | "resize";
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    void ensureHandwritingFontsLoaded();
  }, []);

  useEffect(() => () => pages.forEach((p) => URL.revokeObjectURL(p.url)), [pages]);
  useEffect(() => () => signatures.forEach((s) => URL.revokeObjectURL(s.url)), [signatures]);
  useEffect(
    () => () => {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    },
    [photoPreviewUrl],
  );
  useEffect(
    () => () => {
      photoSource?.close();
    },
    [photoSource],
  );

  const onAcceptPdf = useCallback(async ([accepted]: AcceptedFile[]) => {
    const requestId = ++requestIdRef.current;
    setFile(accepted);
    setPages([]);
    setActivePageIdx(0);
    setPlacements([]);
    setFailure(null);
    setLoading(true);

    try {
      const info = await inspectPdf(accepted.bytes);
      if (requestId !== requestIdRef.current) return;
      if (info.isEncrypted) {
        setFailure("This PDF is locked. Unlock it in the Unlock tool first.");
        return;
      }
      const rendered = await renderPdfPagesWithMetrics(accepted.bytes, { dpi: 130 });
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

  // Drawing pad handlers
  const beginDraw = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    strokeHistoryRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    if (strokeHistoryRef.current.length > 25) strokeHistoryRef.current.shift();

    canvas.setPointerCapture(event.pointerId);
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;

    ctx.strokeStyle = inkColor;
    ctx.lineWidth = strokeWidth * 1.4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
    isDrawingRef.current = true;
  };

  const moveDraw = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const endDraw = () => {
    isDrawingRef.current = false;
  };

  const undoDraw = () => {
    const canvas = drawCanvasRef.current;
    const prev = strokeHistoryRef.current.pop();
    if (!canvas || !prev) return;
    const ctx = canvas.getContext("2d");
    ctx?.putImageData(prev, 0, 0);
  };

  const clearDraw = () => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    strokeHistoryRef.current = [];
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  // Process uploaded signature photo with paper background removal
  const renderCleanedPhotoCanvas = useCallback(
    (bitmap: ImageBitmap, threshold: number): HTMLCanvasElement => {
      const maxW = 700;
      const scale = Math.min(1, maxW / Math.max(bitmap.width, bitmap.height));
      const w = Math.max(1, Math.round(bitmap.width * scale));
      const h = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return canvas;
      ctx.drawImage(bitmap, 0, 0, w, h);
      const imageData = ctx.getImageData(0, 0, w, h);
      const d = imageData.data;
      for (let i = 0; i < d.length; i += 4) {
        const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        if (lum >= threshold) {
          d[i + 3] = 0;
        } else {
          // Darken remaining ink strokes proportionally for crisp contrast.
          const factor = Math.max(0, lum / threshold);
          d[i] = Math.round(d[i] * factor);
          d[i + 1] = Math.round(d[i + 1] * factor);
          d[i + 2] = Math.round(d[i + 2] * factor);
          d[i + 3] = 255;
        }
      }
      ctx.putImageData(imageData, 0, 0);
      return canvas;
    },
    [],
  );

  useEffect(() => {
    if (!photoSource) return;
    const canvas = renderCleanedPhotoCanvas(photoSource, photoThreshold);
    let cancelled = false;
    canvas.toBlob((blob) => {
      canvas.width = 0;
      canvas.height = 0;
      if (!blob || cancelled) return;
      const url = URL.createObjectURL(blob);
      setPhotoPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
    }, "image/png");
    return () => {
      cancelled = true;
    };
  }, [photoSource, photoThreshold, renderCleanedPhotoCanvas]);

  const onPhotoFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0];
    event.target.value = "";
    if (!chosen) return;
    const bitmap = await createImageBitmap(chosen);
    setPhotoSource((prev) => {
      prev?.close();
      return bitmap;
    });
  };

  const addSignatureFromCurrentMode = async () => {
    let result: { pngBytes: Uint8Array; aspectRatio: number } | null = null;
    let label = "Drawn signature";

    if (sigMode === "draw") {
      if (!drawCanvasRef.current) return;
      result = await exportTrimmedCanvasPng(drawCanvasRef.current);
      if (!result) {
        setFailure("Draw a signature on the pad first.");
        return;
      }
    } else if (sigMode === "type") {
      if (!typedName.trim()) {
        setFailure("Type your name first.");
        return;
      }
      await ensureHandwritingFontsLoaded();
      const canvas = document.createElement("canvas");
      canvas.width = 900;
      canvas.height = 260;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.font = `600 96px "${typedFont}", cursive`;
      ctx.fillStyle = inkColor;
      ctx.textBaseline = "middle";
      ctx.fillText(typedName.trim(), 24, 130);
      result = await exportTrimmedCanvasPng(canvas);
      canvas.width = 0;
      canvas.height = 0;
      label = typedName.trim();
    } else if (sigMode === "photo") {
      if (!photoSource) {
        setFailure("Upload or take a photo of your signature first.");
        return;
      }
      const canvas = renderCleanedPhotoCanvas(photoSource, photoThreshold);
      result = await exportTrimmedCanvasPng(canvas);
      canvas.width = 0;
      canvas.height = 0;
      label = "Photo signature";
    }

    if (!result) return;
    setFailure(null);
    const id = crypto.randomUUID();
    const url = URL.createObjectURL(new Blob([result.pngBytes as BlobPart], { type: "image/png" }));
    const sig: PreparedSignature = {
      id,
      label,
      pngBytes: result.pngBytes,
      url,
      aspectRatio: result.aspectRatio,
    };
    setSignatures((prev) => [...prev, sig]);
    setActiveSigId(id);

    // Auto-place onto the current page center-bottom if pages are loaded.
    const page = pages[activePageIdx];
    if (page) {
      placeSignatureOnPage(sig, page, 0.35, 0.72);
    }
  };

  const placeSignatureOnPage = (
    sig: PreparedSignature,
    page: PreviewPage,
    centerXPct: number,
    centerYPct: number,
  ) => {
    const widthPct = 0.24;
    const pageAspect = page.pdfWidth / page.pdfHeight;
    const heightPct = (widthPct * pageAspect) / sig.aspectRatio;
    const xPct = Math.max(0, Math.min(1 - widthPct, centerXPct - widthPct / 2));
    const yPct = Math.max(0, Math.min(1 - heightPct, centerYPct - heightPct / 2));
    const placementId = crypto.randomUUID();
    setPlacements((prev) => [
      ...prev,
      {
        id: placementId,
        signatureId: sig.id,
        pageNumber: page.pageNumber,
        xPct,
        yPct,
        widthPct,
        heightPct,
        url: sig.url,
        pngBytes: sig.pngBytes,
      },
    ]);
    setSelectedPlacementId(placementId);
  };

  const activeSignature = signatures.find((s) => s.id === activeSigId) ?? signatures[0] ?? null;
  const currentPage = pages[activePageIdx];

  const onPageClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!currentPage || !activeSignature) return;
    if ((event.target as HTMLElement).closest("[data-placement]")) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const xPct = (event.clientX - rect.left) / rect.width;
    const yPct = (event.clientY - rect.top) / rect.height;
    placeSignatureOnPage(activeSignature, currentPage, xPct, yPct);
  };

  const onPlacementPointerDown = (
    event: React.PointerEvent,
    item: PlacedItem,
    kind: "move" | "resize",
  ) => {
    event.stopPropagation();
    setSelectedPlacementId(item.id);
    dragStateRef.current = {
      id: item.id,
      kind,
      startX: event.clientX,
      startY: event.clientY,
      origX: item.xPct,
      origY: item.yPct,
      origW: item.widthPct,
      origH: item.heightPct,
    };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  };

  const onPlacementPointerMove = (event: React.PointerEvent) => {
    const drag = dragStateRef.current;
    const container = pageContainerRef.current;
    if (!drag || !container) return;
    const rect = container.getBoundingClientRect();
    const dx = (event.clientX - drag.startX) / rect.width;
    const dy = (event.clientY - drag.startY) / rect.height;

    setPlacements((prev) =>
      prev.map((item) => {
        if (item.id !== drag.id) return item;
        if (drag.kind === "move") {
          return {
            ...item,
            xPct: Math.max(0, Math.min(1 - item.widthPct, drag.origX + dx)),
            yPct: Math.max(0, Math.min(1 - item.heightPct, drag.origY + dy)),
          };
        }
        const nextW = Math.max(0.06, Math.min(1 - drag.origX, drag.origW + dx));
        const ratio = drag.origH / drag.origW;
        const nextH = Math.min(1 - drag.origY, nextW * ratio);
        return {
          ...item,
          widthPct: nextH / ratio,
          heightPct: nextH,
        };
      }),
    );
  };

  const onPlacementPointerUp = () => {
    dragStateRef.current = null;
  };

  const onExport = async () => {
    if (!file || placements.length === 0) return;
    setExporting(true);
    setFailure(null);
    try {
      const payload: SignaturePlacement[] = placements.map((p) => ({
        pageNumber: p.pageNumber,
        xPct: p.xPct,
        yPct: p.yPct,
        widthPct: p.widthPct,
        heightPct: p.heightPct,
        pngBytes: p.pngBytes,
      }));
      const signedBytes = await signPdf(file.bytes, payload);
      downloadBytes(signedBytes, `signed-${file.name}`);
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "Could not sign PDF.");
    } finally {
      setExporting(false);
    }
  };

  if (!file) {
    return (
      <div className="space-y-4">
        <FileDropzone label="Drop a PDF here, or click to choose" onAccept={(files) => void onAcceptPdf(files)} />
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
            <FileDropzone compact label="Change PDF" onAccept={(files) => void onAcceptPdf(files)} />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="sm:border-transparent sm:bg-transparent sm:shadow-none sm:hover:bg-secondary/50"
              onClick={() => {
                requestIdRef.current += 1;
                setFile(null);
                setPages([]);
                setActivePageIdx(0);
                setPlacements([]);
                setSelectedPlacementId(null);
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
              disabled={exporting || placements.length === 0}
            >
              {exporting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4" aria-hidden="true" />
              )}
              {exporting ? "Signing…" : "Download signed PDF"}
            </Button>
          ) : undefined
        }
      />

      {loading && (
        <div
          role="status"
          aria-busy="true"
          aria-label="Rendering PDF pages"
          className="grid gap-6 lg:grid-cols-12 items-start"
        >
          <span className="sr-only">Rendering PDF pages</span>
          <Skeleton className="h-[440px] w-full rounded-2xl lg:col-span-7" />
          <div className="space-y-3 rounded-2xl border border-border bg-card p-4 lg:col-span-5">
            <Skeleton className="h-5 w-36 rounded-lg" />
            <Skeleton className="h-36 w-full rounded-xl" />
            <Skeleton className="h-10 w-full rounded-xl" />
          </div>
        </div>
      )}

      {failure && (
        <p role="alert" className="text-sm text-destructive">
          {failure}
        </p>
      )}

      {file && pages.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          {/* Left: Interactive Page Placement Canvas */}
          <div className="space-y-3 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm">
              <span className="truncate font-medium">
                {file.name}{" "}
                <span className="text-xs font-normal text-muted-foreground tabular-nums">
                  ({formatBytes(file.size)})
                </span>
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={activePageIdx === 0}
                  onClick={() => setActivePageIdx((i) => Math.max(0, i - 1))}
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="px-2 text-xs text-muted-foreground tabular-nums">
                  Page {activePageIdx + 1} / {pages.length}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={activePageIdx >= pages.length - 1}
                  onClick={() => setActivePageIdx((i) => Math.min(pages.length - 1, i + 1))}
                  aria-label="Next page"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {activeSignature && (
              <p className="text-xs text-muted-foreground">
                Click anywhere on the page to place your signature. Drag to move, or drag the
                bottom-right corner to resize.
              </p>
            )}

            {currentPage && (
              <div
                ref={pageContainerRef}
                onClick={onPageClick}
                className={`relative overflow-hidden rounded-xl border border-border bg-white shadow-sm ${
                  activeSignature ? "cursor-crosshair" : ""
                }`}
              >
                <img
                  src={currentPage.url}
                  alt={`Page ${currentPage.pageNumber}`}
                  className="block w-full h-auto select-none"
                />

                {placements
                  .filter((p) => p.pageNumber === currentPage.pageNumber)
                  .map((item) => {
                    const isSelected = item.id === selectedPlacementId;
                    return (
                      <div
                        key={item.id}
                        data-placement
                        onPointerDown={(e) => onPlacementPointerDown(e, item, "move")}
                        onPointerMove={onPlacementPointerMove}
                        onPointerUp={onPlacementPointerUp}
                        style={{
                          left: `${item.xPct * 100}%`,
                          top: `${item.yPct * 100}%`,
                          width: `${item.widthPct * 100}%`,
                          height: `${item.heightPct * 100}%`,
                        }}
                        className={`group absolute touch-none select-none cursor-move rounded border transition-colors ${
                          isSelected
                            ? "border-primary bg-primary/5 ring-2 ring-primary/30"
                            : "border-dashed border-primary/50 hover:border-primary"
                        }`}
                      >
                        <img
                          src={item.url}
                          alt="Placed signature"
                          draggable={false}
                          className="h-full w-full object-contain pointer-events-none"
                        />
                        <button data-cuelume-tap=""
                          type="button"
                          aria-label="Remove signature placement"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            setPlacements((prev) => prev.filter((p) => p.id !== item.id));
                          }}
                          className="absolute -right-2.5 -top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-destructive-foreground shadow opacity-90 hover:opacity-100"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                        <div
                          onPointerDown={(e) => onPlacementPointerDown(e, item, "resize")}
                          onPointerMove={onPlacementPointerMove}
                          onPointerUp={onPlacementPointerUp}
                          title="Drag to resize"
                          className="absolute -bottom-1.5 -right-1.5 h-3.5 w-3.5 cursor-nwse-resize rounded-sm border border-white bg-primary shadow"
                        />
                      </div>
                    );
                  })}
              </div>
            )}
          </div>

          {/* Right: Signature Studio + Export */}
          <div className="space-y-4 rounded-xl border border-border bg-card p-4 lg:col-span-5">
            <h3 className="text-sm font-semibold">Create your signature</h3>

            <div className="grid grid-cols-3 gap-1 rounded-xl bg-secondary/60 p-1">
              {(
                [
                  { id: "draw", label: "Draw", Icon: PenLine },
                  { id: "type", label: "Type", Icon: Type },
                  { id: "photo", label: "Photo", Icon: Camera },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button data-cuelume-tap=""
                  key={id}
                  type="button"
                  onClick={() => setSigMode(id)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition-colors ${
                    sigMode === id
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>

            {sigMode !== "photo" && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-muted-foreground">Ink color</span>
                <div className="flex items-center gap-2">
                  {INK_CHOICES.map((c) => (
                    <button data-cuelume-tap=""
                      key={c.hex}
                      type="button"
                      aria-label={c.label}
                      onClick={() => setInkColor(c.hex)}
                      className={`h-6 w-6 rounded-full border-2 ${
                        inkColor === c.hex
                          ? "border-foreground ring-2 ring-primary/40"
                          : "border-transparent"
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              </div>
            )}

            {sigMode === "draw" && (
              <div className="space-y-2.5">
                <div className="overflow-hidden rounded-xl border border-border bg-white">
                  <canvas
                    ref={drawCanvasRef}
                    width={640}
                    height={220}
                    onPointerDown={beginDraw}
                    onPointerMove={moveDraw}
                    onPointerUp={endDraw}
                    onPointerCancel={endDraw}
                    className="block w-full h-36 touch-none cursor-crosshair"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Label htmlFor="sig-stroke" className="text-xs">
                      Thickness
                    </Label>
                    <input
                      id="sig-stroke"
                      type="range"
                      min={1.5}
                      max={6}
                      step={0.5}
                      value={strokeWidth}
                      onChange={(e) => setStrokeWidth(Number(e.target.value))}
                      className="w-24"
                    />
                  </div>
                  <div className="flex gap-1.5">
                    <Button type="button" variant="outline" size="sm" onClick={undoDraw}>
                      <Undo2 className="h-3.5 w-3.5" />
                      Undo
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={clearDraw}>
                      Clear
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {sigMode === "type" && (
              <div className="space-y-3">
                <Input
                  value={typedName}
                  onChange={(e) => setTypedName(e.target.value)}
                  placeholder="Type your full name or initials"
                  aria-label="Typed signature"
                />
                <div className="grid grid-cols-2 gap-2">
                  {HANDWRITING_STYLES.map((style) => (
                    <button data-cuelume-tap=""
                      key={style.id}
                      type="button"
                      onClick={() => setTypedFont(style.fontFamily)}
                      className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                        typedFont === style.fontFamily
                          ? "border-primary bg-primary/5"
                          : "border-border hover:bg-secondary/40"
                      }`}
                    >
                      <span
                        className="block truncate text-lg leading-snug"
                        style={{ fontFamily: `"${style.fontFamily}", cursive`, color: inkColor }}
                      >
                        {typedName.trim() || "Signature"}
                      </span>
                      <span className="block text-[11px] text-muted-foreground">{style.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {sigMode === "photo" && (
              <div className="space-y-3">
                <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-border px-4 py-5 text-center hover:bg-secondary/20">
                  <Camera className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                  <span className="text-xs text-muted-foreground">
                    Upload or photograph signature on paper
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="sr-only"
                    onChange={(e) => void onPhotoFileChange(e)}
                  />
                </label>

                {photoPreviewUrl && (
                  <div className="space-y-2">
                    <div
                      className="flex h-28 items-center justify-center rounded-xl border border-border p-2"
                      style={{
                        backgroundImage:
                          "linear-gradient(45deg, #f1f5f9 25%, transparent 25%), linear-gradient(-45deg, #f1f5f9 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #f1f5f9 75%), linear-gradient(-45deg, transparent 75%, #f1f5f9 75%)",
                        backgroundSize: "16px 16px",
                        backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0",
                      }}
                    >
                      <img
                        src={photoPreviewUrl}
                        alt="Cleaned signature preview"
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="sig-threshold" className="text-xs">
                        Background removal threshold{" "}
                        <span className="tabular-nums text-muted-foreground">{photoThreshold}</span>
                      </Label>
                      <input
                        id="sig-threshold"
                        type="range"
                        min={90}
                        max={245}
                        step={5}
                        value={photoThreshold}
                        onChange={(e) => setPhotoThreshold(Number(e.target.value))}
                        className="w-full"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            <Button
              type="button"
              variant="secondary"
              className="w-full"
              onClick={() => void addSignatureFromCurrentMode()}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Save & place signature
            </Button>

            {signatures.length > 0 && (
              <div className="space-y-2 border-t border-border pt-3">
                <p className="text-xs font-medium text-muted-foreground">
                  Saved signatures (click to place another copy)
                </p>
                <div className="flex flex-wrap gap-2">
                  {signatures.map((sig) => (
                    <button data-cuelume-tap=""
                      key={sig.id}
                      type="button"
                      onClick={() => {
                        setActiveSigId(sig.id);
                        if (currentPage) placeSignatureOnPage(sig, currentPage, 0.5, 0.5);
                      }}
                      className={`flex items-center gap-2 rounded-lg border bg-white px-2.5 py-1.5 ${
                        activeSigId === sig.id ? "border-primary ring-1 ring-primary" : "border-border"
                      }`}
                    >
                      <img src={sig.url} alt={sig.label} className="h-6 max-w-20 object-contain" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="border-t border-border pt-3 space-y-2">
              <p className="text-xs text-muted-foreground tabular-nums">
                {placements.length} placement{placements.length === 1 ? "" : "s"} across document
              </p>
              <Button
                className="w-full"
                onClick={() => void onExport()}
                disabled={placements.length === 0 || exporting}
              >
                {exporting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="h-4 w-4" aria-hidden="true" />
                )}
                {exporting ? "Embedding signatures…" : "Download signed PDF"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
