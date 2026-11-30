import { describe, expect, it } from "vitest";
import { PDFDocument } from "@cantoo/pdf-lib";
import {
  cleanScanRgbaBuffer,
  DEFAULT_TYPESET_OPTIONS,
  sanitizeForWinAnsi,
  typesetTextToPdf,
} from "@/lib/handwritingOcr";

describe("sanitizeForWinAnsi", () => {
  it("replaces curly quotes, dashes, bullets, and unsupported glyphs", () => {
    const raw = "“Hello”—world • item…\u00A0ok";
    const clean = sanitizeForWinAnsi(raw);
    expect(clean).toBe('"Hello"-world * item... ok');
  });
});

describe("cleanScanRgbaBuffer", () => {
  it("whitens off-white paper while preserving dark ink strokes", () => {
    // 32x32 shadowed off-white paper (#b4b4b4) with a dark blue ink stroke in the middle
    const width = 32;
    const height = 32;
    const buf = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < width * height; i += 1) {
      buf[i * 4] = 180;
      buf[i * 4 + 1] = 178;
      buf[i * 4 + 2] = 170;
      buf[i * 4 + 3] = 255;
    }
    const inkPixel = (16 * width + 16) * 4;
    buf[inkPixel] = 20;
    buf[inkPixel + 1] = 35;
    buf[inkPixel + 2] = 120;

    cleanScanRgbaBuffer(buf, width, height, {
      colorMode: "color-clean",
      paperWhitening: 65,
      inkContrast: 60,
      removeNotebookLines: false,
    });

    // Corner paper pixel should become pure white
    expect(buf[0]).toBe(255);
    expect(buf[1]).toBe(255);
    expect(buf[2]).toBe(255);

    // Ink pixel should remain noticeably darker than white
    expect(buf[inkPixel]).toBeLessThan(120);
    expect(buf[inkPixel + 2]).toBeGreaterThan(buf[inkPixel]);
  });

  it("produces pure grayscale in grayscale mode", () => {
    const width = 16;
    const height = 16;
    const buf = new Uint8ClampedArray(width * height * 4).fill(210);
    for (let i = 3; i < buf.length; i += 4) buf[i] = 255;
    const p = (8 * width + 8) * 4;
    buf[p] = 10;
    buf[p + 1] = 40;
    buf[p + 2] = 150;

    cleanScanRgbaBuffer(buf, width, height, {
      colorMode: "grayscale",
      paperWhitening: 60,
      inkContrast: 50,
      removeNotebookLines: false,
    });

    expect(buf[p]).toBe(buf[p + 1]);
    expect(buf[p + 1]).toBe(buf[p + 2]);
  });
});

describe("typesetTextToPdf", () => {
  it("typesets recognized text across multiple pages with title and page numbers", async () => {
    const longParagraph = Array.from({ length: 120 }, () => "Handwritten notes converted cleanly.").join(" ");
    const pdfBytes = await typesetTextToPdf(
      [longParagraph, "Second page content — with “smart” quotes."],
      {
        ...DEFAULT_TYPESET_OPTIONS,
        title: "Physics Lecture 1",
        fontFamily: "serif",
        includePageNumbers: true,
      },
    );

    const doc = await PDFDocument.load(pdfBytes);
    expect(doc.getPageCount()).toBeGreaterThanOrEqual(2);
  });
});
