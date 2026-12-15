import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { play } from "cuelume";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileArchive,
  FileText,
  LayoutGrid,
  Loader2,
  ScrollText,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatBytes, renderPdfToImages, type RenderedPage } from "@/lib/pdf";
import type { SplitOutputFile } from "@/lib/pdfSplit";
import { cn } from "@/lib/utils";

interface PdfSplitPreviewModalProps {
  open: boolean;
  outputs: readonly SplitOutputFile[];
  activeId: string | null;
  onSelectId: (id: string) => void;
  onDownloadOne: (output: SplitOutputFile) => void;
  onDownloadAllZip?: () => void;
  zipping?: boolean;
  onClose: () => void;
}

export function PdfSplitPreviewModal({
  open,
  outputs,
  activeId,
  onSelectId,
  onDownloadOne,
  onDownloadAllZip,
  zipping = false,
  onClose,
}: PdfSplitPreviewModalProps) {
  const prefersReducedMotion = useReducedMotion();
  const [viewMode, setViewMode] = useState<"scroll" | "grid">("scroll");
  const [pages, setPages] = useState<RenderedPage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cacheRef = useRef<Map<string, RenderedPage[]>>(new Map());
  const seqRef = useRef(0);
  const fileStripRef = useRef<HTMLDivElement>(null);

  const activeIdx = outputs.findIndex((o) => o.id === activeId);
  const activeOutput = activeIdx >= 0 ? outputs[activeIdx] : outputs[0] ?? null;

  // Clear cached rendered images whenever the outputs array changes.
  useEffect(() => {
    const validIds = new Set(outputs.map((o) => `${o.id}:${o.bytes.length}`));
    for (const [key, rendered] of cacheRef.current.entries()) {
      if (!validIds.has(key)) {
        rendered.forEach((p) => URL.revokeObjectURL(p.url));
        cacheRef.current.delete(key);
      }
    }
  }, [outputs]);

  useEffect(() => {
    const cache = cacheRef.current;
    return () => {
      cache.forEach((rendered) => rendered.forEach((p) => URL.revokeObjectURL(p.url)));
      cache.clear();
    };
  }, []);

  useEffect(() => {
    if (!open || !activeOutput) return;

    const cacheKey = `${activeOutput.id}:${activeOutput.bytes.length}`;
    const cached = cacheRef.current.get(cacheKey);
    if (cached) {
      setPages(cached);
      setLoading(false);
      setError(null);
      return;
    }

    const seq = ++seqRef.current;
    setLoading(true);
    setError(null);
    setPages([]);

    void renderPdfToImages(activeOutput.bytes, {
      dpi: 125,
      format: "jpeg",
      quality: 0.86,
    })
      .then((rendered) => {
        if (seqRef.current !== seq) {
          rendered.forEach((p) => URL.revokeObjectURL(p.url));
          return;
        }
        cacheRef.current.set(cacheKey, rendered);
        setPages(rendered);
      })
      .catch(() => {
        if (seqRef.current !== seq) return;
        setError("Could not render preview for this split PDF.");
      })
      .finally(() => {
        if (seqRef.current === seq) setLoading(false);
      });
  }, [open, activeOutput]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowLeft" && activeIdx > 0) {
        onSelectId(outputs[activeIdx - 1].id);
      }
      if (event.key === "ArrowRight" && activeIdx >= 0 && activeIdx < outputs.length - 1) {
        onSelectId(outputs[activeIdx + 1].id);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, activeIdx, outputs, onSelectId, onClose]);

  useEffect(() => {
    if (!open || !activeOutput || !fileStripRef.current) return;
    const activeCard = fileStripRef.current.querySelector<HTMLElement>(
      `[data-split-card-id="${CSS.escape(activeOutput.id)}"]`,
    );
    activeCard?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [open, activeOutput]);

  const content = (
    <AnimatePresence>
      {open && activeOutput ? (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${activeOutput.fileName}`}
          initial={prefersReducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm md:p-6"
        >
          <motion.div
            initial={prefersReducedMotion ? false : { y: 20, scale: 0.98 }}
            animate={{ y: 0, scale: 1 }}
            exit={prefersReducedMotion ? undefined : { y: 20, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="flex h-full w-full flex-col overflow-hidden bg-background md:h-[90dvh] md:max-w-5xl md:rounded-3xl md:border md:border-border/80 md:shadow-2xl"
          >
            {/* Header */}
            <header className="flex shrink-0 items-center justify-between gap-2 border-b border-border/60 bg-card/95 px-3 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-5">
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  data-cuelume-tap=""
                  onClick={onClose}
                  className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-secondary/80 px-3 text-xs font-semibold text-foreground hover:bg-secondary md:hidden"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  Back
                </button>
                <span className="hidden h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary md:grid">
                  <FileText className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-bold tracking-tight sm:text-base">
                    {activeOutput.fileName}
                  </h2>
                  <p className="truncate text-[11px] text-muted-foreground sm:text-xs tabular-nums">
                    {activeOutput.rangeLabel} · {activeOutput.pageCount} page
                    {activeOutput.pageCount === 1 ? "" : "s"} · {formatBytes(activeOutput.bytes.length)}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                {activeOutput.pageCount > 1 && (
                  <div className="hidden sm:inline-flex rounded-xl border border-border bg-secondary/40 p-0.5">
                    <button
                      type="button"
                      data-cuelume-select=""
                      onClick={() => setViewMode("scroll")}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors",
                        viewMode === "scroll"
                          ? "bg-card text-foreground shadow-2xs"
                          : "text-muted-foreground",
                      )}
                    >
                      <ScrollText className="h-3.5 w-3.5" />
                      Read
                    </button>
                    <button
                      type="button"
                      data-cuelume-select=""
                      onClick={() => setViewMode("grid")}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors",
                        viewMode === "grid"
                          ? "bg-card text-foreground shadow-2xs"
                          : "text-muted-foreground",
                      )}
                    >
                      <LayoutGrid className="h-3.5 w-3.5" />
                      Grid
                    </button>
                  </div>
                )}

                <Button
                  type="button"
                  size="sm"
                  onClick={() => onDownloadOne(activeOutput)}
                  className="h-8 rounded-full px-3 text-xs sm:h-9 sm:rounded-xl"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Download PDF</span>
                  <span className="sm:hidden">Save</span>
                </Button>

                {outputs.length > 1 && onDownloadAllZip && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={zipping}
                    onClick={onDownloadAllZip}
                    className="hidden sm:inline-flex h-9 rounded-xl text-xs"
                  >
                    {zipping ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <FileArchive className="h-3.5 w-3.5" />
                    )}
                    ZIP ({outputs.length})
                  </Button>
                )}

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Close preview"
                  onClick={onClose}
                  className="hidden h-9 w-9 rounded-full md:inline-flex"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </header>

            {/* Multi-PDF Horizontal Switcher Strip */}
            {outputs.length > 1 && (
              <div className="flex items-center gap-2 border-b border-border/50 bg-secondary/25 px-3 py-2 sm:px-5">
                <button
                  type="button"
                  aria-label="Previous split PDF"
                  disabled={activeIdx <= 0}
                  onClick={() => {
                    if (activeIdx > 0) {
                      onSelectId(outputs[activeIdx - 1].id);
                      play("select", { emphasis: "subtle", direction: "back" });
                    }
                  }}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground disabled:opacity-35"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>

                <div
                  ref={fileStripRef}
                  className="flex min-w-0 flex-1 snap-x gap-2 overflow-x-auto hide-scrollbar scroll-fade-x px-3 py-1"
                >
                  {outputs.map((item, idx) => {
                    const selected = item.id === activeOutput.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-split-card-id={item.id}
                        aria-pressed={selected}
                        onClick={() => {
                          onSelectId(item.id);
                          play("select", { emphasis: "subtle" });
                        }}
                        className={cn(
                          "flex shrink-0 snap-center items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors",
                          selected
                            ? "border-primary bg-primary text-primary-foreground shadow-xs"
                            : "border-border/70 bg-card text-muted-foreground hover:text-foreground",
                        )}
                      >
                        <FileText className="size-5" aria-hidden="true" />
                        <span>
                          <span className="block max-w-36 truncate">#{idx + 1} · {item.label}</span>
                          <span className="block text-[11px] font-normal">{item.pageCount} page{item.pageCount === 1 ? "" : "s"} · {formatBytes(item.bytes.length)}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  aria-label="Next split PDF"
                  disabled={activeIdx < 0 || activeIdx >= outputs.length - 1}
                  onClick={() => {
                    if (activeIdx >= 0 && activeIdx < outputs.length - 1) {
                      onSelectId(outputs[activeIdx + 1].id);
                      play("select", { emphasis: "subtle", direction: "forward" });
                    }
                  }}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground disabled:opacity-35"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Mobile View Toggle when multi-page */}
            {activeOutput.pageCount > 1 && (
              <div className="flex items-center justify-between border-b border-border/40 bg-card/60 px-3 py-1.5 sm:hidden">
                <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                  Part {activeIdx + 1} of {outputs.length} · {activeOutput.pageCount} pages
                </span>
                <div className="inline-flex rounded-lg border border-border bg-secondary/40 p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode("scroll")}
                    className={cn(
                      "rounded-md px-2 py-0.5 text-[11px] font-semibold",
                      viewMode === "scroll" ? "bg-primary text-primary-foreground" : "text-muted-foreground",
                    )}
                  >
                    Read
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("grid")}
                    className={cn(
                      "rounded-md px-2 py-0.5 text-[11px] font-semibold",
                      viewMode === "grid" ? "bg-primary text-primary-foreground" : "text-muted-foreground",
                    )}
                  >
                    Grid
                  </button>
                </div>
              </div>
            )}

            {/* Rendered Pages Body */}
            <div className="min-h-0 flex-1 overflow-y-auto bg-secondary/20 p-3.5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-6">
              {loading ? (
                <div className="flex h-full min-h-64 flex-col items-center justify-center gap-3 text-center">
                  <Loader2 className="h-7 w-7 animate-spin text-primary" />
                  <p className="text-sm font-medium text-muted-foreground">
                    Rendering {activeOutput.fileName}…
                  </p>
                </div>
              ) : error ? (
                <div className="flex h-full min-h-64 flex-col items-center justify-center gap-2 text-center">
                  <p role="alert" className="text-sm font-medium text-destructive">
                    {error}
                  </p>
                </div>
              ) : viewMode === "grid" && pages.length > 1 ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {pages.map((page) => (
                    <figure
                      key={page.pageNumber}
                      className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-xs"
                    >
                      <div className="aspect-[3/4] w-full bg-secondary/30 p-2">
                        <img
                          src={page.url}
                          alt={`${activeOutput.fileName} page ${page.pageNumber}`}
                          className="h-full w-full rounded bg-white object-contain shadow-2xs"
                        />
                      </div>
                      <figcaption className="border-t border-border/50 px-2.5 py-1.5 text-center text-[11px] font-medium text-muted-foreground tabular-nums">
                        Page {page.pageNumber} of {pages.length}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              ) : (
                <div className="mx-auto max-w-2xl space-y-4">
                  {pages.map((page) => (
                    <figure
                      key={page.pageNumber}
                      className="overflow-hidden rounded-2xl border border-border/75 bg-card shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-border/60 bg-secondary/40 px-3.5 py-2 text-xs text-muted-foreground">
                        <span className="truncate font-semibold text-foreground">{activeOutput.fileName}</span>
                        <span className="shrink-0 font-mono tabular-nums">
                          Page {page.pageNumber} of {pages.length}
                        </span>
                      </div>
                      <div className="bg-white">
                        <img
                          src={page.url}
                          alt={`${activeOutput.fileName} page ${page.pageNumber}`}
                          className="block h-auto w-full"
                        />
                      </div>
                    </figure>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );

  if (typeof document === "undefined") return content;
  return createPortal(content, document.body);
}
