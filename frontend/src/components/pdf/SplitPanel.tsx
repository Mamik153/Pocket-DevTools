import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { play } from "cuelume";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  Columns2,
  Eye,
  FileArchive,
  FileStack,
  HardDrive,
  Layers,
  Loader2,
  Plus,
  RotateCcw,
  RotateCw,
  Rows2,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { FileDropzone, type AcceptedFile } from "@/components/common/FileDropzone";
import { PanelToolbar } from "@/components/common/PanelToolbar";
import { PdfSplitPreviewModal } from "@/components/pdf/PdfSplitPreviewModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MobileFullScreenDrawer, isMobileViewport } from "@/components/ui/mobile-drawer";
import { MobileOptionList, type MobileOptionItem } from "@/components/ui/mobile-option-list";
import { Switch } from "@/components/ui/switch";
import {
  downloadBlob,
  downloadBytes,
  formatBytes,
  moveItem,
  renderPdfToImages,
} from "@/lib/pdf";
import {
  buildExtractChunks,
  buildIntervalChunks,
  buildLayoutSplitChunks,
  buildRangeChunks,
  buildSectionChunks,
  executeSplitPlans,
  getEffectivePageSize,
  inspectPdfPages,
  inspectPdfSections,
  normalizeRotation,
  parseOrderedPageSpec,
  splitPdfByFileSize,
  zipSplitOutputs,
  type LayoutReadingOrder,
  type LayoutSplitDirection,
  type PdfSectionItem,
  type PdfSectionsInspection,
  type SplitChunkPlan,
  type SplitMode,
  type SplitOutputFile,
  type WorkingPdfPage,
} from "@/lib/pdfSplit";
import { SplitResultsSection } from "@/components/pdf/SplitResultsSection";
import { cn } from "@/lib/utils";

interface RangeRow {
  id: string;
  label: string;
  spec: string;
}

const SPLIT_MODES: Array<{
  id: SplitMode;
  title: string;
  shortTitle: string;
  description: string;
  badge?: string;
  icon: typeof Scissors;
  tone: "blue" | "orange" | "violet" | "emerald" | "sky";
}> = [
  {
    id: "ranges",
    title: "Page Ranges",
    shortTitle: "Ranges",
    description: "Divide into custom chunks like pages 1–5 and 6–12",
    icon: Scissors,
    tone: "blue",
  },
  {
    id: "extract",
    title: "Single Pages & Extract",
    shortTitle: "Extract",
    description: "Turn every page into its own PDF or pull specific pages",
    icon: FileStack,
    tone: "sky",
  },
  {
    id: "interval",
    title: "Every N Pages",
    shortTitle: "Interval",
    description: "Split automatically at a fixed page count (every 2, 5, or 10)",
    icon: Layers,
    tone: "violet",
  },
  {
    id: "filesize",
    title: "Max File Size",
    shortTitle: "File Size",
    description: "Break large PDFs into chunks under a target MB limit",
    icon: HardDrive,
    tone: "emerald",
  },
  {
    id: "bookmarks",
    title: "Bookmarks & Chapters",
    shortTitle: "Bookmarks",
    description: "Split automatically at top-level bookmarks or headings",
    icon: Bookmark,
    tone: "orange",
  },
  {
    id: "layout",
    title: "Split Down the Middle",
    shortTitle: "Middle Split",
    description: "Split two-page book scans into individual pages",
    badge: "Book Scan",
    icon: Columns2,
    tone: "blue",
  },
];

const MOBILE_MODE_OPTIONS: MobileOptionItem<SplitMode>[] = SPLIT_MODES.map((m) => ({
  id: m.id,
  title: m.title,
  description: m.description,
  badge: m.badge,
  icon: m.icon,
  tone: m.tone,
}));

const SIZE_PRESETS_MB = [1, 2, 5, 10, 25];
const INTERVAL_PRESETS = [1, 2, 5, 10];

export function SplitPanel({
  onActiveChange,
}: { onActiveChange?: (active: boolean) => void } = {}) {
  const [file, setFile] = useState<AcceptedFile | null>(null);
  useEffect(() => {
    onActiveChange?.(file !== null);
  }, [file, onActiveChange]);

  const [workingPages, setWorkingPages] = useState<WorkingPdfPage[]>([]);
  const [thumbnails, setThumbnails] = useState<Record<number, string>>({});
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [renderProgress, setRenderProgress] = useState<{ done: number; total: number } | null>(null);
  const [sections, setSections] = useState<PdfSectionsInspection>({
    bookmarks: [],
    detectedHeadings: [],
  });
  const [sectionsLoading, setSectionsLoading] = useState(false);

  const [mode, setMode] = useState<SplitMode>("ranges");
  const [failure, setFailure] = useState<string | null>(null);
  const [splittingProgress, setSplittingProgress] = useState<{
    done: number;
    total: number;
    label: string;
  } | null>(null);
  const [zipping, setZipping] = useState(false);

  // Mode 1: Page Ranges
  const [rangeRows, setRangeRows] = useState<RangeRow[]>([
    { id: "r1", label: "Part 1", spec: "1-1" },
  ]);
  const [combineRanges, setCombineRanges] = useState(false);

  // Mode 2: Extract Pages
  const [extractMode, setExtractMode] = useState<"all-separate" | "selected">("all-separate");
  const [selectedExtractIds, setSelectedExtractIds] = useState<Set<string>>(new Set());
  const [extractOutputStyle, setExtractOutputStyle] = useState<"combined" | "separate">("combined");
  const [extractSpecInput, setExtractSpecInput] = useState("");

  // Mode 3: Interval
  const [intervalCount, setIntervalCount] = useState(2);

  // Mode 4: File Size
  const [maxSizeMb, setMaxSizeMb] = useState(5);

  // Mode 5: Bookmarks & Sections
  const [sectionSource, setSectionSource] = useState<"bookmark" | "heading">("bookmark");
  const [bookmarkDepth, setBookmarkDepth] = useState<1 | 2>(1);
  const [selectedSectionIds, setSelectedSectionIds] = useState<Set<string>>(new Set());
  const [customSections, setCustomSections] = useState<PdfSectionItem[]>([]);
  const [customSectionPage, setCustomSectionPage] = useState("");
  const [customSectionTitle, setCustomSectionTitle] = useState("");
  const [includeFrontMatter, setIncludeFrontMatter] = useState(true);

  // Mode 6: Layout Middle Split
  const [layoutDirection, setLayoutDirection] = useState<LayoutSplitDirection>("vertical");
  const [splitRatio, setSplitRatio] = useState(0.5);
  const [readingOrder, setReadingOrder] = useState<LayoutReadingOrder>("ltr");
  const [skipPortraitPages, setSkipPortraitPages] = useState(true);
  const [layoutOutputMode, setLayoutOutputMode] = useState<
    "combined" | "separate-pages" | "separate-spreads"
  >("combined");
  const [unsplitPageIds, setUnsplitPageIds] = useState<Set<string>>(new Set());

  // Outputs & Previews
  const [outputs, setOutputs] = useState<SplitOutputFile[]>([]);
  const [previewOutputId, setPreviewOutputId] = useState<string | null>(null);

  // Mobile native multi-step drawers
  const [mobileConfigOpen, setMobileConfigOpen] = useState(false);
  const [mobileCleanupOpen, setMobileCleanupOpen] = useState(false);
  const [mobileResultsOpen, setMobileResultsOpen] = useState(false);

  // Desktop page-grid drag state
  const [draggingPageId, setDraggingPageId] = useState<string | null>(null);
  const draggingPageIdRef = useRef<string | null>(null);
  const workingPagesRef = useRef<WorkingPdfPage[]>(workingPages);
  workingPagesRef.current = workingPages;

  const requestSeqRef = useRef(0);
  const resultsAnchorRef = useRef<HTMLDivElement>(null);

  const revokeThumbnails = useCallback((map: Record<number, string>) => {
    Object.values(map).forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const revokeOutputs = useCallback((list: readonly SplitOutputFile[]) => {
    list.forEach((item) => URL.revokeObjectURL(item.url));
  }, []);

  useEffect(() => {
    return () => {
      revokeThumbnails(thumbnails);
    };
  }, [thumbnails, revokeThumbnails]);

  useEffect(() => {
    return () => {
      revokeOutputs(outputs);
    };
  }, [outputs, revokeOutputs]);

  const activePages = useMemo(
    () => workingPages.filter((page) => !page.deleted),
    [workingPages],
  );

  const deletedPages = useMemo(
    () => workingPages.filter((page) => page.deleted),
    [workingPages],
  );

  const hasPageEdits = useMemo(
    () =>
      workingPages.some(
        (page, idx) =>
          page.deleted || page.rotationDelta !== 0 || page.originalPageIndex !== idx,
      ),
    [workingPages],
  );

  const baseName = useMemo(
    () => (file ? file.name.replace(/\.pdf$/i, "") : "document"),
    [file],
  );

  const initializeDefaultsForPages = useCallback((pages: WorkingPdfPage[]) => {
    const count = pages.length;
    if (count >= 2) {
      const mid = Math.ceil(count / 2);
      setRangeRows([
        { id: crypto.randomUUID(), label: "Part 1", spec: `1-${mid}` },
        { id: crypto.randomUUID(), label: "Part 2", spec: `${mid + 1}-${count}` },
      ]);
    } else {
      setRangeRows([{ id: crypto.randomUUID(), label: "Part 1", spec: "1-1" }]);
    }
    setSelectedExtractIds(new Set(pages.slice(0, Math.min(2, count)).map((p) => p.id)));
    setExtractSpecInput(count >= 2 ? "1, 2" : "1");
    setUnsplitPageIds(new Set());
    setCustomSections([]);

    const landscapeCount = pages.filter((p) => {
      const eff = getEffectivePageSize(p);
      return eff.width > eff.height * 1.05;
    }).length;
    setSkipPortraitPages(landscapeCount < count);
  }, []);

  const handleAcceptFile = useCallback(
    async ([accepted]: AcceptedFile[]) => {
      const seq = ++requestSeqRef.current;
      setFile(accepted);
      setFailure(null);
      setOutputs([]);
      setThumbnails({});
      setWorkingPages([]);
      setSections({ bookmarks: [], detectedHeadings: [] });
      setLoadingPdf(true);
      setRenderProgress({ done: 0, total: 0 });
      setMobileConfigOpen(false);
      setMobileResultsOpen(false);
      setMobileCleanupOpen(false);

      try {
        const pages = await inspectPdfPages(accepted.bytes);
        if (requestSeqRef.current !== seq) return;
        setWorkingPages(pages);
        initializeDefaultsForPages(pages);
        setLoadingPdf(false);

        // Kick off outline/heading detection in parallel with thumbnail rendering.
        setSectionsLoading(true);
        void inspectPdfSections(accepted.bytes)
          .then((found) => {
            if (requestSeqRef.current !== seq) return;
            setSections(found);
            if (found.bookmarks.length > 0) {
              setSectionSource("bookmark");
              setSelectedSectionIds(
                new Set(found.bookmarks.filter((b) => b.level === 1).map((b) => b.id)),
              );
            } else if (found.detectedHeadings.length > 0) {
              setSectionSource("heading");
              setSelectedSectionIds(new Set(found.detectedHeadings.map((h) => h.id)));
            }
          })
          .catch(() => {
            // Outline inspection is best-effort; fallback manual split points remain available.
          })
          .finally(() => {
            if (requestSeqRef.current === seq) setSectionsLoading(false);
          });

        const rendered = await renderPdfToImages(accepted.bytes, {
          dpi: 88,
          format: "jpeg",
          quality: 0.8,
          onProgress: (done, total) => {
            if (requestSeqRef.current !== seq) throw new Error("Superseded");
            setRenderProgress({ done, total });
          },
        });
        if (requestSeqRef.current !== seq) {
          rendered.forEach((p) => URL.revokeObjectURL(p.url));
          return;
        }
        const nextMap: Record<number, string> = {};
        rendered.forEach((p) => {
          nextMap[p.pageNumber] = p.url;
        });
        setThumbnails(nextMap);
      } catch (err) {
        if (requestSeqRef.current !== seq) return;
        setLoadingPdf(false);
        const message =
          err instanceof Error && err.message === "LOCKED_PDF"
            ? "This PDF is locked. Unlock it in the Unlock PDF tool first."
            : "This PDF could not be read. It may be corrupt or unreadable.";
        setFailure(message);
        play("error");
      } finally {
        if (requestSeqRef.current === seq) {
          setRenderProgress(null);
        }
      }
    },
    [initializeDefaultsForPages],
  );

  const clearAll = () => {
    requestSeqRef.current += 1;
    setFile(null);
    setWorkingPages([]);
    setThumbnails({});
    setOutputs([]);
    setFailure(null);
    setRenderProgress(null);
    setSplittingProgress(null);
    setMobileConfigOpen(false);
    setMobileCleanupOpen(false);
    setMobileResultsOpen(false);
  };

  // Page Cleanup Actions
  const rotatePage = (pageId: string, delta: 90 | -90) => {
    setWorkingPages((curr) =>
      curr.map((p) =>
        p.id === pageId
          ? { ...p, rotationDelta: normalizeRotation(p.rotationDelta + delta) }
          : p,
      ),
    );
    play("select", { emphasis: "subtle" });
  };

  const rotateAllActive = (delta: 90 | -90) => {
    setWorkingPages((curr) =>
      curr.map((p) =>
        p.deleted ? p : { ...p, rotationDelta: normalizeRotation(p.rotationDelta + delta) },
      ),
    );
    play("select", { emphasis: "subtle" });
  };

  const toggleDeletePage = (pageId: string) => {
    setWorkingPages((curr) => {
      const activeCount = curr.filter((p) => !p.deleted).length;
      const target = curr.find((p) => p.id === pageId);
      if (target && !target.deleted && activeCount <= 1) {
        setFailure("At least one active page must remain in the document.");
        play("error");
        return curr;
      }
      setFailure(null);
      return curr.map((p) => (p.id === pageId ? { ...p, deleted: !p.deleted } : p));
    });
    play("tap", { emphasis: "subtle" });
  };

  const restoreAllDeleted = () => {
    setWorkingPages((curr) => curr.map((p) => ({ ...p, deleted: false })));
    play("select", { emphasis: "subtle" });
  };

  const resetPageEdits = () => {
    setWorkingPages((curr) =>
      [...curr]
        .sort((a, b) => a.originalPageIndex - b.originalPageIndex)
        .map((p) => ({ ...p, rotationDelta: 0, deleted: false })),
    );
    setUnsplitPageIds(new Set());
    play("close", { emphasis: "subtle" });
  };

  const nudgeActivePage = (activeIdx: number, direction: -1 | 1) => {
    const activeIds = activePages.map((p) => p.id);
    const targetIdx = activeIdx + direction;
    if (targetIdx < 0 || targetIdx >= activeIds.length) return;
    const fromId = activeIds[activeIdx];
    const toId = activeIds[targetIdx];
    setWorkingPages((curr) => {
      const fromFull = curr.findIndex((p) => p.id === fromId);
      const toFull = curr.findIndex((p) => p.id === toId);
      if (fromFull === -1 || toFull === -1) return curr;
      return moveItem(curr, fromFull, toFull);
    });
    play("select", { emphasis: "subtle", direction: direction < 0 ? "back" : "forward" });
  };

  // Desktop drag-and-drop reordering on the page grid
  useEffect(() => {
    const onPointerMove = (event: PointerEvent) => {
      const activeId = draggingPageIdRef.current;
      if (!activeId) return;
      const el = document.elementFromPoint(event.clientX, event.clientY);
      const card = el?.closest<HTMLElement>("[data-split-page-id]");
      const targetId = card?.dataset.splitPageId;
      if (!targetId || targetId === activeId) return;

      const curr = workingPagesRef.current;
      const fromIdx = curr.findIndex((p) => p.id === activeId);
      const toIdx = curr.findIndex((p) => p.id === targetId);
      if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return;
      setWorkingPages(moveItem(curr, fromIdx, toIdx));
      play("select", { emphasis: "subtle", volume: 0.25 });
    };

    const stopDrag = () => {
      if (draggingPageIdRef.current) {
        draggingPageIdRef.current = null;
        setDraggingPageId(null);
      }
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", stopDrag);
    window.addEventListener("pointercancel", stopDrag);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", stopDrag);
      window.removeEventListener("pointercancel", stopDrag);
    };
  }, []);

  // Bookmark / Section combined list
  const availableSections = useMemo(() => {
    const baseList =
      sectionSource === "bookmark"
        ? sections.bookmarks.filter((b) => (bookmarkDepth === 1 ? b.level === 1 : true))
        : sections.detectedHeadings;
    return [...baseList, ...customSections].sort((a, b) => a.pageNumber - b.pageNumber);
  }, [sectionSource, sections, bookmarkDepth, customSections]);

  // Live plan computation for non-filesize modes
  const livePlan = useMemo<{ plans: SplitChunkPlan[]; error: string | null }>(() => {
    if (activePages.length === 0) return { plans: [], error: null };

    if (mode === "ranges") {
      return buildRangeChunks(activePages, rangeRows, baseName, combineRanges);
    }
    if (mode === "extract") {
      return buildExtractChunks(
        activePages,
        {
          mode: extractMode,
          selectedIds: selectedExtractIds,
          outputStyle: extractOutputStyle,
        },
        baseName,
      );
    }
    if (mode === "interval") {
      return buildIntervalChunks(activePages, intervalCount, baseName);
    }
    if (mode === "bookmarks") {
      const chosen = availableSections.filter((s) => selectedSectionIds.has(s.id));
      return buildSectionChunks(activePages, chosen, baseName, includeFrontMatter);
    }
    if (mode === "layout") {
      return buildLayoutSplitChunks(
        activePages,
        {
          direction: layoutDirection,
          splitRatio,
          readingOrder,
          skipPortraitPages,
          outputMode: layoutOutputMode,
          unsplitPageIds,
        },
        baseName,
      );
    }
    return { plans: [], error: null };
  }, [
    activePages,
    mode,
    rangeRows,
    baseName,
    combineRanges,
    extractMode,
    selectedExtractIds,
    extractOutputStyle,
    intervalCount,
    availableSections,
    customSections,
    selectedSectionIds,
    includeFrontMatter,
    layoutDirection,
    splitRatio,
    readingOrder,
    skipPortraitPages,
    layoutOutputMode,
    unsplitPageIds,
  ]);

  // Sync typed extract spec -> selectedExtractIds
  const applyExtractSpecInput = (value: string) => {
    setExtractSpecInput(value);
    if (!value.trim()) {
      setSelectedExtractIds(new Set());
      return;
    }
    const parsed = parseOrderedPageSpec(value, activePages.length);
    if (!parsed.error) {
      setSelectedExtractIds(new Set(parsed.indices.map((i) => activePages[i].id)));
    }
  };

  const toggleExtractPage = (pageId: string) => {
    setSelectedExtractIds((prev) => {
      const next = new Set(prev);
      if (next.has(pageId)) next.delete(pageId);
      else next.add(pageId);
      const positions = activePages
        .map((p, idx) => (next.has(p.id) ? idx + 1 : null))
        .filter((n): n is number => n !== null);
      setExtractSpecInput(positions.join(", "));
      return next;
    });
    play("select", { emphasis: "subtle" });
  };

  const addRangeChunk = () => {
    // Suggest the next remaining range automatically for convenience.
    let nextStart = 1;
    const lastRow = rangeRows[rangeRows.length - 1];
    if (lastRow) {
      const parsed = parseOrderedPageSpec(lastRow.spec, activePages.length);
      if (!parsed.error && parsed.indices.length > 0) {
        const lastPos = Math.max(...parsed.indices) + 1;
        if (lastPos < activePages.length) nextStart = lastPos + 1;
      }
    }
    const nextEnd = activePages.length;
    setRangeRows((curr) => [
      ...curr,
      {
        id: crypto.randomUUID(),
        label: `Part ${curr.length + 1}`,
        spec: nextStart <= nextEnd ? `${nextStart}-${nextEnd}` : `${activePages.length}`,
      },
    ]);
    play("select", { emphasis: "subtle" });
  };

  const addCustomSectionMarker = () => {
    const pageNum = Number(customSectionPage);
    if (!Number.isInteger(pageNum) || pageNum < 1 || pageNum > workingPages.length) {
      setFailure(`Enter a valid page number between 1 and ${workingPages.length}.`);
      return;
    }
    setFailure(null);
    const id = `custom-${crypto.randomUUID()}`;
    const title = customSectionTitle.trim() || `Section at p.${pageNum}`;
    setCustomSections((curr) => [...curr, { id, title, pageNumber: pageNum, level: 1, source: "heading" }]);
    setSelectedSectionIds((prev) => new Set(prev).add(id));
    setCustomSectionPage("");
    setCustomSectionTitle("");
    play("select", { emphasis: "subtle" });
  };

  const runSplit = async () => {
    if (!file || activePages.length === 0) return;
    setFailure(null);

    try {
      let generated: SplitOutputFile[];
      if (mode === "filesize") {
        const maxBytes = Math.round(maxSizeMb * 1024 * 1024);
        setSplittingProgress({ done: 0, total: activePages.length, label: "Measuring chunks…" });
        generated = await splitPdfByFileSize(
          file.bytes,
          activePages,
          maxBytes,
          baseName,
          (done, total) =>
            setSplittingProgress({
              done,
              total,
              label: `Packing ${done} of ${total} pages under ${maxSizeMb} MB…`,
            }),
        );
      } else {
        if (livePlan.error) {
          setFailure(livePlan.error);
          play("error");
          return;
        }
        if (livePlan.plans.length === 0) {
          setFailure("Configure at least one output chunk before splitting.");
          play("error");
          return;
        }
        setSplittingProgress({
          done: 0,
          total: livePlan.plans.length,
          label: `Splitting into ${livePlan.plans.length} PDF${livePlan.plans.length === 1 ? "" : "s"}…`,
        });
        generated = await executeSplitPlans(file.bytes, livePlan.plans, (done, total) =>
          setSplittingProgress({
            done,
            total,
            label: `Creating PDF ${done} of ${total}…`,
          }),
        );
      }

      setOutputs(generated);
      play("success", { emphasis: "subtle" });

      if (isMobileViewport()) {
        setMobileConfigOpen(false);
        setMobileResultsOpen(true);
      } else {
        window.requestAnimationFrame(() => {
          resultsAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
      }
    } catch (err) {
      setFailure(err instanceof Error ? err.message : "Could not split this PDF.");
      play("error");
    } finally {
      setSplittingProgress(null);
    }
  };

  const handleDownloadOne = (output: SplitOutputFile) => {
    downloadBytes(output.bytes, output.fileName);
    play("success", { emphasis: "subtle" });
  };

  const handleDownloadAllZip = async () => {
    if (outputs.length === 0) return;
    setZipping(true);
    setFailure(null);
    try {
      const zipped = await zipSplitOutputs(outputs);
      downloadBlob(
        new Blob([zipped as BlobPart], { type: "application/zip" }),
        `${baseName}-split.zip`,
      );
      play("success", { emphasis: "subtle" });
    } catch {
      setFailure("Could not bundle the split PDFs into a ZIP archive.");
      play("error");
    } finally {
      setZipping(false);
    }
  };

  // Shared configuration UI (used both in Desktop sticky sidebar and inside MobileFullScreenDrawer)
  const renderModeConfig = () => {
    if (mode === "ranges") {
      return (
        <div className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              Enter page numbers or ranges (e.g. <span className="font-mono">1-5</span>,{" "}
              <span className="font-mono">6-12</span>).
            </p>
          </div>

          <div className="space-y-2">
            {rangeRows.map((row, idx) => {
              const parsed = parseOrderedPageSpec(row.spec, activePages.length);
              return (
                <div
                  key={row.id}
                  className="rounded-xl border border-border/80 bg-secondary/20 p-2.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Input
                      aria-label={`Chunk ${idx + 1} name`}
                      value={row.label}
                      onChange={(e) =>
                        setRangeRows((curr) =>
                          curr.map((item) =>
                            item.id === row.id ? { ...item, label: e.target.value } : item,
                          ),
                        )
                      }
                      placeholder={`Part ${idx + 1}`}
                      className="h-8 text-xs font-semibold"
                    />
                    <span className="shrink-0 rounded-full bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
                      {parsed.error ? "Invalid" : `${parsed.indices.length} p`}
                    </span>
                    {rangeRows.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Remove chunk ${idx + 1}`}
                        onClick={() =>
                          setRangeRows((curr) => curr.filter((item) => item.id !== row.id))
                        }
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-rose-500/15 hover:text-rose-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <Input
                    aria-label={`Chunk ${idx + 1} page range`}
                    value={row.spec}
                    onChange={(e) =>
                      setRangeRows((curr) =>
                        curr.map((item) =>
                          item.id === row.id ? { ...item, spec: e.target.value } : item,
                        ),
                      )
                    }
                    placeholder="1-5, 8"
                    className="h-9 font-mono text-xs"
                  />
                  {parsed.error && (
                    <p className="text-[11px] text-destructive">{parsed.error}</p>
                  )}
                </div>
              );
            })}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addRangeChunk}
            className="w-full rounded-xl"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add another range chunk
          </Button>

          <label className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-card px-3 py-2.5 text-xs">
            <span className="font-medium text-foreground">Combine all ranges into 1 PDF</span>
            <Switch checked={combineRanges} onCheckedChange={setCombineRanges} />
          </label>
        </div>
      );
    }

    if (mode === "extract") {
      return (
        <div className="space-y-3.5">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-secondary/40 p-1">
            <button
              type="button"
              onClick={() => setExtractMode("all-separate")}
              className={cn(
                "rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors",
                extractMode === "all-separate"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground",
              )}
            >
              Every Page ({activePages.length})
            </button>
            <button
              type="button"
              onClick={() => setExtractMode("selected")}
              className={cn(
                "rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors",
                extractMode === "selected"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground",
              )}
            >
              Pick Pages ({selectedExtractIds.size})
            </button>
          </div>

          {extractMode === "all-separate" ? (
            <p className="rounded-xl border border-border/70 bg-secondary/20 p-3 text-xs leading-relaxed text-muted-foreground">
              Turns every active page into its own standalone PDF ({activePages.length} PDF
              {activePages.length === 1 ? "" : "s"} total), ready to preview or download as a ZIP.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="extract-pages-input" className="text-xs">
                  Pages to extract (or tap thumbnails)
                </Label>
                <Input
                  id="extract-pages-input"
                  value={extractSpecInput}
                  onChange={(e) => applyExtractSpecInput(e.target.value)}
                  placeholder="e.g. 1, 3, 5-8"
                  className="h-9 font-mono text-xs"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 rounded-lg px-2.5 text-[11px]"
                  onClick={() => {
                    setSelectedExtractIds(new Set(activePages.map((p) => p.id)));
                    setExtractSpecInput(`1-${activePages.length}`);
                  }}
                >
                  All
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 rounded-lg px-2.5 text-[11px]"
                  onClick={() => {
                    const odd = activePages.filter((_, i) => i % 2 === 0);
                    setSelectedExtractIds(new Set(odd.map((p) => p.id)));
                    setExtractSpecInput(odd.map((_, i) => i * 2 + 1).join(", "));
                  }}
                >
                  Odd
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 rounded-lg px-2.5 text-[11px]"
                  onClick={() => {
                    const even = activePages.filter((_, i) => i % 2 === 1);
                    setSelectedExtractIds(new Set(even.map((p) => p.id)));
                    setExtractSpecInput(even.map((_, i) => i * 2 + 2).join(", "));
                  }}
                >
                  Even
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 rounded-lg px-2.5 text-[11px]"
                  onClick={() => {
                    setSelectedExtractIds(new Set());
                    setExtractSpecInput("");
                  }}
                >
                  Clear
                </Button>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Output format</Label>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-secondary/40 p-1">
                  <button
                    type="button"
                    onClick={() => setExtractOutputStyle("combined")}
                    className={cn(
                      "rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors",
                      extractOutputStyle === "combined"
                        ? "bg-card text-foreground shadow-2xs"
                        : "text-muted-foreground",
                    )}
                  >
                    1 Combined PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setExtractOutputStyle("separate")}
                    className={cn(
                      "rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors",
                      extractOutputStyle === "separate"
                        ? "bg-card text-foreground shadow-2xs"
                        : "text-muted-foreground",
                    )}
                  >
                    Separate PDFs
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      );
    }

    if (mode === "interval") {
      const outputCount = Math.ceil(activePages.length / Math.max(1, intervalCount));
      return (
        <div className="space-y-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="split-interval-input" className="text-xs">
              Split every N pages
            </Label>
            <Input
              id="split-interval-input"
              type="number"
              min={1}
              max={Math.max(1, activePages.length)}
              value={intervalCount}
              onChange={(e) => setIntervalCount(Math.max(1, Number(e.target.value) || 1))}
              className="h-10 font-mono text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {INTERVAL_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setIntervalCount(preset)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                  intervalCount === preset
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                Every {preset} page{preset === 1 ? "" : "s"}
              </button>
            ))}
          </div>

          <p className="rounded-xl border border-border/70 bg-secondary/20 p-3 text-xs text-muted-foreground tabular-nums">
            Creates <strong className="text-foreground">{outputCount}</strong> PDF
            {outputCount === 1 ? "" : "s"} across {activePages.length} active page
            {activePages.length === 1 ? "" : "s"}.
          </p>
        </div>
      );
    }

    if (mode === "filesize") {
      return (
        <div className="space-y-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="split-max-mb" className="text-xs">
              Maximum size per PDF (MB)
            </Label>
            <Input
              id="split-max-mb"
              type="number"
              min={0.1}
              step={0.5}
              value={maxSizeMb}
              onChange={(e) => setMaxSizeMb(Math.max(0.1, Number(e.target.value) || 1))}
              className="h-10 font-mono text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {SIZE_PRESETS_MB.map((mb) => (
              <button
                key={mb}
                type="button"
                onClick={() => setMaxSizeMb(mb)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                  maxSizeMb === mb
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                {mb} MB
              </button>
            ))}
          </div>

          <p className="rounded-xl border border-border/70 bg-secondary/20 p-3 text-xs leading-relaxed text-muted-foreground">
            Packs as many consecutive pages as fit under{" "}
            <strong className="text-foreground">{maxSizeMb} MB</strong> per file — handy for strict
            email or portal limits. Source file is {file ? formatBytes(file.size) : ""}.
          </p>
        </div>
      );
    }

    if (mode === "bookmarks") {
      const hasBookmarks = sections.bookmarks.length > 0;
      const hasHeadings = sections.detectedHeadings.length > 0;
      const hasLevel2 = sections.bookmarks.some((b) => b.level === 2);

      return (
        <div className="space-y-3.5">
          {sectionsLoading ? (
            <div className="flex items-center gap-2 rounded-xl border border-border bg-secondary/20 p-3 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
              Scanning PDF outline &amp; headings…
            </div>
          ) : (
            <>
              {(hasBookmarks || hasHeadings) && (
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-secondary/40 p-1">
                  <button
                    type="button"
                    disabled={!hasBookmarks}
                    onClick={() => setSectionSource("bookmark")}
                    className={cn(
                      "rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors disabled:opacity-40",
                      sectionSource === "bookmark"
                        ? "bg-card text-foreground shadow-2xs"
                        : "text-muted-foreground",
                    )}
                  >
                    Bookmarks ({sections.bookmarks.length})
                  </button>
                  <button
                    type="button"
                    disabled={!hasHeadings}
                    onClick={() => setSectionSource("heading")}
                    className={cn(
                      "rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors disabled:opacity-40",
                      sectionSource === "heading"
                        ? "bg-card text-foreground shadow-2xs"
                        : "text-muted-foreground",
                    )}
                  >
                    Text Headings ({sections.detectedHeadings.length})
                  </button>
                </div>
              )}

              {sectionSource === "bookmark" && hasLevel2 && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-card px-3 py-2 text-xs">
                  <span className="font-medium">Include sub-bookmarks (Level 2)</span>
                  <Switch
                    checked={bookmarkDepth === 2}
                    onCheckedChange={(checked) => {
                      const nextDepth = checked ? 2 : 1;
                      setBookmarkDepth(nextDepth);
                      setSelectedSectionIds(
                        new Set(
                          sections.bookmarks
                            .filter((b) => (nextDepth === 1 ? b.level === 1 : true))
                            .map((b) => b.id),
                        ),
                      );
                    }}
                  />
                </div>
              )}

              {availableSections.length > 0 ? (
                <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                  {availableSections.map((item) => {
                    const checked = selectedSectionIds.has(item.id);
                    return (
                      <label
                        key={item.id}
                        className={cn(
                          "flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition-colors",
                          checked
                            ? "border-primary/40 bg-primary/5"
                            : "border-border/70 bg-card",
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedSectionIds((prev) => {
                                const next = new Set(prev);
                                if (next.has(item.id)) next.delete(item.id);
                                else next.add(item.id);
                                return next;
                              })
                            }
                            className="h-3.5 w-3.5 rounded accent-primary"
                          />
                          <span
                            className={cn(
                              "truncate font-medium",
                              item.level === 2 && "pl-2 text-muted-foreground",
                            )}
                          >
                            {item.title}
                          </span>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
                          p.{item.pageNumber}
                        </span>
                      </label>
                    );
                  })}
                </div>
              ) : (
                <p className="rounded-xl border border-border/70 bg-secondary/20 p-3 text-xs leading-relaxed text-muted-foreground">
                  No embedded bookmarks or chapter headings were detected in this PDF. Add custom
                  section start pages below to split by chapter.
                </p>
              )}

              {/* Add custom section split marker */}
              <div className="rounded-xl border border-border/70 bg-secondary/15 p-2.5 space-y-2">
                <p className="text-[11px] font-semibold text-muted-foreground">
                  Add manual section start
                </p>
                <div className="flex gap-1.5">
                  <Input
                    type="number"
                    min={1}
                    max={workingPages.length}
                    placeholder="Page #"
                    value={customSectionPage}
                    onChange={(e) => setCustomSectionPage(e.target.value)}
                    className="h-8 w-20 text-xs font-mono"
                  />
                  <Input
                    placeholder="Section title"
                    value={customSectionTitle}
                    onChange={(e) => setCustomSectionTitle(e.target.value)}
                    className="h-8 flex-1 text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={addCustomSectionMarker}
                    className="h-8 px-2.5 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              <label className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-card px-3 py-2.5 text-xs">
                <span className="font-medium">Include pages before first section</span>
                <Switch
                  checked={includeFrontMatter}
                  onCheckedChange={setIncludeFrontMatter}
                />
              </label>
            </>
          )}
        </div>
      );
    }

    // Mode 6: Layout / Split Down the Middle (Two-Page Book Scans)
    return (
      <div className="space-y-3.5">
        <div className="space-y-1.5">
          <Label className="text-xs">Split Direction</Label>
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-secondary/40 p-1">
            <button
              type="button"
              onClick={() => setLayoutDirection("vertical")}
              className={cn(
                "inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-colors",
                layoutDirection === "vertical"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground",
              )}
            >
              <Columns2 className="h-3.5 w-3.5" />
              Left | Right
            </button>
            <button
              type="button"
              onClick={() => setLayoutDirection("horizontal")}
              className={cn(
                "inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-colors",
                layoutDirection === "horizontal"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground",
              )}
            >
              <Rows2 className="h-3.5 w-3.5" />
              Top / Bottom
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="split-gutter-slider" className="text-xs">
              Cut line position{" "}
              <span className="font-mono tabular-nums">{Math.round(splitRatio * 100)}%</span>
            </Label>
            {splitRatio !== 0.5 && (
              <button
                type="button"
                onClick={() => setSplitRatio(0.5)}
                className="text-[11px] font-semibold text-primary hover:underline"
              >
                Center 50%
              </button>
            )}
          </div>
          <input
            id="split-gutter-slider"
            type="range"
            min={0.25}
            max={0.75}
            step={0.01}
            value={splitRatio}
            onChange={(e) => setSplitRatio(Number(e.target.value))}
            className="w-full accent-primary"
          />
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs">Reading Order</Label>
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-secondary/40 p-1">
            <button
              type="button"
              onClick={() => setReadingOrder("ltr")}
              className={cn(
                "rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors",
                readingOrder === "ltr"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground",
              )}
            >
              {layoutDirection === "vertical" ? "Left → Right" : "Top → Bottom"}
            </button>
            <button
              type="button"
              onClick={() => setReadingOrder("rtl")}
              className={cn(
                "rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors",
                readingOrder === "rtl"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground",
              )}
            >
              {layoutDirection === "vertical" ? "Right → Left (RTL)" : "Bottom → Top"}
            </button>
          </div>
        </div>

        {layoutDirection === "vertical" && (
          <label className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-card px-3 py-2.5 text-xs">
            <span className="font-medium">Skip single portrait pages</span>
            <Switch checked={skipPortraitPages} onCheckedChange={setSkipPortraitPages} />
          </label>
        )}

        <div className="space-y-1.5">
          <Label className="text-xs">Save split pages as</Label>
          <div className="grid grid-cols-1 gap-1.5">
            {(
              [
                { id: "combined", label: "One combined book PDF (recommended)" },
                { id: "separate-pages", label: "Separate PDF for every half-page" },
                { id: "separate-spreads", label: "One 2-page PDF per original spread" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLayoutOutputMode(opt.id)}
                className={cn(
                  "flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors",
                  layoutOutputMode === opt.id
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border/70 bg-card text-foreground hover:bg-secondary/30",
                )}
              >
                <span>{opt.label}</span>
                {layoutOutputMode === opt.id && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>
            ))}
          </div>
        </div>

        <p className="text-[11px] text-muted-foreground">
          Tip: Click any page thumbnail to exclude/include it from middle splitting.
        </p>
      </div>
    );
  };

  // Shared Page Cleanup & Editing Grid (Desktop inline + Mobile dedicated drawer)
  const renderPageCleanupGrid = (compactMobile = false) => {
    return (
      <div className="space-y-3">
        {/* Toolbar row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">
              {activePages.length} active page{activePages.length === 1 ? "" : "s"}
            </span>
            {deletedPages.length > 0 && (
              <button
                type="button"
                onClick={restoreAllDeleted}
                className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 hover:bg-amber-500/25"
              >
                <Undo2 className="h-3 w-3" />
                Restore {deletedPages.length} deleted
              </button>
            )}
            {hasPageEdits && (
              <button
                type="button"
                onClick={resetPageEdits}
                className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary hover:bg-primary/15"
              >
                <RotateCcw className="h-3 w-3" />
                Reset edits
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 rounded-lg px-2.5 text-[11px]"
              onClick={() => rotateAllActive(90)}
            >
              <RotateCw className="h-3 w-3" />
              Rotate all 90°
            </Button>
          </div>
        </div>

        {/* Pages Grid */}
        <div
          className={cn(
            "grid gap-3",
            compactMobile ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3 md:grid-cols-3 xl:grid-cols-4",
          )}
        >
          {activePages.map((page, idx) => {
            const pos = idx + 1;
            const effective = getEffectivePageSize(page);
            const isExtractPick = mode === "extract" && extractMode === "selected";
            const isSelectedExtract = selectedExtractIds.has(page.id);
            const isPortrait = effective.width <= effective.height * 1.02;
            const willMiddleSplit =
              mode === "layout" &&
              !unsplitPageIds.has(page.id) &&
              !(skipPortraitPages && layoutDirection === "vertical" && isPortrait);
            const isDragging = draggingPageId === page.id;

            return (
              <div
                key={page.id}
                data-split-page-id={page.id}
                className={cn(
                  "group relative flex flex-col overflow-hidden rounded-2xl border bg-card shadow-2xs transition-all",
                  isDragging
                    ? "z-20 scale-[1.03] border-primary ring-2 ring-primary/30 shadow-lg"
                    : isExtractPick && isSelectedExtract
                      ? "border-primary ring-2 ring-primary/25"
                      : "border-border/80 hover:border-primary/40",
                )}
              >
                {/* Top Page Header Bar */}
                <div className="flex items-center justify-between gap-1 border-b border-border/50 bg-secondary/35 px-2 py-1">
                  <button
                    type="button"
                    aria-label={`Drag page ${pos}`}
                    onPointerDown={(e) => {
                      if (!compactMobile) {
                        e.preventDefault();
                        draggingPageIdRef.current = page.id;
                        setDraggingPageId(page.id);
                      }
                    }}
                    className={cn(
                      "inline-flex items-center gap-1 text-[11px] font-bold text-foreground tabular-nums",
                      !compactMobile && "cursor-grab touch-none active:cursor-grabbing",
                    )}
                  >
                    <span>#{pos}</span>
                    {page.originalPageNumber !== pos && (
                      <span className="font-normal text-[10px] text-muted-foreground">
                        (p.{page.originalPageNumber})
                      </span>
                    )}
                  </button>

                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      aria-label={`Rotate page ${pos} clockwise`}
                      onClick={() => rotatePage(page.id, 90)}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
                    >
                      <RotateCw className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete page ${pos}`}
                      onClick={() => toggleDeletePage(page.id)}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-rose-500/15 hover:text-rose-600"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                {/* Thumbnail Canvas with Interactive Click + Cut Line Overlay */}
                <button
                  type="button"
                  onClick={() => {
                    if (isExtractPick) {
                      toggleExtractPage(page.id);
                    } else if (mode === "layout") {
                      setUnsplitPageIds((prev) => {
                        const next = new Set(prev);
                        if (next.has(page.id)) next.delete(page.id);
                        else next.add(page.id);
                        return next;
                      });
                      play("select", { emphasis: "subtle" });
                    }
                  }}
                  className={cn(
                    "relative flex aspect-[3/4] w-full items-center justify-center overflow-hidden bg-white p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    (isExtractPick || mode === "layout") && "cursor-pointer",
                  )}
                >
                  {thumbnails[page.originalPageNumber] ? (
                    <img
                      src={thumbnails[page.originalPageNumber]}
                      alt={`Page ${pos}`}
                      draggable={false}
                      style={{
                        transform:
                          page.rotationDelta !== 0
                            ? `rotate(${page.rotationDelta}deg)`
                            : undefined,
                      }}
                      className="max-h-full max-w-full select-none object-contain transition-transform duration-200"
                    />
                  ) : (
                    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground/60" />
                  )}

                  {/* Selected check badge in Extract Pick Mode */}
                  {isExtractPick && (
                    <span
                      className={cn(
                        "absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full border text-xs font-bold shadow-xs transition-colors",
                        isSelectedExtract
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background/90 text-transparent",
                      )}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  )}

                  {/* Live Split Line Overlay in Layout (Middle Split) Mode */}
                  {mode === "layout" && willMiddleSplit && (
                    <>
                      {layoutDirection === "vertical" ? (
                        <div
                          className="pointer-events-none absolute inset-y-1 border-l-2 border-dashed border-primary shadow-[0_0_0_1px_rgba(255,255,255,0.8)]"
                          style={{ left: `${Math.round(splitRatio * 100)}%` }}
                        />
                      ) : (
                        <div
                          className="pointer-events-none absolute inset-x-1 border-t-2 border-dashed border-primary shadow-[0_0_0_1px_rgba(255,255,255,0.8)]"
                          style={{ top: `${Math.round(splitRatio * 100)}%` }}
                        />
                      )}
                      <span className="pointer-events-none absolute bottom-1.5 left-1.5 rounded-md bg-primary/90 px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">
                        {layoutDirection === "vertical"
                          ? readingOrder === "ltr"
                            ? "L → R"
                            : "R → L"
                          : readingOrder === "ltr"
                            ? "T → B"
                            : "B → T"}
                      </span>
                    </>
                  )}
                  {mode === "layout" && !willMiddleSplit && (
                    <span className="pointer-events-none absolute bottom-1.5 left-1.5 rounded-md bg-slate-800/80 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      Kept whole
                    </span>
                  )}
                </button>

                {/* Bottom Reorder Arrows */}
                <div className="flex items-center justify-between border-t border-border/50 bg-card px-2 py-1 text-[10px] text-muted-foreground">
                  <span className="tabular-nums">
                    {page.rotationDelta !== 0 ? `${page.rotationDelta}°` : `${Math.round(effective.width)}×${Math.round(effective.height)}`}
                  </span>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      aria-label={`Move page ${pos} earlier`}
                      disabled={idx === 0}
                      onClick={() => nudgeActivePage(idx, -1)}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-border/60 text-muted-foreground hover:text-foreground disabled:opacity-30"
                    >
                      <ArrowLeft className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move page ${pos} later`}
                      disabled={idx === activePages.length - 1}
                      onClick={() => nudgeActivePage(idx, 1)}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-border/60 text-muted-foreground hover:text-foreground disabled:opacity-30"
                    >
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  if (!file) {
    return (
      <div className="space-y-4">
        <FileDropzone
          label="Drop a PDF here, or click to choose"
          onAccept={(files) => void handleAcceptFile(files)}
        />
        <div className="grid gap-2.5 sm:grid-cols-3">
          <div className="rounded-xl border border-border/70 bg-card p-3.5 text-xs">
            <p className="font-semibold text-foreground">Ranges, Extract &amp; Interval</p>
            <p className="mt-1 text-muted-foreground">
              Split by custom chunks (1–5, 6–12), burst every page, or split every N pages.
            </p>
          </div>
          <div className="rounded-xl border border-border/70 bg-card p-3.5 text-xs">
            <p className="font-semibold text-foreground">Size Limit &amp; Bookmarks</p>
            <p className="mt-1 text-muted-foreground">
              Keep every part under a MB cap or split automatically at chapters &amp; headings.
            </p>
          </div>
          <div className="rounded-xl border border-border/70 bg-card p-3.5 text-xs">
            <p className="font-semibold text-foreground">Cleanup &amp; Middle Split</p>
            <p className="mt-1 text-muted-foreground">
              Reorder, rotate, or delete pages—or slice two-page book scans down the middle.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const activeModeMeta = SPLIT_MODES.find((m) => m.id === mode) ?? SPLIT_MODES[0];

  const primarySplitButtonLabel = splittingProgress
    ? splittingProgress.label
    : mode === "filesize"
      ? `Split under ${maxSizeMb} MB`
      : `Split PDF (${livePlan.plans.length} ${livePlan.plans.length === 1 ? "PDF" : "PDFs"})`;

  return (
    <div className="space-y-5">
      {/* Shared Top File Toolbar */}
      <PanelToolbar
        summary={
          <div className="min-w-0 space-y-0.5">
            <p className="truncate text-sm font-semibold text-foreground">{file.name}</p>
            <p className="text-xs text-muted-foreground tabular-nums" aria-live="polite">
              {loadingPdf
                ? "Inspecting PDF pages…"
                : renderProgress
                  ? `Rendering thumbnails (${renderProgress.done}/${renderProgress.total}) · ${formatBytes(file.size)}`
                  : `${formatBytes(file.size)} · ${activePages.length} active page${activePages.length === 1 ? "" : "s"}${
                      deletedPages.length > 0 ? ` (${deletedPages.length} deleted)` : ""
                    }`}
            </p>
          </div>
        }
        secondaryActions={
          <>
            <FileDropzone
              compact
              label="Change PDF"
              onAccept={(files) => void handleAcceptFile(files)}
            />
            {outputs.length > 1 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={zipping || splittingProgress !== null}
                onClick={() => void handleDownloadAllZip()}
              >
                {zipping ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <FileArchive className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                ZIP ({outputs.length})
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="sm:border-transparent sm:bg-transparent sm:shadow-none sm:hover:bg-secondary/50"
              onClick={clearAll}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </Button>
          </>
        }
        primaryAction={
          <Button
            type="button"
            size="sm"
            className="hidden md:inline-flex h-9"
            disabled={loadingPdf || activePages.length === 0 || splittingProgress !== null}
            onClick={() => void runSplit()}
          >
            {splittingProgress ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Scissors className="h-4 w-4" aria-hidden="true" />
            )}
            {primarySplitButtonLabel}
          </Button>
        }
      />

      {failure && (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
          {failure}
        </p>
      )}

      {/* ==================== MOBILE NATIVE MULTI-STEP FLOW ==================== */}
      <div className="space-y-4 md:hidden">
        {/* Step 1 Quick Link: Page Cleanup & Editing */}
        <button
          type="button"
          onClick={() => {
            setMobileCleanupOpen(true);
            play("open", { emphasis: "subtle" });
          }}
          disabled={loadingPdf || workingPages.length === 0}
          className="flex w-full items-center justify-between gap-3 rounded-2xl border border-border/80 bg-card px-4 py-3 text-left shadow-xs transition-colors active:bg-secondary/40"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">
                Clean &amp; Edit Pages
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {hasPageEdits
                  ? `${activePages.length} active · ${deletedPages.length} deleted · Edits applied`
                  : `Reorder, rotate, or delete from ${workingPages.length} pages`}
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-secondary px-3 py-1 text-xs font-bold text-primary">
            Edit
          </span>
        </button>

        {/* Quick Jump back to generated outputs if already split */}
        {outputs.length > 0 && (
          <div className="space-y-3 overflow-hidden rounded-2xl border border-primary/30 bg-primary/5 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold text-primary">
                  <Sparkles className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                  {outputs.length} Split PDF{outputs.length === 1 ? "" : "s"} Ready
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Swipe cards below or open full-screen results
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                className="h-8 rounded-full px-3 text-xs"
                onClick={() => setMobileResultsOpen(true)}
              >
                <Eye className="h-3.5 w-3.5" />
                View All
              </Button>
            </div>

            <SplitResultsSection
              outputs={outputs}
              thumbnails={thumbnails}
              onPreview={(id) => setPreviewOutputId(id)}
              onDownloadOne={handleDownloadOne}
              onDownloadAllZip={() => void handleDownloadAllZip()}
              zipping={zipping}
            />
          </div>
        )}

        {/* Step 2: Native App-Store-style Split Method Picker */}
        <MobileOptionList
          heading="Step 2 · Choose Split Method"
          options={MOBILE_MODE_OPTIONS}
          ctaLabel="Configure"
          onSelect={(selectedMode) => {
            setMode(selectedMode);
            setFailure(null);
            setMobileConfigOpen(true);
            play("open", { emphasis: "subtle" });
          }}
        />
      </div>

      {/* ==================== DESKTOP WORKSPACE ==================== */}
      <div className="hidden md:block space-y-6">
        {/* Mode Switcher Tabs */}
        <div
          role="tablist"
          aria-label="PDF split methods"
          className="grid grid-cols-3 lg:grid-cols-6 gap-2"
        >
          {SPLIT_MODES.map((item) => {
            const Icon = item.icon;
            const selected = mode === item.id;
            return (
              <button
                key={item.id}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => {
                  setMode(item.id);
                  setFailure(null);
                  play("select", { emphasis: "subtle" });
                }}
                className={cn(
                  "flex flex-col items-start gap-1.5 rounded-xl border p-3 text-left transition-all",
                  selected
                    ? "border-primary bg-primary/8 shadow-xs ring-1 ring-primary/20"
                    : "border-border bg-card hover:border-primary/40 hover:bg-secondary/20",
                )}
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      selected ? "text-primary" : "text-muted-foreground",
                    )}
                    aria-hidden="true"
                  />
                  {item.badge && (
                    <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                      {item.badge}
                    </span>
                  )}
                </div>
                <span className="text-xs font-bold text-foreground">{item.shortTitle}</span>
              </button>
            );
          })}
        </div>

        {/* 12-Col Split Workspace: Page Cleanup Grid (Left) + Mode Settings (Right) */}
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          <div className="lg:col-span-8 rounded-2xl border border-border bg-card p-4">
            {loadingPdf ? (
              <div className="flex min-h-64 flex-col items-center justify-center gap-2 text-muted-foreground">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <p className="text-sm">Inspecting pages…</p>
              </div>
            ) : (
              renderPageCleanupGrid(false)
            )}
          </div>

          <aside className="rounded-2xl border border-border bg-card p-4 lg:sticky lg:top-4 lg:col-span-4 space-y-4">
            <div className="border-b border-border/60 pb-3">
              <h3 className="text-sm font-bold text-foreground">{activeModeMeta.title}</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">{activeModeMeta.description}</p>
            </div>

            {renderModeConfig()}

            {/* Live Planned Chunks Preview (for deterministic modes) */}
            {mode !== "filesize" && livePlan.plans.length > 0 && (
              <div className="space-y-1.5 rounded-xl border border-border/70 bg-secondary/20 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Output Preview ({livePlan.plans.length} file
                  {livePlan.plans.length === 1 ? "" : "s"})
                </p>
                <ul className="max-h-36 space-y-1 overflow-y-auto text-xs">
                  {livePlan.plans.slice(0, 20).map((plan) => (
                    <li
                      key={plan.id}
                      className="flex items-center justify-between gap-2 text-muted-foreground"
                    >
                      <span className="truncate font-medium text-foreground">{plan.fileName}</span>
                      <span className="shrink-0 tabular-nums">{plan.rangeLabel}</span>
                    </li>
                  ))}
                  {livePlan.plans.length > 20 && (
                    <li className="text-[11px] italic text-muted-foreground">
                      + {livePlan.plans.length - 20} more files…
                    </li>
                  )}
                </ul>
              </div>
            )}

            <Button
              type="button"
              className="h-10 w-full rounded-xl"
              disabled={loadingPdf || activePages.length === 0 || splittingProgress !== null}
              onClick={() => void runSplit()}
            >
              {splittingProgress ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Scissors className="h-4 w-4" aria-hidden="true" />
              )}
              {primarySplitButtonLabel}
            </Button>
          </aside>
        </div>

        {/* Desktop Generated Split Results & Previews */}
        {outputs.length > 0 && (
          <div ref={resultsAnchorRef} className="rounded-2xl border border-border bg-card p-5">
            <SplitResultsSection
              outputs={outputs}
              thumbnails={thumbnails}
              onPreview={(id) => setPreviewOutputId(id)}
              onDownloadOne={handleDownloadOne}
              onDownloadAllZip={() => void handleDownloadAllZip()}
              zipping={zipping}
            />
          </div>
        )}
      </div>

      {/* ==================== MOBILE STEP DRAWERS ==================== */}
      {/* Mobile Page Cleanup Drawer */}
      <MobileFullScreenDrawer
        open={mobileCleanupOpen}
        onClose={() => setMobileCleanupOpen(false)}
        title="Clean & Edit Pages"
        backLabel="Back"
        footer={
          <Button
            type="button"
            className="h-11 w-full rounded-2xl"
            onClick={() => setMobileCleanupOpen(false)}
          >
            Done ({activePages.length} active page{activePages.length === 1 ? "" : "s"})
          </Button>
        }
      >
        {renderPageCleanupGrid(true)}
      </MobileFullScreenDrawer>

      {/* Mobile Configure Selected Split Method Drawer */}
      <MobileFullScreenDrawer
        open={mobileConfigOpen}
        onClose={() => setMobileConfigOpen(false)}
        title={activeModeMeta.title}
        backLabel="Methods"
        footer={
          <Button
            type="button"
            className="h-11 w-full rounded-2xl"
            disabled={loadingPdf || activePages.length === 0 || splittingProgress !== null}
            onClick={() => void runSplit()}
          >
            {splittingProgress ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Scissors className="h-4 w-4" aria-hidden="true" />
            )}
            {primarySplitButtonLabel}
          </Button>
        }
      >
        <div className="space-y-4">
          {failure && (
            <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {failure}
            </p>
          )}
          <div className="rounded-2xl border border-border/80 bg-card p-3.5">
            {renderModeConfig()}
          </div>

          {/* Interactive thumbnail preview inside Mobile Drawer for Extract Pick or Middle Split */}
          {(mode === "layout" || (mode === "extract" && extractMode === "selected")) && (
            <div className="rounded-2xl border border-border/80 bg-card p-3.5 space-y-2">
              <p className="text-xs font-bold text-foreground">
                {mode === "layout"
                  ? "Live Cut-Line Preview (tap a page to toggle)"
                  : "Tap pages to include or exclude"}
              </p>
              {renderPageCleanupGrid(true)}
            </div>
          )}
        </div>
      </MobileFullScreenDrawer>

      {/* Mobile Split Results Drawer (Horizontal Scroll Carousel + Bulk ZIP) */}
      <MobileFullScreenDrawer
        open={mobileResultsOpen}
        onClose={() => setMobileResultsOpen(false)}
        title={`Split Results (${outputs.length})`}
        backLabel="Methods"
        footer={
          outputs.length > 1 ? (
            <Button
              type="button"
              className="h-11 w-full rounded-2xl"
              disabled={zipping}
              onClick={() => void handleDownloadAllZip()}
            >
              {zipping ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <FileArchive className="h-4 w-4" aria-hidden="true" />
              )}
              Download All as ZIP ({outputs.length} PDFs)
            </Button>
          ) : outputs[0] ? (
            <Button
              type="button"
              className="h-11 w-full rounded-2xl"
              onClick={() => handleDownloadOne(outputs[0])}
            >
              Download {outputs[0].fileName}
            </Button>
          ) : null
        }
      >
        <SplitResultsSection
          outputs={outputs}
          thumbnails={thumbnails}
          onPreview={(id) => setPreviewOutputId(id)}
          onDownloadOne={handleDownloadOne}
          onDownloadAllZip={() => void handleDownloadAllZip()}
          zipping={zipping}
          forceMobileCarousel
        />
      </MobileFullScreenDrawer>

      {/* Full-Screen / Modal Actual Split PDF Page Preview */}
      <PdfSplitPreviewModal
        open={previewOutputId !== null}
        outputs={outputs}
        activeId={previewOutputId}
        onSelectId={(id) => setPreviewOutputId(id)}
        onDownloadOne={handleDownloadOne}
        onDownloadAllZip={outputs.length > 1 ? () => void handleDownloadAllZip() : undefined}
        zipping={zipping}
        onClose={() => {
          setPreviewOutputId(null);
          play("close", { emphasis: "subtle" });
        }}
      />
    </div>
  );
}
