import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { play } from "cuelume";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  Download,
  FileText,
  GripVertical,
  LayoutGrid,
  Loader2,
  RotateCcw,
  ScrollText,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { moveItem } from "@/lib/pdf";
import { cn } from "@/lib/utils";

export interface PreviewPageItem {
  id: string;
  fileId: string;
  fileName: string;
  pageIndex: number;
  sourcePageNumber: number;
  bytes: Uint8Array;
  thumbnailUrl: string;
}

interface PdfMergePreviewModalProps {
  open: boolean;
  mode: "single" | "merged";
  title: string;
  subtitle?: string;
  loading: boolean;
  loadingLabel?: string;
  pages: PreviewPageItem[];
  onReorderPages?: (next: PreviewPageItem[]) => void;
  onRemovePage?: (pageId: string) => void;
  onResetOrder?: () => void;
  canResetOrder?: boolean;
  onExportMerged?: () => void;
  exporting?: boolean;
  onClose: () => void;
}

export function PdfMergePreviewModal({
  open,
  mode,
  title,
  subtitle,
  loading,
  loadingLabel = "Rendering PDF pages…",
  pages,
  onReorderPages,
  onRemovePage,
  onResetOrder,
  canResetOrder = false,
  onExportMerged,
  exporting = false,
  onClose,
}: PdfMergePreviewModalProps) {
  const prefersReducedMotion = useReducedMotion();
  const [viewMode, setViewMode] = useState<"grid" | "scroll">(
    mode === "merged" ? "grid" : "scroll",
  );
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const pagesRef = useRef(pages);
  pagesRef.current = pages;
  const draggingIdRef = useRef<string | null>(null);

  useEffect(() => {
    setViewMode(mode === "merged" ? "grid" : "scroll");
  }, [mode, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || mode !== "merged") return;

    const handlePointerMove = (event: PointerEvent) => {
      const activeId = draggingIdRef.current;
      if (!activeId || !onReorderPages) return;

      const el = document.elementFromPoint(event.clientX, event.clientY);
      const targetCard = el?.closest<HTMLElement>("[data-merge-page-id]");
      const targetId = targetCard?.dataset.mergePageId;
      if (!targetId || targetId === activeId) return;

      const currentPages = pagesRef.current;
      const fromIdx = currentPages.findIndex((p) => p.id === activeId);
      const toIdx = currentPages.findIndex((p) => p.id === targetId);
      if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return;

      onReorderPages(moveItem(currentPages, fromIdx, toIdx));
      play("select", { emphasis: "subtle", volume: 0.25 });
    };

    const stopDragging = () => {
      if (draggingIdRef.current) {
        draggingIdRef.current = null;
        setDraggingId(null);
        play("tap", { emphasis: "subtle", volume: 0.3 });
      }
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", stopDragging);
    window.addEventListener("pointercancel", stopDragging);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", stopDragging);
      window.removeEventListener("pointercancel", stopDragging);
    };
  }, [open, mode, onReorderPages]);

  const startDrag = (pageId: string) => {
    draggingIdRef.current = pageId;
    setDraggingId(pageId);
    play("select", { emphasis: "subtle", volume: 0.35 });
  };

  const content = (
    <AnimatePresence>
      {open ? (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={title}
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
                    {title}
                  </h2>
                  {subtitle && (
                    <p className="truncate text-[11px] text-muted-foreground sm:text-xs">
                      {subtitle}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                {mode === "merged" && (
                  <div className="hidden sm:inline-flex rounded-xl border border-border bg-secondary/40 p-0.5">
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
                      Reorder Grid
                    </button>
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
                      Scroll Preview
                    </button>
                  </div>
                )}

                {mode === "merged" && canResetOrder && onResetOrder && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={onResetOrder}
                    className="h-8 rounded-full px-2.5 text-xs sm:rounded-xl"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Reset</span>
                  </Button>
                )}

                {mode === "merged" && onExportMerged && (
                  <Button
                    type="button"
                    size="sm"
                    disabled={loading || exporting || pages.length === 0}
                    onClick={onExportMerged}
                    className="h-8 rounded-full px-3 text-xs sm:h-9 sm:rounded-xl"
                  >
                    {exporting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    <span>Export ({pages.length})</span>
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

            {/* Mobile View Switcher for Merged Mode */}
            {mode === "merged" && (
              <div className="flex items-center justify-between gap-2 border-b border-border/50 bg-secondary/20 px-3 py-2 sm:hidden">
                <span className="text-[11px] font-medium text-muted-foreground">
                  Drag handles to reorder pages
                </span>
                <div className="inline-flex rounded-xl border border-border bg-card p-0.5">
                  <button
                    type="button"
                    data-cuelume-select=""
                    onClick={() => setViewMode("grid")}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold",
                      viewMode === "grid" ? "bg-primary text-primary-foreground" : "text-muted-foreground",
                    )}
                  >
                    <LayoutGrid className="h-3 w-3" />
                    Grid
                  </button>
                  <button
                    type="button"
                    data-cuelume-select=""
                    onClick={() => setViewMode("scroll")}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold",
                      viewMode === "scroll" ? "bg-primary text-primary-foreground" : "text-muted-foreground",
                    )}
                  >
                    <ScrollText className="h-3 w-3" />
                    Read
                  </button>
                </div>
              </div>
            )}

            {/* Body */}
            <div className="min-h-0 flex-1 overflow-y-auto bg-secondary/20 p-3.5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-6">
              {loading && pages.length === 0 ? (
                <div className="flex h-full min-h-64 flex-col items-center justify-center gap-3 text-center">
                  <Loader2 className="h-7 w-7 animate-spin text-primary" />
                  <p className="text-sm font-medium text-muted-foreground">{loadingLabel}</p>
                </div>
              ) : pages.length === 0 ? (
                <div className="flex h-full min-h-64 flex-col items-center justify-center gap-2 text-center">
                  <p className="text-sm font-medium text-muted-foreground">
                    No pages left to preview.
                  </p>
                </div>
              ) : viewMode === "grid" && mode === "merged" ? (
                <div className="space-y-3">
                  <p className="hidden sm:block text-xs text-muted-foreground">
                    Drag any page card to rearrange the exact merged PDF order, use arrows to nudge, or remove individual pages.
                  </p>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                    {pages.map((page, idx) => {
                      const isDragging = draggingId === page.id;
                      return (
                        <motion.div
                          key={page.id}
                          layout
                          data-merge-page-id={page.id}
                          transition={
                            prefersReducedMotion
                              ? { duration: 0 }
                              : { type: "spring", stiffness: 380, damping: 28 }
                          }
                          className={cn(
                            "group relative flex flex-col overflow-hidden rounded-2xl border bg-card shadow-xs transition-shadow",
                            isDragging
                              ? "z-20 scale-[1.03] border-primary ring-2 ring-primary/30 shadow-xl"
                              : "border-border/80 hover:border-primary/40",
                          )}
                        >
                          {/* Top Drag Bar + Remove */}
                          <div className="flex items-center justify-between gap-1 border-b border-border/50 bg-secondary/35 px-2 py-1.5">
                            <button
                              type="button"
                              aria-label={`Drag page ${idx + 1} (${page.fileName} page ${page.sourcePageNumber})`}
                              onPointerDown={(e) => {
                                e.preventDefault();
                                startDrag(page.id);
                              }}
                              className="inline-flex flex-1 cursor-grab touch-none items-center gap-1 text-left text-[11px] font-bold text-foreground active:cursor-grabbing"
                            >
                              <GripVertical className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                              <span>#{idx + 1}</span>
                            </button>
                            {onRemovePage && pages.length > 1 && (
                              <button
                                type="button"
                                aria-label={`Remove page ${idx + 1}`}
                                onClick={() => {
                                  onRemovePage(page.id);
                                  play("close", { emphasis: "subtle" });
                                }}
                                className="inline-flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-400"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>

                          {/* Page Thumbnail (also draggable on desktop) */}
                          <div
                            onPointerDown={(e) => {
                              // Allow pointer drag directly from thumbnail on desktop, while preserving scroll on touch unless grip used
                              if (e.pointerType === "mouse") {
                                e.preventDefault();
                                startDrag(page.id);
                              }
                            }}
                            className="relative aspect-[3/4] w-full overflow-hidden bg-secondary/30 p-2 sm:cursor-grab sm:active:cursor-grabbing"
                          >
                            <img
                              src={page.thumbnailUrl}
                              alt={`${page.fileName} page ${page.sourcePageNumber}`}
                              draggable={false}
                              className="h-full w-full select-none rounded bg-white object-contain shadow-2xs"
                            />
                          </div>

                          {/* Footer Info + Keyboard Arrows */}
                          <div className="flex items-center justify-between gap-1 border-t border-border/50 bg-card px-2 py-1.5">
                            <div className="min-w-0">
                              <p className="truncate text-[10px] font-medium text-foreground">
                                {page.fileName}
                              </p>
                              <p className="text-[10px] text-muted-foreground tabular-nums">
                                Source p.{page.sourcePageNumber}
                              </p>
                            </div>
                            {onReorderPages && (
                              <div className="flex shrink-0 items-center gap-0.5">
                                <button
                                  type="button"
                                  aria-label={`Move page ${idx + 1} earlier`}
                                  disabled={idx === 0}
                                  onClick={() => {
                                    onReorderPages(moveItem(pages, idx, idx - 1));
                                    play("select", { emphasis: "subtle", direction: "back" });
                                  }}
                                  className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-border/60 text-muted-foreground hover:text-foreground disabled:opacity-30"
                                >
                                  <ArrowLeft className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Move page ${idx + 1} later`}
                                  disabled={idx === pages.length - 1}
                                  onClick={() => {
                                    onReorderPages(moveItem(pages, idx, idx + 1));
                                    play("select", { emphasis: "subtle", direction: "forward" });
                                  }}
                                  className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-border/60 text-muted-foreground hover:text-foreground disabled:opacity-30"
                                >
                                  <ArrowRight className="h-3 w-3" />
                                </button>
                              </div>
                            )}
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="mx-auto max-w-2xl space-y-4">
                  {pages.map((page, idx) => (
                    <figure
                      key={page.id}
                      className="overflow-hidden rounded-2xl border border-border/75 bg-card shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-border/60 bg-secondary/40 px-3.5 py-2 text-xs text-muted-foreground">
                        <span className="truncate font-semibold text-foreground">{page.fileName}</span>
                        <span className="shrink-0 font-mono tabular-nums">
                          {mode === "merged"
                            ? `Page ${idx + 1} of ${pages.length} (orig p.${page.sourcePageNumber})`
                            : `Page ${page.sourcePageNumber} of ${pages.length}`}
                        </span>
                      </div>
                      <div className="bg-white">
                        <img
                          src={page.thumbnailUrl}
                          alt={`${page.fileName} page ${page.sourcePageNumber}`}
                          className="w-full h-auto block"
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
