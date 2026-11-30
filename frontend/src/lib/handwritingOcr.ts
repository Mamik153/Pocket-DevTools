/**
 * Client-side Handwriting-to-PDF engine.
 *
 * Supports two workflows completely inside the browser:
 *  1) Read & Re-typeset: preprocesses handwritten photos/PDFs, runs Tesseract.js
 *     OCR in a Web Worker, lets the user review/edit the extracted text, and
 *     typesets a clean searchable vector PDF using real computer fonts.
 *  2) Clean Up Scan: removes shadows and uneven lighting via local background
 *     estimation, optionally suppresses faint ruled notebook lines, enhances ink
 *     contrast, and exports a crisp multi-page PDF.
 */

import { dpiToScale, loadPdfLib } from "@/lib/pdf";

export type ScanColorMode = "color-clean" | "grayscale" | "bw-ink";

export interface ScanCleanupOptions {
  colorMode: ScanColorMode;
  /** 0..100: higher removes more paper grain / light shadows. */
  paperWhitening: number;
  /** 0..100: higher darkens pen strokes. */
  inkContrast: number;
  /** Attempt to suppress faint light-blue/grey notebook rules. */
  removeNotebookLines: boolean;
}

export const DEFAULT_SCAN_CLEANUP_OPTIONS: ScanCleanupOptions = {
  colorMode: "color-clean",
  paperWhitening: 62,
  inkContrast: 55,
  removeNotebookLines: false,
};

export interface SourcePageInput {
  id: string;
  name: string;
  pageNumber: number;
  rotation: 0 | 90 | 180 | 270;
  blob: Blob;
  url: string;
  width: number;
  height: number;
}

/**
 * Convert uploaded PDFs or image files into normalized page image entries.
 */
export const loadSourcePagesFromFiles = async (
  files: Array<{ name: string; bytes: Uint8Array; isPdf: boolean }>,
  onProgress?: (done: number, total: number) => void,
): Promise<SourcePageInput[]> => {
  const outputs: SourcePageInput[] = [];
  const totalFiles = files.length;

  for (let idx = 0; idx < files.length; idx += 1) {
    const file = files[idx];
    if (file.isPdf) {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        "pdfjs-dist/build/pdf.worker.mjs",
        import.meta.url,
      ).toString();
      const assetsBase = `${import.meta.env.BASE_URL}pdfjs/`;

      const loadingTask = pdfjs.getDocument({
        data: file.bytes.slice(),
        cMapUrl: `${assetsBase}cmaps/`,
        cMapPacked: true,
        standardFontDataUrl: `${assetsBase}standard_fonts/`,
        wasmUrl: `${assetsBase}wasm/`,
      });

      try {
        const doc = await loadingTask.promise;
        const scale = dpiToScale(180);
        for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
          const page = await doc.getPage(pageNumber);
          const viewport = page.getViewport({ scale });
          const canvas = document.createElement("canvas");
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          await page.render({ canvas, viewport }).promise;

          const blob = await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(
              (result) => (result ? resolve(result) : reject(new Error("Could not decode PDF page."))),
              "image/png",
            );
          });
          outputs.push({
            id: crypto.randomUUID(),
            name: `${file.name} (p.${pageNumber})`,
            pageNumber: outputs.length + 1,
            rotation: 0,
            blob,
            url: URL.createObjectURL(blob),
            width: canvas.width,
            height: canvas.height,
          });
          page.cleanup();
          canvas.width = 0;
          canvas.height = 0;
        }
      } finally {
        await loadingTask.destroy();
      }
    } else {
      const rawBlob = new Blob([file.bytes as BlobPart]);
      const bitmap = await createImageBitmap(rawBlob);
      try {
        // Cap ultra-high-res camera shots at 2400px longest side to keep browser memory safe.
        const maxDim = 2400;
        const factor = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
        const w = Math.max(1, Math.round(bitmap.width * factor));
        const h = Math.max(1, Math.round(bitmap.height * factor));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Could not get a 2D canvas context.");
        ctx.drawImage(bitmap, 0, 0, w, h);

        const pngBlob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (result) => (result ? resolve(result) : reject(new Error("Could not decode image."))),
            "image/png",
          );
        });
        canvas.width = 0;
        canvas.height = 0;

        outputs.push({
          id: crypto.randomUUID(),
          name: file.name,
          pageNumber: outputs.length + 1,
          rotation: 0,
          blob: pngBlob,
          url: URL.createObjectURL(pngBlob),
          width: w,
          height: h,
        });
      } finally {
        bitmap.close();
      }
    }
    onProgress?.(idx + 1, totalFiles);
  }

  return outputs;
};

/**
 * Pure pixel-level scan cleanup operating on an RGBA buffer (`Uint8ClampedArray`).
 * Uses a fast 2D summed-area table (integral image) to estimate local paper
 * illumination at each pixel so uneven phone shadows wash out to crisp white.
 */
export const cleanScanRgbaBuffer = (
  data: Uint8ClampedArray,
  width: number,
  height: number,
  options: ScanCleanupOptions,
): void => {
  const count = width * height;
  if (count === 0) return;

  // Build luminance integral image in Float64 for exact local box-mean background.
  const stride = width + 1;
  const integralR = new Float64Array(stride * (height + 1));
  const integralG = new Float64Array(stride * (height + 1));
  const integralB = new Float64Array(stride * (height + 1));

  for (let y = 0; y < height; y += 1) {
    let rowR = 0;
    let rowG = 0;
    let rowB = 0;
    const rowOffset = (y + 1) * stride;
    const prevRowOffset = y * stride;
    for (let x = 0; x < width; x += 1) {
      const idx = (y * width + x) * 4;
      rowR += data[idx];
      rowG += data[idx + 1];
      rowB += data[idx + 2];
      integralR[rowOffset + x + 1] = integralR[prevRowOffset + x + 1] + rowR;
      integralG[rowOffset + x + 1] = integralG[prevRowOffset + x + 1] + rowG;
      integralB[rowOffset + x + 1] = integralB[prevRowOffset + x + 1] + rowB;
    }
  }

  const radius = Math.max(12, Math.round(Math.min(width, height) * 0.045));
  // Paper whitening threshold: higher pushes light-grey paper closer to 255.
  const whiteClip = 248 - (options.paperWhitening / 100) * 48; // ~200..248
  const contrastGain = 1 + (options.inkContrast / 100) * 1.45; // 1.0..2.45

  for (let y = 0; y < height; y += 1) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(height - 1, y + radius);
    const topOff = y0 * stride;
    const botOff = (y1 + 1) * stride;

    for (let x = 0; x < width; x += 1) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(width - 1, x + radius);
      const area = (x1 - x0 + 1) * (y1 - y0 + 1);

      const bgR = Math.max(
        40,
        (integralR[botOff + x1 + 1] - integralR[topOff + x1 + 1] - integralR[botOff + x0] + integralR[topOff + x0]) / area,
      );
      const bgG = Math.max(
        40,
        (integralG[botOff + x1 + 1] - integralG[topOff + x1 + 1] - integralG[botOff + x0] + integralG[topOff + x0]) / area,
      );
      const bgB = Math.max(
        40,
        (integralB[botOff + x1 + 1] - integralB[topOff + x1 + 1] - integralB[botOff + x0] + integralB[topOff + x0]) / area,
      );

      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      // Divide by local background to flatten shadows & tint.
      let nr = Math.min(255, (r / bgR) * 246);
      let ng = Math.min(255, (g / bgG) * 246);
      let nb = Math.min(255, (b / bgB) * 246);

      const lum = 0.299 * nr + 0.587 * ng + 0.114 * nb;

      // Optional faint notebook rule suppression: light pastel/grey lines (high lum, low ink density).
      if (options.removeNotebookLines) {
        const isFaintCyanOrGray =
          lum > 152 &&
          Math.max(nr, ng, nb) - Math.min(nr, ng, nb) < 65 &&
          nr > 125;
        if (isFaintCyanOrGray) {
          nr = 255;
          ng = 255;
          nb = 255;
        }
      }

      if (lum >= whiteClip) {
        data[idx] = 255;
        data[idx + 1] = 255;
        data[idx + 2] = 255;
        data[idx + 3] = 255;
        continue;
      }

      // Stretch remaining ink contrast away from whiteClip.
      const stretch = (v: number) => {
        const norm = v / whiteClip;
        const boosted = Math.pow(Math.max(0, Math.min(1, norm)), contrastGain);
        return Math.round(boosted * 255);
      };

      if (options.colorMode === "bw-ink") {
        const ink = lum < whiteClip * 0.78 ? Math.max(0, stretch(lum) * 0.65) : 255;
        data[idx] = ink;
        data[idx + 1] = ink;
        data[idx + 2] = ink;
      } else if (options.colorMode === "grayscale") {
        const gray = stretch(lum);
        data[idx] = gray;
        data[idx + 1] = gray;
        data[idx + 2] = gray;
      } else {
        data[idx] = stretch(nr);
        data[idx + 1] = stretch(ng);
        data[idx + 2] = stretch(nb);
      }
      data[idx + 3] = 255;
    }
  }
};

/** Render a source page with rotation + scan cleanup into an offscreen canvas. */
export const renderCleanedPageCanvas = async (
  source: Pick<SourcePageInput, "blob" | "rotation">,
  options: ScanCleanupOptions,
): Promise<HTMLCanvasElement> => {
  const bitmap = await createImageBitmap(source.blob);
  try {
    const swap = source.rotation === 90 || source.rotation === 270;
    const width = swap ? bitmap.height : bitmap.width;
    const height = swap ? bitmap.width : bitmap.height;

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not get a 2D canvas context.");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.rotate((source.rotation * Math.PI) / 180);
    ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
    ctx.restore();

    const imageData = ctx.getImageData(0, 0, width, height);
    cleanScanRgbaBuffer(imageData.data, width, height, options);
    ctx.putImageData(imageData, 0, 0);
    return canvas;
  } finally {
    bitmap.close();
  }
};

/** Render cleaned preview blob for UI display. */
export const createCleanedPreviewBlob = async (
  source: Pick<SourcePageInput, "blob" | "rotation">,
  options: ScanCleanupOptions,
): Promise<Blob> => {
  const canvas = await renderCleanedPageCanvas(source, options);
  try {
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => (result ? resolve(result) : reject(new Error("Could not encode cleaned scan."))),
        "image/jpeg",
        0.92,
      );
    });
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
};

/** Export cleaned handwritten scans as a multi-page PDF without OCR re-typesetting. */
export const exportCleanedScansToPdf = async (
  pages: readonly SourcePageInput[],
  options: ScanCleanupOptions,
  onProgress?: (done: number, total: number) => void,
): Promise<Uint8Array> => {
  const { PDFDocument } = await loadPdfLib();
  const out = await PDFDocument.create();

  for (let i = 0; i < pages.length; i += 1) {
    const canvas = await renderCleanedPageCanvas(pages[i], options);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => (result ? resolve(result) : reject(new Error("Could not encode cleaned page."))),
        "image/jpeg",
        0.9,
      );
    });
    const wPt = (canvas.width * 72) / 150;
    const hPt = (canvas.height * 72) / 150;
    canvas.width = 0;
    canvas.height = 0;

    const jpg = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
    const pdfPage = out.addPage([wPt, hPt]);
    pdfPage.drawImage(jpg, { x: 0, y: 0, width: wPt, height: hPt });
    onProgress?.(i + 1, pages.length);
  }

  return out.save({ useObjectStreams: true, objectsPerTick: 200 });
};

export interface OcrPageResult {
  pageNumber: number;
  text: string;
  confidence: number;
}

export interface OcrProgressUpdate {
  pageNumber: number;
  totalPages: number;
  status: string;
  progress: number;
}

/**
 * Run Tesseract.js OCR completely inside a browser Web Worker on cleaned page
 * images. Nothing is uploaded to any server.
 */
export const recognizeHandwritingPages = async (
  pages: readonly SourcePageInput[],
  onProgress?: (update: OcrProgressUpdate) => void,
): Promise<OcrPageResult[]> => {
  const { createWorker } = await import("tesseract.js");
  let activePage = 1;
  const worker = await createWorker("eng", 1, {
    logger: (message) => {
      onProgress?.({
        pageNumber: activePage,
        totalPages: pages.length,
        status: message.status ?? "Recognizing",
        progress: typeof message.progress === "number" ? message.progress : 0,
      });
    },
  });

  const results: OcrPageResult[] = [];
  try {
    for (let i = 0; i < pages.length; i += 1) {
      activePage = i + 1;
      onProgress?.({
        pageNumber: activePage,
        totalPages: pages.length,
        status: "Cleaning page for OCR",
        progress: 0,
      });
      // Preprocess to high-contrast grayscale so ruled lines/shadows don't confuse OCR.
      const canvas = await renderCleanedPageCanvas(pages[i], {
        colorMode: "grayscale",
        paperWhitening: 68,
        inkContrast: 60,
        removeNotebookLines: true,
      });
      try {
        const result = await worker.recognize(canvas);
        results.push({
          pageNumber: activePage,
          text: result.data.text.trim(),
          confidence: Math.round(result.data.confidence ?? 0),
        });
      } finally {
        canvas.width = 0;
        canvas.height = 0;
      }
    }
  } finally {
    await worker.terminate();
  }

  return results;
};

export type TypesetFontFamily = "sans" | "serif" | "mono";
export type TypesetPageSize = "a4" | "letter";

export interface TypesetPdfOptions {
  title?: string;
  fontFamily: TypesetFontFamily;
  fontSizePt: number;
  lineHeight: number;
  marginPt: number;
  pageSize: TypesetPageSize;
  includePageNumbers: boolean;
}

export const DEFAULT_TYPESET_OPTIONS: TypesetPdfOptions = {
  title: "",
  fontFamily: "sans",
  fontSizePt: 11.5,
  lineHeight: 1.5,
  marginPt: 54,
  pageSize: "a4",
  includePageNumbers: true,
};

/**
 * Normalize punctuation & symbols so Standard PDF WinAnsi fonts never throw on
 * curly quotes, dashes, or non-ASCII OCR artifacts.
 */
export const sanitizeForWinAnsi = (input: string): string =>
  input
    .replace(/\r\n/g, "\n")
    .replace(/[\u2018\u2019\u201A]/g, "'")
    .replace(/[\u201C\u201D\u201E]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u2022/g, "*")
    .replace(/\u00A0/g, " ")
    // Replace remaining characters outside basic WinAnsi range (0x20..0xFF) with space/ASCII.
    // eslint-disable-next-line no-control-regex
    .replace(/[^\x09\x0A\x20-\x7E\xA0-\xFF]/g, " ");

/**
 * Re-typeset recognized text into a clean, searchable multi-page vector PDF
 * using real computer fonts (Helvetica / Times Roman / Courier).
 */
export const typesetTextToPdf = async (
  pageTexts: readonly string[],
  options: TypesetPdfOptions,
): Promise<Uint8Array> => {
  const { PDFDocument, StandardFonts, rgb } = await loadPdfLib();
  const doc = await PDFDocument.create();

  const fontPair: Record<TypesetFontFamily, [keyof typeof StandardFonts, keyof typeof StandardFonts]> = {
    sans: ["Helvetica", "HelveticaBold"],
    serif: ["TimesRoman", "TimesRomanBold"],
    mono: ["Courier", "CourierBold"],
  };
  const bodyFont = await doc.embedFont(StandardFonts[fontPair[options.fontFamily][0]]);
  const boldFont = await doc.embedFont(StandardFonts[fontPair[options.fontFamily][1]]);

  const dims =
    options.pageSize === "letter"
      ? { width: 612, height: 792 }
      : { width: 595.28, height: 841.89 };

  const maxLineWidth = dims.width - options.marginPt * 2;
  const lineAdvance = options.fontSizePt * options.lineHeight;

  const wrapParagraph = (text: string, fontSize: number, font: typeof bodyFont): string[] => {
    const clean = sanitizeForWinAnsi(text);
    const lines: string[] = [];
    for (const para of clean.split("\n")) {
      if (!para.trim()) {
        lines.push("");
        continue;
      }
      const words = para.trim().split(/\s+/);
      let current = "";
      for (const word of words) {
        const candidate = current ? `${current} ${word}` : word;
        if (font.widthOfTextAtSize(candidate, fontSize) <= maxLineWidth || !current) {
          current = candidate;
        } else {
          lines.push(current);
          current = word;
        }
      }
      if (current) lines.push(current);
    }
    return lines;
  };

  let page = doc.addPage([dims.width, dims.height]);
  let cursorY = dims.height - options.marginPt;

  if (options.title && options.title.trim()) {
    const titleSize = Math.min(22, options.fontSizePt * 1.55);
    const titleLines = wrapParagraph(options.title.trim(), titleSize, boldFont);
    for (const line of titleLines) {
      page.drawText(line, {
        x: options.marginPt,
        y: cursorY - titleSize,
        size: titleSize,
        font: boldFont,
        color: rgb(0.08, 0.1, 0.15),
      });
      cursorY -= titleSize * 1.35;
    }
    cursorY -= 8;
  }

  for (let sectionIdx = 0; sectionIdx < pageTexts.length; sectionIdx += 1) {
    if (sectionIdx > 0) {
      page = doc.addPage([dims.width, dims.height]);
      cursorY = dims.height - options.marginPt;
    }

    const lines = wrapParagraph(pageTexts[sectionIdx], options.fontSizePt, bodyFont);
    for (const line of lines) {
      if (cursorY - lineAdvance < options.marginPt + (options.includePageNumbers ? 18 : 0)) {
        page = doc.addPage([dims.width, dims.height]);
        cursorY = dims.height - options.marginPt;
      }
      if (line) {
        page.drawText(line, {
          x: options.marginPt,
          y: cursorY - options.fontSizePt,
          size: options.fontSizePt,
          font: bodyFont,
          color: rgb(0.1, 0.12, 0.16),
        });
      }
      cursorY -= lineAdvance;
    }
  }

  if (options.includePageNumbers) {
    const allPages = doc.getPages();
    const numSize = 9.5;
    allPages.forEach((p, idx) => {
      const label = `${idx + 1} / ${allPages.length}`;
      const labelWidth = bodyFont.widthOfTextAtSize(label, numSize);
      p.drawText(label, {
        x: (dims.width - labelWidth) / 2,
        y: Math.max(20, options.marginPt * 0.45),
        size: numSize,
        font: bodyFont,
        color: rgb(0.45, 0.5, 0.58),
      });
    });
  }

  return doc.save({ useObjectStreams: true, objectsPerTick: 200 });
};
