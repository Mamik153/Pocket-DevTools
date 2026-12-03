import { describe, expect, it } from "vitest";
import { PDFDocument, degrees } from "@cantoo/pdf-lib";
import { unzipSync } from "fflate";
import {
  buildExtractChunks,
  buildIntervalChunks,
  buildLayoutSplitChunks,
  buildRangeChunks,
  buildSectionChunks,
  executeSplitPlans,
  formatPageListLabel,
  getEffectivePageSize,
  inspectPdfPages,
  mapVisualRectToPdfBox,
  parseOrderedPageSpec,
  sanitizeFileSlug,
  splitPdfByFileSize,
  zipSplitOutputs,
  type WorkingPdfPage,
} from "@/lib/pdfSplit";

const makePdf = async (
  pages: Array<{ width: number; height: number; rotation?: 0 | 90 | 180 | 270; text?: string }>,
): Promise<Uint8Array> => {
  const doc = await PDFDocument.create();
  for (const spec of pages) {
    const page = doc.addPage([spec.width, spec.height]);
    if (spec.rotation) {
      page.setRotation(degrees(spec.rotation));
    }
    if (spec.text) {
      page.drawText(spec.text, { x: 20, y: spec.height - 40, size: 14 });
    }
  }
  return doc.save();
};

const makeWorkingPages = (count: number, width = 600, height = 800): WorkingPdfPage[] =>
  Array.from({ length: count }, (_, idx) => ({
    id: `p-${idx + 1}`,
    originalPageIndex: idx,
    originalPageNumber: idx + 1,
    rotationDelta: 0,
    deleted: false,
    width,
    height,
    baseRotation: 0,
  }));

describe("parseOrderedPageSpec", () => {
  it("parses ranges, singles, and reverse ranges in order", () => {
    expect(parseOrderedPageSpec("1-3, 5, 8-6", 10)).toEqual({
      indices: [0, 1, 2, 4, 7, 6, 5],
      error: null,
    });
  });

  it("rejects out-of-range pages with a clear message", () => {
    const res = parseOrderedPageSpec("1-5, 13", 12);
    expect(res.error).toContain("13");
    expect(res.indices).toEqual([]);
  });

  it("rejects malformed tokens", () => {
    const res = parseOrderedPageSpec("1-3, foo", 12);
    expect(res.error).toContain("foo");
  });
});

describe("sanitizeFileSlug & formatPageListLabel", () => {
  it("sanitizes chapter titles into clean filenames", () => {
    expect(sanitizeFileSlug("Chapter 1: Getting Started!")).toBe("chapter-1-getting-started");
  });

  it("formats contiguous and discontiguous page numbers", () => {
    expect(formatPageListLabel([1, 2, 3, 5, 7, 8])).toBe("Pages 1–3, 5, 7–8");
    expect(formatPageListLabel([4])).toBe("Page 4");
  });
});

describe("buildRangeChunks", () => {
  it("builds separate range chunks", () => {
    const pages = makeWorkingPages(12);
    const { plans, error } = buildRangeChunks(
      pages,
      [
        { id: "r1", label: "Intro", spec: "1-5" },
        { id: "r2", label: "Body", spec: "6-12" },
      ],
      "report",
    );
    expect(error).toBeNull();
    expect(plans).toHaveLength(2);
    expect(plans[0].fileName).toBe("report-intro.pdf");
    expect(plans[0].pages.map((p) => p.originalPageNumber)).toEqual([1, 2, 3, 4, 5]);
    expect(plans[1].pages.map((p) => p.originalPageNumber)).toEqual([6, 7, 8, 9, 10, 11, 12]);
  });

  it("supports combining custom ranges into one PDF", () => {
    const pages = makeWorkingPages(8);
    const { plans, error } = buildRangeChunks(
      pages,
      [
        { id: "r1", spec: "1-2" },
        { id: "r2", spec: "7-8" },
      ],
      "doc",
      true,
    );
    expect(error).toBeNull();
    expect(plans).toHaveLength(1);
    expect(plans[0].pages.map((p) => p.originalPageNumber)).toEqual([1, 2, 7, 8]);
  });
});

describe("buildExtractChunks", () => {
  it("bursts every page into its own PDF", () => {
    const pages = makeWorkingPages(12);
    const { plans, error } = buildExtractChunks(pages, { mode: "all-separate" }, "deck");
    expect(error).toBeNull();
    expect(plans).toHaveLength(12);
    expect(plans[0].fileName).toBe("deck-page-01.pdf");
    expect(plans[11].fileName).toBe("deck-page-12.pdf");
  });

  it("extracts selected pages into a single PDF", () => {
    const pages = makeWorkingPages(6);
    const { plans, error } = buildExtractChunks(
      pages,
      {
        mode: "selected",
        selectedIds: new Set(["p-2", "p-5"]),
        outputStyle: "combined",
      },
      "notes",
    );
    expect(error).toBeNull();
    expect(plans).toHaveLength(1);
    expect(plans[0].pages.map((p) => p.originalPageNumber)).toEqual([2, 5]);
  });
});

describe("buildIntervalChunks", () => {
  it("splits every N pages with remainder chunk", () => {
    const pages = makeWorkingPages(5);
    const { plans, error } = buildIntervalChunks(pages, 2, "manual");
    expect(error).toBeNull();
    expect(plans.map((p) => p.pages.length)).toEqual([2, 2, 1]);
    expect(plans[0].rangeLabel).toBe("Pages 1–2");
    expect(plans[2].rangeLabel).toBe("Page 5");
  });
});

describe("buildSectionChunks", () => {
  it("splits at bookmarks and optionally preserves front matter", () => {
    const pages = makeWorkingPages(10);
    const { plans, error } = buildSectionChunks(
      pages,
      [
        { id: "s1", title: "Chapter 1: Basics", pageNumber: 3 },
        { id: "s2", title: "Chapter 2: Advanced", pageNumber: 7 },
      ],
      "book",
      true,
    );
    expect(error).toBeNull();
    expect(plans).toHaveLength(3);
    expect(plans[0].label).toBe("Front Matter");
    expect(plans[0].pages.map((p) => p.originalPageNumber)).toEqual([1, 2]);
    expect(plans[1].label).toBe("Chapter 1: Basics");
    expect(plans[1].pages.map((p) => p.originalPageNumber)).toEqual([3, 4, 5, 6]);
    expect(plans[2].label).toBe("Chapter 2: Advanced");
    expect(plans[2].pages.map((p) => p.originalPageNumber)).toEqual([7, 8, 9, 10]);
  });

  it("can exclude front matter and handle deleted/reordered active pages", () => {
    const pages = makeWorkingPages(6).filter((p) => p.originalPageNumber !== 4);
    const { plans, error } = buildSectionChunks(
      pages,
      [
        { id: "s1", title: "Part A", pageNumber: 2 },
        { id: "s2", title: "Part B", pageNumber: 4 }, // Page 4 deleted -> starts at next active page (5)
      ],
      "doc",
      false,
    );
    expect(error).toBeNull();
    expect(plans).toHaveLength(2);
    expect(plans[0].pages.map((p) => p.originalPageNumber)).toEqual([2, 3]);
    expect(plans[1].pages.map((p) => p.originalPageNumber)).toEqual([5, 6]);
  });
});

describe("buildLayoutSplitChunks & mapVisualRectToPdfBox", () => {
  it("supports RTL order, horizontal split, and separate outputs", () => {
    const pages = makeWorkingPages(2, 1000, 700);
    const rtlSeparate = buildLayoutSplitChunks(
      pages,
      {
        direction: "vertical",
        splitRatio: 0.5,
        readingOrder: "rtl",
        skipPortraitPages: false,
        outputMode: "separate-pages",
      },
      "manga",
    );
    expect(rtlSeparate.error).toBeNull();
    expect(rtlSeparate.plans).toHaveLength(4);
    expect(rtlSeparate.plans[0].pages[0].half).toBe("right");
    expect(rtlSeparate.plans[1].pages[0].half).toBe("left");

    const horizSpreads = buildLayoutSplitChunks(
      pages,
      {
        direction: "horizontal",
        splitRatio: 0.5,
        readingOrder: "ltr",
        skipPortraitPages: false,
        outputMode: "separate-spreads",
      },
      "slides",
    );
    expect(horizSpreads.plans).toHaveLength(2);
    expect(horizSpreads.plans[0].pages.map((p) => p.half)).toEqual(["top", "bottom"]);
  });
  it("splits landscape pages down the middle while optionally skipping portrait covers", () => {
    const pages: WorkingPdfPage[] = [
      { id: "p-1", originalPageIndex: 0, originalPageNumber: 1, rotationDelta: 0, deleted: false, width: 600, height: 800, baseRotation: 0 },
      { id: "p-2", originalPageIndex: 1, originalPageNumber: 2, rotationDelta: 0, deleted: false, width: 1200, height: 800, baseRotation: 0 },
    ];
    const { plans, error } = buildLayoutSplitChunks(
      pages,
      {
        direction: "vertical",
        splitRatio: 0.5,
        readingOrder: "ltr",
        skipPortraitPages: true,
        outputMode: "combined",
      },
      "bookscan",
    );
    expect(error).toBeNull();
    expect(plans).toHaveLength(1);
    expect(plans[0].pages).toHaveLength(3);
    expect(plans[0].pages[0].half).toBeUndefined();
    expect(plans[0].pages[1].half).toBe("left");
    expect(plans[0].pages[2].half).toBe("right");
  });

  it("maps visual crop boxes accurately across 0, 90, 180, and 270 degree rotations", () => {
    const box = { x: 0, y: 0, width: 800, height: 1200 };
    // At 90deg CW, visual width=1200, visual height=800; visual left half (vx:0..0.5) is unrotated bottom (y:0..600).
    const rot90Left = mapVisualRectToPdfBox(box, 90, 0, 0.5, 0, 1);
    expect(rot90Left).toEqual({ x: 0, y: 0, width: 800, height: 600 });

    const rot180Left = mapVisualRectToPdfBox({ x: 0, y: 0, width: 1000, height: 500 }, 180, 0, 0.4, 0, 1);
    expect(Math.round(rot180Left.x)).toBe(600);
    expect(Math.round(rot180Left.width)).toBe(400);

    const rot270Left = mapVisualRectToPdfBox(box, 270, 0, 0.5, 0, 1);
    expect(rot270Left).toEqual({ x: 0, y: 600, width: 800, height: 600 });
  });
});

describe("executeSplitPlans (pdf-lib integration)", () => {
  it("splits ranges, applies rotation, and produces valid PDFs", async () => {
    const sourceBytes = await makePdf([
      { width: 200, height: 300 },
      { width: 400, height: 500 },
      { width: 600, height: 700 },
    ]);
    const working = await inspectPdfPages(sourceBytes);
    expect(working).toHaveLength(3);

    // Delete page 2, rotate page 1 by 90 deg, reorder [page 3, page 1]
    const edited: WorkingPdfPage[] = [
      working[2],
      { ...working[0], rotationDelta: 90 },
    ];
    const { plans } = buildExtractChunks(edited, { mode: "all-separate" }, "edited");
    const outputs = await executeSplitPlans(sourceBytes, plans);

    expect(outputs).toHaveLength(2);

    const doc0 = await PDFDocument.load(outputs[0].bytes);
    expect(Math.round(doc0.getPage(0).getWidth())).toBe(600);
    expect(doc0.getPage(0).getRotation().angle).toBe(0);

    const doc1 = await PDFDocument.load(outputs[1].bytes);
    expect(Math.round(doc1.getPage(0).getWidth())).toBe(200);
    expect(doc1.getPage(0).getRotation().angle).toBe(90);

    const zipped = await zipSplitOutputs(outputs);
    const unzipped = unzipSync(zipped);
    expect(Object.keys(unzipped)).toEqual(["edited-page-01.pdf", "edited-page-02.pdf"]);

    outputs.forEach((o) => URL.revokeObjectURL(o.url));
  });

  it("splits two-page spreads down the middle including rotated pages", async () => {
    const sourceBytes = await makePdf([
      { width: 1000, height: 700, rotation: 0 },
      { width: 700, height: 1000, rotation: 90 }, // Visually 1000x700 landscape!
    ]);
    const working = await inspectPdfPages(sourceBytes);
    expect(getEffectivePageSize(working[1]).width).toBe(1000);
    expect(getEffectivePageSize(working[1]).height).toBe(700);

    const { plans } = buildLayoutSplitChunks(
      working,
      {
        direction: "vertical",
        splitRatio: 0.4,
        readingOrder: "ltr",
        skipPortraitPages: true,
        outputMode: "combined",
      },
      "spreads",
    );

    const outputs = await executeSplitPlans(sourceBytes, plans);
    expect(outputs).toHaveLength(1);

    const outDoc = await PDFDocument.load(outputs[0].bytes);
    expect(outDoc.getPageCount()).toBe(4);

    // Page 0 (left 40% of unrotated 1000x700)
    expect(Math.round(outDoc.getPage(0).getCropBox().width)).toBe(400);
    expect(Math.round(outDoc.getPage(0).getCropBox().height)).toBe(700);
    // Page 1 (right 60% of unrotated 1000x700)
    expect(Math.round(outDoc.getPage(1).getCropBox().width)).toBe(600);
    expect(Math.round(outDoc.getPage(1).getCropBox().height)).toBe(700);

    // Page 2 (left 40% of 90deg-rotated page -> unrotated height becomes 400)
    const p2Box = outDoc.getPage(2).getCropBox();
    expect(outDoc.getPage(2).getRotation().angle).toBe(90);
    expect(Math.round(p2Box.height)).toBe(400);
    expect(Math.round(p2Box.width)).toBe(700);

    // Page 3 (right 60% of 90deg-rotated page -> unrotated height becomes 600)
    const p3Box = outDoc.getPage(3).getCropBox();
    expect(Math.round(p3Box.height)).toBe(600);

    outputs.forEach((o) => URL.revokeObjectURL(o.url));
  });
});

describe("splitPdfByFileSize", () => {
  it("groups pages into chunks staying under target byte limit", async () => {
    const sourceBytes = await makePdf(
      Array.from({ length: 16 }, (_, idx) => ({
        width: 500,
        height: 700,
        text: `Page ${idx + 1} `.repeat(320),
      })),
    );
    const working = await inspectPdfPages(sourceBytes);
    const singleProbe = await executeSplitPlans(sourceBytes, [
      { id: "probe", label: "Probe", fileName: "probe.pdf", rangeLabel: "Page 1", pages: [{ originalPageIndex: 0, originalPageNumber: 1, rotationDelta: 0 }] },
    ]);
    const onePageSize = singleProbe[0].bytes.length;
    URL.revokeObjectURL(singleProbe[0].url);

    // Pick a limit large enough for multiple pages per chunk while guaranteeing >1 output file.
    const maxBytes = Math.max(4 * 1024, onePageSize + 900, Math.floor(sourceBytes.length * 0.45));
    const outputs = await splitPdfByFileSize(sourceBytes, working, maxBytes, "sized");

    expect(outputs.length).toBeGreaterThan(1);
    const totalPagesOut = outputs.reduce((sum, item) => sum + item.pageCount, 0);
    expect(totalPagesOut).toBe(16);
    for (const out of outputs) {
      if (!out.exceedsLimit) {
        expect(out.bytes.length).toBeLessThanOrEqual(maxBytes);
      }
      URL.revokeObjectURL(out.url);
    }
  });

  it("flags single pages that exceed the limit instead of failing", async () => {
    const doc = await PDFDocument.create();
    const p1 = doc.addPage([500, 700]);
    for (let i = 0; i < 320; i += 1) {
      // Unique non-repeating numbers so Flate compression keeps page 1 > 4 KB.
      p1.drawText(`Row-${i}-${(i * 7919) % 104729}-${(i * 65537).toString(36)}`, {
        x: 10 + (i % 5) * 90,
        y: 680 - Math.floor(i / 5) * 10,
        size: 8,
      });
    }
    doc.addPage([500, 700]).drawText("Light", { x: 20, y: 650, size: 12 });
    const sourceBytes = await doc.save();

    const working = await inspectPdfPages(sourceBytes);
    const outputs = await splitPdfByFileSize(sourceBytes, working, 4 * 1024, "tiny-limit");
    expect(outputs).toHaveLength(2);
    expect(outputs[0].exceedsLimit).toBe(true);
    expect(outputs[1].exceedsLimit).toBe(false);
    outputs.forEach((o) => URL.revokeObjectURL(o.url));
  });
});
