/**
 * Client-side PDF splitting, page cleanup (reorder/rotate/delete),
 * bookmark & heading detection, file-size chunking, and two-page spread
 * middle-splitting. All processing stays strictly in the browser.
 */

import { loadPdfLib, zipFiles } from "@/lib/pdf";

export type SplitMode =
  | "ranges"
  | "extract"
  | "interval"
  | "filesize"
  | "bookmarks"
  | "layout";

export type SplitHalf = "left" | "right" | "top" | "bottom";
export type LayoutSplitDirection = "vertical" | "horizontal";
export type LayoutReadingOrder = "ltr" | "rtl";

export interface SplitPageSpec {
  /** 0-based page index in the original source PDF. */
  originalPageIndex: number;
  /** 1-based page number in the original source PDF. */
  originalPageNumber: number;
  /** Additional clockwise rotation in degrees applied by the user. */
  rotationDelta: 0 | 90 | 180 | 270;
  /** Optional crop region for middle / spread splitting. */
  half?: SplitHalf;
  /** Split line ratio (0.2..0.8, default 0.5) when `half` is set. */
  splitRatio?: number;
}

export interface WorkingPdfPage {
  id: string;
  originalPageIndex: number;
  originalPageNumber: number;
  rotationDelta: 0 | 90 | 180 | 270;
  deleted: boolean;
  /** Unrotated source page width in PDF points. */
  width: number;
  /** Unrotated source page height in PDF points. */
  height: number;
  /** Intrinsic PDF rotation in degrees (0, 90, 180, 270). */
  baseRotation: 0 | 90 | 180 | 270;
}

export interface SplitChunkPlan {
  id: string;
  label: string;
  fileName: string;
  rangeLabel: string;
  pages: SplitPageSpec[];
}

export interface SplitOutputFile {
  id: string;
  label: string;
  fileName: string;
  rangeLabel: string;
  pageCount: number;
  bytes: Uint8Array;
  blob: Blob;
  url: string;
  pages: SplitPageSpec[];
  exceedsLimit?: boolean;
}

export interface PdfSectionItem {
  id: string;
  title: string;
  /** 1-based page number in the original PDF where this section begins. */
  pageNumber: number;
  level: 1 | 2;
  source: "bookmark" | "heading";
}

export interface PdfSectionsInspection {
  bookmarks: PdfSectionItem[];
  detectedHeadings: PdfSectionItem[];
}

export const normalizeRotation = (deg: number): 0 | 90 | 180 | 270 => {
  const norm = ((Math.round(deg / 90) * 90) % 360 + 360) % 360;
  if (norm === 90 || norm === 180 || norm === 270) return norm;
  return 0;
};

/** Sanitize a string for safe cross-platform download / ZIP filenames. */
export const sanitizeFileSlug = (raw: string, fallback = "part"): string => {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\-_.\s]+/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[.-]+|[.-]+$/g, "");
  return cleaned.slice(0, 60) || fallback;
};

/** Compute effective visual width & height (in points) for a page including user rotation. */
export const getEffectivePageSize = (
  page: Pick<WorkingPdfPage, "width" | "height" | "baseRotation" | "rotationDelta">,
): { width: number; height: number; totalRotation: 0 | 90 | 180 | 270 } => {
  const totalRotation = normalizeRotation(page.baseRotation + page.rotationDelta);
  const swapped = totalRotation === 90 || totalRotation === 270;
  return {
    width: swapped ? page.height : page.width,
    height: swapped ? page.width : page.height,
    totalRotation,
  };
};

/**
 * Parse a 1-based page specification like "1-5, 8, 10-7" into 0-based indices
 * into the active working pages list, preserving user-specified order.
 */
export const parseOrderedPageSpec = (
  spec: string,
  totalPages: number,
): { indices: number[]; error: string | null } => {
  const trimmed = spec.trim();
  if (!trimmed) {
    return { indices: [], error: "Enter at least one page or range (for example: 1-5)." };
  }
  if (totalPages <= 0) {
    return { indices: [], error: "No active pages remain to split." };
  }

  const indices: number[] = [];
  const parts = trimmed.split(",");

  for (const rawPart of parts) {
    const token = rawPart.trim();
    if (!token) continue;

    const rangeMatch = /^(\d+)\s*-\s*(\d+)$/.exec(token);
    if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      if (start < 1 || end < 1 || start > totalPages || end > totalPages) {
        return {
          indices: [],
          error: `Range "${token}" is outside 1–${totalPages}.`,
        };
      }
      const step = start <= end ? 1 : -1;
      for (let p = start; step > 0 ? p <= end : p >= end; p += step) {
        indices.push(p - 1);
      }
      continue;
    }

    if (/^\d+$/.test(token)) {
      const pageNum = Number(token);
      if (pageNum < 1 || pageNum > totalPages) {
        return {
          indices: [],
          error: `Page ${pageNum} is outside 1–${totalPages}.`,
        };
      }
      indices.push(pageNum - 1);
      continue;
    }

    return {
      indices: [],
      error: `Invalid page syntax "${token}". Use numbers or ranges like 1-5, 8.`,
    };
  }

  if (indices.length === 0) {
    return { indices: [], error: "Enter at least one valid page number." };
  }

  return { indices, error: null };
};

/** Format an ordered list of 1-based positions cleanly, e.g. [1,2,3,5] -> "1–3, 5". */
export const formatPageListLabel = (pageNumbers: readonly number[]): string => {
  if (pageNumbers.length === 0) return "0 pages";
  if (pageNumbers.length === 1) return `Page ${pageNumbers[0]}`;

  const runs: string[] = [];
  let runStart = pageNumbers[0];
  let prev = pageNumbers[0];

  for (let i = 1; i < pageNumbers.length; i += 1) {
    const curr = pageNumbers[i];
    if (curr === prev + 1) {
      prev = curr;
    } else {
      runs.push(runStart === prev ? `${runStart}` : `${runStart}–${prev}`);
      runStart = curr;
      prev = curr;
    }
  }
  runs.push(runStart === prev ? `${runStart}` : `${runStart}–${prev}`);

  const prefix = runs.length === 1 && runs[0].includes("–") ? "Pages " : "Pages ";
  return `${prefix}${runs.join(", ")}`;
};

const toPageSpec = (page: WorkingPdfPage): SplitPageSpec => ({
  originalPageIndex: page.originalPageIndex,
  originalPageNumber: page.originalPageNumber,
  rotationDelta: page.rotationDelta,
});

/** Build custom page-range chunks from user-defined range rows. */
export const buildRangeChunks = (
  activePages: readonly WorkingPdfPage[],
  ranges: ReadonlyArray<{ id: string; label?: string; spec: string }>,
  baseName: string,
  combineIntoOne = false,
): { plans: SplitChunkPlan[]; error: string | null } => {
  if (activePages.length === 0) {
    return { plans: [], error: "No active pages remain to split." };
  }
  if (ranges.length === 0) {
    return { plans: [], error: "Add at least one page range." };
  }

  const padWidth = String(ranges.length).length;
  const resolved: Array<{ label: string; spec: string; pages: SplitPageSpec[]; positions: number[] }> = [];

  for (let idx = 0; idx < ranges.length; idx += 1) {
    const row = ranges[idx];
    const parsed = parseOrderedPageSpec(row.spec, activePages.length);
    if (parsed.error) {
      return {
        plans: [],
        error: `Chunk ${idx + 1}: ${parsed.error}`,
      };
    }
    const pages = parsed.indices.map((i) => toPageSpec(activePages[i]));
    const positions = parsed.indices.map((i) => i + 1);
    const label = row.label?.trim() || `Part ${idx + 1}`;
    resolved.push({ label, spec: row.spec.trim(), pages, positions });
  }

  if (combineIntoOne) {
    const allPages = resolved.flatMap((r) => r.pages);
    const allPositions = resolved.flatMap((r) => r.positions);
    return {
      plans: [
        {
          id: "combined-ranges",
          label: "Extracted Ranges",
          fileName: `${baseName}-extracted.pdf`,
          rangeLabel: formatPageListLabel(allPositions),
          pages: allPages,
        },
      ],
      error: null,
    };
  }

  const plans: SplitChunkPlan[] = resolved.map((entry, idx) => ({
    id: `range-${idx + 1}`,
    label: entry.label,
    fileName: `${baseName}-${sanitizeFileSlug(entry.label, `part-${String(idx + 1).padStart(padWidth, "0")}`)}.pdf`,
    rangeLabel: formatPageListLabel(entry.positions),
    pages: entry.pages,
  }));

  return { plans, error: null };
};

/** Build single-page extraction chunks (burst every page, or extract selected pages). */
export const buildExtractChunks = (
  activePages: readonly WorkingPdfPage[],
  options: {
    mode: "all-separate" | "selected";
    selectedIds?: ReadonlySet<string>;
    outputStyle?: "separate" | "combined";
  },
  baseName: string,
): { plans: SplitChunkPlan[]; error: string | null } => {
  if (activePages.length === 0) {
    return { plans: [], error: "No active pages remain to extract." };
  }

  const targetList =
    options.mode === "all-separate"
      ? activePages.map((p, idx) => ({ page: p, pos: idx + 1 }))
      : activePages
          .map((p, idx) => ({ page: p, pos: idx + 1 }))
          .filter(({ page }) => options.selectedIds?.has(page.id));

  if (targetList.length === 0) {
    return { plans: [], error: "Select at least one page to extract." };
  }

  if (options.mode === "selected" && options.outputStyle === "combined") {
    return {
      plans: [
        {
          id: "extracted-combined",
          label: "Extracted Pages",
          fileName: `${baseName}-extracted.pdf`,
          rangeLabel: formatPageListLabel(targetList.map((item) => item.pos)),
          pages: targetList.map((item) => toPageSpec(item.page)),
        },
      ],
      error: null,
    };
  }

  const padWidth = Math.max(2, String(activePages.length).length);
  const plans: SplitChunkPlan[] = targetList.map(({ page, pos }) => ({
    id: `page-${page.id}`,
    label: `Page ${pos}`,
    fileName: `${baseName}-page-${String(pos).padStart(padWidth, "0")}.pdf`,
    rangeLabel:
      page.originalPageNumber !== pos
        ? `Page ${pos} (orig p.${page.originalPageNumber})`
        : `Page ${pos}`,
    pages: [toPageSpec(page)],
  }));

  return { plans, error: null };
};

/** Build fixed-interval chunks (every N pages). */
export const buildIntervalChunks = (
  activePages: readonly WorkingPdfPage[],
  interval: number,
  baseName: string,
): { plans: SplitChunkPlan[]; error: string | null } => {
  if (activePages.length === 0) {
    return { plans: [], error: "No active pages remain to split." };
  }
  const step = Math.floor(interval);
  if (!Number.isFinite(step) || step < 1) {
    return { plans: [], error: "Pages per file must be at least 1." };
  }

  const totalChunks = Math.ceil(activePages.length / step);
  const padWidth = Math.max(2, String(totalChunks).length);
  const plans: SplitChunkPlan[] = [];

  for (let start = 0; start < activePages.length; start += step) {
    const end = Math.min(start + step, activePages.length);
    const slice = activePages.slice(start, end);
    const partNumber = plans.length + 1;
    const positions = slice.map((_, offset) => start + offset + 1);
    plans.push({
      id: `interval-${partNumber}`,
      label: `Part ${partNumber}`,
      fileName: `${baseName}-part-${String(partNumber).padStart(padWidth, "0")}.pdf`,
      rangeLabel: formatPageListLabel(positions),
      pages: slice.map(toPageSpec),
    });
  }

  return { plans, error: null };
};

/** Build bookmark / heading section chunks from selected 1-based start pages. */
export const buildSectionChunks = (
  activePages: readonly WorkingPdfPage[],
  sections: ReadonlyArray<{ id: string; title: string; pageNumber: number }>,
  baseName: string,
  includeFrontMatter = true,
): { plans: SplitChunkPlan[]; error: string | null } => {
  if (activePages.length === 0) {
    return { plans: [], error: "No active pages remain to split." };
  }
  if (sections.length === 0) {
    return { plans: [], error: "Select at least one bookmark or section start page." };
  }

  // Map original 1-based page numbers to their current active-list indices.
  // Deduplicate by active index so two bookmarks landing on the same active page merge cleanly.
  const pageToActiveIdx = new Map<number, number>();
  activePages.forEach((p, idx) => {
    pageToActiveIdx.set(p.originalPageNumber, idx);
  });

  const sortedMarkers: Array<{ activeStartIdx: number; title: string }> = [];
  const sortedInput = [...sections].sort((a, b) => a.pageNumber - b.pageNumber);

  for (const marker of sortedInput) {
    // Find the first active page >= marker.pageNumber
    let activeStartIdx = pageToActiveIdx.get(marker.pageNumber);
    if (activeStartIdx === undefined) {
      activeStartIdx = activePages.findIndex((p) => p.originalPageNumber >= marker.pageNumber);
    }
    if (activeStartIdx === -1) continue;
    if (sortedMarkers.some((m) => m.activeStartIdx === activeStartIdx)) continue;
    sortedMarkers.push({ activeStartIdx, title: marker.title.trim() || `Section ${sortedMarkers.length + 1}` });
  }

  if (sortedMarkers.length === 0) {
    return { plans: [], error: "None of the selected section start pages are active." };
  }

  const groups: Array<{ title: string; startIdx: number; endIdx: number }> = [];
  if (includeFrontMatter && sortedMarkers[0].activeStartIdx > 0) {
    groups.push({
      title: "Front Matter",
      startIdx: 0,
      endIdx: sortedMarkers[0].activeStartIdx - 1,
    });
  }

  for (let i = 0; i < sortedMarkers.length; i += 1) {
    const startIdx = sortedMarkers[i].activeStartIdx;
    const endIdx =
      i + 1 < sortedMarkers.length ? sortedMarkers[i + 1].activeStartIdx - 1 : activePages.length - 1;
    if (endIdx >= startIdx) {
      groups.push({ title: sortedMarkers[i].title, startIdx, endIdx });
    }
  }

  const padWidth = Math.max(2, String(groups.length).length);
  const plans: SplitChunkPlan[] = groups.map((group, idx) => {
    const slice = activePages.slice(group.startIdx, group.endIdx + 1);
    const positions = slice.map((_, offset) => group.startIdx + offset + 1);
    return {
      id: `section-${idx + 1}`,
      label: group.title,
      fileName: `${String(idx + 1).padStart(padWidth, "0")}-${sanitizeFileSlug(group.title, `section-${idx + 1}`)}.pdf`,
      rangeLabel: formatPageListLabel(positions),
      pages: slice.map(toPageSpec),
    };
  });

  return { plans, error: null };
};

export interface LayoutSplitOptions {
  direction: LayoutSplitDirection;
  /** Cut line position as fraction 0.2..0.8 (0.5 = dead center). */
  splitRatio: number;
  /** Reading order of the two halves. */
  readingOrder: LayoutReadingOrder;
  /** Skip splitting pages whose visual width <= height (e.g. single portrait cover pages). */
  skipPortraitPages: boolean;
  /** Output all split pages as one combined PDF, or individual PDFs per page/spread. */
  outputMode: "combined" | "separate-pages" | "separate-spreads";
  /** Optional explicit set of page IDs to exclude from middle splitting. */
  unsplitPageIds?: ReadonlySet<string>;
}

/** Build two-page spread / down-the-middle split plans. */
export const buildLayoutSplitChunks = (
  activePages: readonly WorkingPdfPage[],
  options: LayoutSplitOptions,
  baseName: string,
): { plans: SplitChunkPlan[]; error: string | null } => {
  if (activePages.length === 0) {
    return { plans: [], error: "No active pages remain to split." };
  }

  const ratio = Math.min(0.8, Math.max(0.2, options.splitRatio));
  const halvesForSpread = (): [SplitHalf, SplitHalf] => {
    if (options.direction === "vertical") {
      return options.readingOrder === "rtl" ? ["right", "left"] : ["left", "right"];
    }
    return options.readingOrder === "rtl" ? ["bottom", "top"] : ["top", "bottom"];
  };
  const [firstHalf, secondHalf] = halvesForSpread();

  const perSpread: Array<{ pos: number; specs: SplitPageSpec[] }> = activePages.map((page, idx) => {
    const pos = idx + 1;
    const effective = getEffectivePageSize(page);
    const isPortrait = effective.width <= effective.height * 1.02;
    const skipThisPage =
      options.unsplitPageIds?.has(page.id) ||
      (options.skipPortraitPages && options.direction === "vertical" && isPortrait);

    if (skipThisPage) {
      return { pos, specs: [toPageSpec(page)] };
    }

    return {
      pos,
      specs: [
        { ...toPageSpec(page), half: firstHalf, splitRatio: ratio },
        { ...toPageSpec(page), half: secondHalf, splitRatio: ratio },
      ],
    };
  });

  if (options.outputMode === "combined") {
    const allSpecs = perSpread.flatMap((entry) => entry.specs);
    return {
      plans: [
        {
          id: "layout-combined",
          label: "Split Pages (Combined)",
          fileName: `${baseName}-split-pages.pdf`,
          rangeLabel: `${allSpecs.length} output page${allSpecs.length === 1 ? "" : "s"} from ${activePages.length} spread${activePages.length === 1 ? "" : "s"}`,
          pages: allSpecs,
        },
      ],
      error: null,
    };
  }

  if (options.outputMode === "separate-spreads") {
    const padWidth = Math.max(2, String(perSpread.length).length);
    return {
      plans: perSpread.map((entry) => ({
        id: `spread-${entry.pos}`,
        label: `Spread ${entry.pos}`,
        fileName: `${baseName}-spread-${String(entry.pos).padStart(padWidth, "0")}.pdf`,
        rangeLabel: `Source p.${entry.pos} (${entry.specs.length} page${entry.specs.length === 1 ? "" : "s"})`,
        pages: entry.specs,
      })),
      error: null,
    };
  }

  const flatSpecs = perSpread.flatMap((entry) => entry.specs);
  const padWidth = Math.max(2, String(flatSpecs.length).length);
  return {
    plans: flatSpecs.map((spec, idx) => ({
      id: `split-half-${idx + 1}`,
      label: `Page ${idx + 1}`,
      fileName: `${baseName}-page-${String(idx + 1).padStart(padWidth, "0")}.pdf`,
      rangeLabel: spec.half
        ? `Orig p.${spec.originalPageNumber} (${spec.half})`
        : `Orig p.${spec.originalPageNumber}`,
      pages: [spec],
    })),
    error: null,
  };
};

/**
 * Convert visual normalized crop bounds [vx0, vx1] x [vy0FromBottom, vy1FromBottom]
 * into unrotated PDF box coordinates given the page's total clockwise rotation.
 */
export const mapVisualRectToPdfBox = (
  box: { x: number; y: number; width: number; height: number },
  totalRotation: 0 | 90 | 180 | 270,
  vx0: number,
  vx1: number,
  vy0: number,
  vy1: number,
): { x: number; y: number; width: number; height: number } => {
  let ux0: number;
  let ux1: number;
  let uy0: number;
  let uy1: number;

  if (totalRotation === 90) {
    ux0 = 1 - vy1;
    ux1 = 1 - vy0;
    uy0 = vx0;
    uy1 = vx1;
  } else if (totalRotation === 180) {
    ux0 = 1 - vx1;
    ux1 = 1 - vx0;
    uy0 = 1 - vy1;
    uy1 = 1 - vy0;
  } else if (totalRotation === 270) {
    ux0 = vy0;
    ux1 = vy1;
    uy0 = 1 - vx1;
    uy1 = 1 - vx0;
  } else {
    ux0 = vx0;
    ux1 = vx1;
    uy0 = vy0;
    uy1 = vy1;
  }

  return {
    x: box.x + ux0 * box.width,
    y: box.y + uy0 * box.height,
    width: Math.max(1, (ux1 - ux0) * box.width),
    height: Math.max(1, (uy1 - uy0) * box.height),
  };
};

const computeHalfCropBox = (
  box: { x: number; y: number; width: number; height: number },
  totalRotation: 0 | 90 | 180 | 270,
  half: SplitHalf,
  ratio: number,
): { x: number; y: number; width: number; height: number } => {
  if (half === "left") return mapVisualRectToPdfBox(box, totalRotation, 0, ratio, 0, 1);
  if (half === "right") return mapVisualRectToPdfBox(box, totalRotation, ratio, 1, 0, 1);
  if (half === "top") return mapVisualRectToPdfBox(box, totalRotation, 0, 1, 1 - ratio, 1);
  return mapVisualRectToPdfBox(box, totalRotation, 0, 1, 0, 1 - ratio);
};

/** Build a single output PDF bytes from a loaded source PDFDocument and page specs. */
const buildPdfFromLoadedDoc = async (
  sourceDoc: Awaited<ReturnType<Awaited<ReturnType<typeof loadPdfLib>>["PDFDocument"]["load"]>>,
  pageSpecs: readonly SplitPageSpec[],
): Promise<Uint8Array> => {
  const { PDFDocument, degrees } = await loadPdfLib();
  const out = await PDFDocument.create();

  const copiedPages = await out.copyPages(
    sourceDoc,
    pageSpecs.map((spec) => spec.originalPageIndex),
  );

  copiedPages.forEach((copied, idx) => {
    const spec = pageSpecs[idx];
    const baseAngle = copied.getRotation().angle;
    const totalRotation = normalizeRotation(baseAngle + spec.rotationDelta);
    if (spec.rotationDelta !== 0) {
      copied.setRotation(degrees(totalRotation));
    }

    if (spec.half) {
      const baseBox = copied.getCropBox();
      const ratio = Math.min(0.8, Math.max(0.2, spec.splitRatio ?? 0.5));
      const cropped = computeHalfCropBox(baseBox, totalRotation, spec.half, ratio);
      copied.setMediaBox(cropped.x, cropped.y, cropped.width, cropped.height);
      copied.setCropBox(cropped.x, cropped.y, cropped.width, cropped.height);
      copied.setTrimBox(cropped.x, cropped.y, cropped.width, cropped.height);
      copied.setBleedBox(cropped.x, cropped.y, cropped.width, cropped.height);
      copied.setArtBox(cropped.x, cropped.y, cropped.width, cropped.height);
    }

    out.addPage(copied);
  });

  return out.save({ useObjectStreams: true, objectsPerTick: 200 });
};

/** Execute a list of split plans and return downloadable PDF outputs with object URLs. */
export const executeSplitPlans = async (
  sourceBytes: Uint8Array,
  plans: readonly SplitChunkPlan[],
  onProgress?: (done: number, total: number) => void,
): Promise<SplitOutputFile[]> => {
  const { PDFDocument } = await loadPdfLib();
  const sourceDoc = await PDFDocument.load(sourceBytes, { updateMetadata: false });
  const outputs: SplitOutputFile[] = [];

  try {
    for (let i = 0; i < plans.length; i += 1) {
      const plan = plans[i];
      const bytes = await buildPdfFromLoadedDoc(sourceDoc, plan.pages);
      const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
      outputs.push({
        id: plan.id,
        label: plan.label,
        fileName: plan.fileName,
        rangeLabel: plan.rangeLabel,
        pageCount: plan.pages.length,
        bytes,
        blob,
        url: URL.createObjectURL(blob),
        pages: plan.pages,
      });
      onProgress?.(i + 1, plans.length);
    }
  } catch (error) {
    outputs.forEach((item) => URL.revokeObjectURL(item.url));
    throw error;
  }

  return outputs;
};

/**
 * Split a PDF into chunks where every output PDF stays at or under `maxBytes`
 * (using binary search per chunk). If a single page alone exceeds `maxBytes`,
 * it is emitted as a 1-page chunk flagged with `exceedsLimit: true`.
 */
export const splitPdfByFileSize = async (
  sourceBytes: Uint8Array,
  activePages: readonly WorkingPdfPage[],
  maxBytes: number,
  baseName: string,
  onProgress?: (done: number, total: number) => void,
): Promise<SplitOutputFile[]> => {
  if (activePages.length === 0) {
    throw new Error("No active pages remain to split.");
  }
  if (!Number.isFinite(maxBytes) || maxBytes < 4 * 1024) {
    throw new Error("Target file size must be at least 4 KB.");
  }

  const { PDFDocument } = await loadPdfLib();
  const sourceDoc = await PDFDocument.load(sourceBytes, { updateMetadata: false });
  const specs = activePages.map(toPageSpec);
  const rawChunks: Array<{ start: number; end: number; bytes: Uint8Array; exceedsLimit: boolean }> = [];

  let cursor = 0;
  try {
    while (cursor < specs.length) {
      const singleBytes = await buildPdfFromLoadedDoc(sourceDoc, [specs[cursor]]);
      if (singleBytes.length > maxBytes) {
        rawChunks.push({
          start: cursor,
          end: cursor,
          bytes: singleBytes,
          exceedsLimit: true,
        });
        cursor += 1;
        onProgress?.(cursor, specs.length);
        continue;
      }

      let bestEnd = cursor;
      let bestBytes = singleBytes;

      if (cursor < specs.length - 1) {
        // Fast path: check if all remaining pages already fit under maxBytes.
        const restBytes = await buildPdfFromLoadedDoc(sourceDoc, specs.slice(cursor));
        if (restBytes.length <= maxBytes) {
          bestEnd = specs.length - 1;
          bestBytes = restBytes;
        } else {
          let low = cursor + 1;
          let high = specs.length - 2;
          while (low <= high) {
            const mid = Math.floor((low + high) / 2);
            const candidate = await buildPdfFromLoadedDoc(sourceDoc, specs.slice(cursor, mid + 1));
            if (candidate.length <= maxBytes) {
              bestEnd = mid;
              bestBytes = candidate;
              low = mid + 1;
            } else {
              high = mid - 1;
            }
          }
        }
      }

      rawChunks.push({
        start: cursor,
        end: bestEnd,
        bytes: bestBytes,
        exceedsLimit: false,
      });
      cursor = bestEnd + 1;
      onProgress?.(cursor, specs.length);
    }

    const padWidth = Math.max(2, String(rawChunks.length).length);
    return rawChunks.map((chunk, idx) => {
      const partNumber = idx + 1;
      const positions = Array.from(
        { length: chunk.end - chunk.start + 1 },
        (_, offset) => chunk.start + offset + 1,
      );
      const blob = new Blob([chunk.bytes as BlobPart], { type: "application/pdf" });
      return {
        id: `size-part-${partNumber}`,
        label: `Part ${partNumber}`,
        fileName: `${baseName}-part-${String(partNumber).padStart(padWidth, "0")}.pdf`,
        rangeLabel: formatPageListLabel(positions),
        pageCount: positions.length,
        bytes: chunk.bytes,
        blob,
        url: URL.createObjectURL(blob),
        pages: specs.slice(chunk.start, chunk.end + 1),
        exceedsLimit: chunk.exceedsLimit,
      };
    });
  } catch (error) {
    // Clean up any blob URLs created only after the loop (none created before return).
    throw error;
  }
};

/** Inspect embedded PDF bookmarks (outlines) and heuristic text chapter headings. */
export const inspectPdfSections = async (bytes: Uint8Array): Promise<PdfSectionsInspection> => {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.mjs",
    import.meta.url,
  ).toString();
  const assetsBase = `${import.meta.env.BASE_URL}pdfjs/`;

  const loadingTask = pdfjs.getDocument({
    data: bytes.slice(),
    cMapUrl: `${assetsBase}cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${assetsBase}standard_fonts/`,
    wasmUrl: `${assetsBase}wasm/`,
  });

  const bookmarks: PdfSectionItem[] = [];
  const detectedHeadings: PdfSectionItem[] = [];

  try {
    const doc = await loadingTask.promise;
    const totalPages = doc.numPages;

    const resolveDestPage = async (dest: string | Array<unknown> | null): Promise<number | null> => {
      if (!dest) return null;
      let resolved: Array<unknown> | null = null;
      if (typeof dest === "string") {
        resolved = await doc.getDestination(dest);
      } else if (Array.isArray(dest)) {
        resolved = dest;
      }
      if (!resolved || resolved.length === 0) return null;
      const ref = resolved[0];
      if (typeof ref === "number") {
        return Math.min(totalPages, Math.max(1, ref + 1));
      }
      if (ref && typeof ref === "object") {
        try {
          const pageIdx = await doc.getPageIndex(ref as Parameters<typeof doc.getPageIndex>[0]);
          return Math.min(totalPages, Math.max(1, pageIdx + 1));
        } catch {
          return null;
        }
      }
      return null;
    };

    const rawOutline = await doc.getOutline();
    if (rawOutline && rawOutline.length > 0) {
      const walk = async (
        items: typeof rawOutline,
        level: 1 | 2,
      ): Promise<void> => {
        for (let i = 0; i < items.length; i += 1) {
          const item = items[i];
          const pageNumber = await resolveDestPage(item.dest);
          const title = item.title?.trim();
          if (pageNumber !== null && title) {
            bookmarks.push({
              id: `bm-${level}-${bookmarks.length + 1}`,
              title,
              pageNumber,
              level,
              source: "bookmark",
            });
          }
          if (level === 1 && Array.isArray(item.items) && item.items.length > 0) {
            await walk(item.items, 2);
          }
        }
      };
      await walk(rawOutline, 1);
    }

    // Also scan text for chapter/section headings (useful when PDFs lack outline bookmarks).
    const maxScanPages = Math.min(totalPages, 120);
    const fontSizes: number[] = [];
    const pageCandidates: Array<{ pageNumber: number; lines: Array<{ text: string; size: number }> }> = [];

    for (let pageNumber = 1; pageNumber <= maxScanPages; pageNumber += 1) {
      const page = await doc.getPage(pageNumber);
      const content = await page.getTextContent();
      const linesByY = new Map<number, { texts: string[]; maxSize: number }>();

      for (const rawItem of content.items) {
        if (!("str" in rawItem) || !rawItem.str.trim()) continue;
        const transform = rawItem.transform;
        const size = Math.abs(transform[0]) || Math.abs(transform[3]) || 12;
        fontSizes.push(size);
        const yBucket = Math.round(transform[5] / 4) * 4;
        const existing = linesByY.get(yBucket);
        if (existing) {
          existing.texts.push(rawItem.str.trim());
          existing.maxSize = Math.max(existing.maxSize, size);
        } else {
          linesByY.set(yBucket, { texts: [rawItem.str.trim()], maxSize: size });
        }
      }

      // Sort top-to-bottom (higher PDF Y first) and examine top lines on page.
      const sortedLines = Array.from(linesByY.entries())
        .sort((a, b) => b[0] - a[0])
        .slice(0, 6)
        .map(([, val]) => ({
          text: val.texts.join(" ").replace(/\s+/g, " ").trim(),
          size: val.maxSize,
        }))
        .filter((line) => line.text.length >= 3 && line.text.length <= 90);

      pageCandidates.push({ pageNumber, lines: sortedLines });
      page.cleanup();
    }

    fontSizes.sort((a, b) => a - b);
    const medianSize = fontSizes.length > 0 ? fontSizes[Math.floor(fontSizes.length / 2)] : 12;

    const explicitHeadingRegex =
      /^(chapter|section|part|unit|module|appendix|lesson)\s+([0-9ivxlcdm]+|[a-z])\b/i;
    const numberedHeadingRegex = /^(\d{1,2}(\.\d{1,2})?)\s+[A-Z][A-Za-z0-9\s:,\-–—]{2,60}$/;

    for (const candidate of pageCandidates) {
      const match =
        candidate.lines.find((line) => explicitHeadingRegex.test(line.text)) ??
        candidate.lines.find((line) => numberedHeadingRegex.test(line.text)) ??
        candidate.lines.find(
          (line) =>
            line.size >= medianSize * 1.38 &&
            !/^\d+$/.test(line.text) &&
            line.text.split(" ").length <= 12,
        );

      if (match) {
        detectedHeadings.push({
          id: `hd-${candidate.pageNumber}`,
          title: match.text,
          pageNumber: candidate.pageNumber,
          level: 1,
          source: "heading",
        });
      }
    }
  } finally {
    await loadingTask.destroy();
  }

  return { bookmarks, detectedHeadings };
};

/** Inspect page metrics (width, height, rotation) for all pages in a PDF. */
export const inspectPdfPages = async (bytes: Uint8Array): Promise<WorkingPdfPage[]> => {
  const { PDFDocument } = await loadPdfLib();
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  if (doc.isEncrypted) {
    throw new Error("LOCKED_PDF");
  }

  return doc.getPages().map((page, index) => {
    const box = page.getCropBox();
    return {
      id: `src-p${index + 1}`,
      originalPageIndex: index,
      originalPageNumber: index + 1,
      rotationDelta: 0,
      deleted: false,
      width: box.width,
      height: box.height,
      baseRotation: normalizeRotation(page.getRotation().angle),
    };
  });
};

/** Bundle multiple SplitOutputFiles into a single ZIP archive. */
export const zipSplitOutputs = async (
  outputs: readonly SplitOutputFile[],
): Promise<Uint8Array> => {
  return zipFiles(
    outputs.map((item) => ({
      name: item.fileName,
      blob: item.blob,
    })),
  );
};
