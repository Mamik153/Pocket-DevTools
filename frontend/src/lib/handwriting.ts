/**
 * Client-side Text-to-Handwriting synthesis engine.
 *
 * Renders typed text or extracted PDF layouts onto ruled, legal, grid, or plain
 * paper canvases using local handwriting fonts with per-character organic
 * variation (neatness, slant/lean, pen thickness, math symbol fallback) and
 * exports multi-page PDFs completely inside the browser.
 */

import { loadPdfLib } from "@/lib/pdf";

export type HandwritingStyleId = "everyday" | "neat" | "student" | "joined-up" | "custom";
export type InkColorId = "as-printed" | "blue" | "black" | "green" | "red";
export type PaperStyleId = "ruled" | "legal" | "grid" | "plain";
export type PenThickness = "fine" | "medium" | "bold";
export type PageSizeId = "a4" | "letter" | "legal";
export type PdfHandwritingLayout = "same-as-pdf" | "notebook";

export interface HandwritingStyleMeta {
  id: Exclude<HandwritingStyleId, "custom">;
  label: string;
  fontFamily: string;
  fontUrl: string;
  baseSizeMultiplier: number;
  lineHeightMultiplier: number;
}

export const HANDWRITING_STYLES: HandwritingStyleMeta[] = [
  {
    id: "everyday",
    label: "Everyday",
    fontFamily: "Handwriting Everyday",
    fontUrl: "/fonts/Caveat.ttf",
    baseSizeMultiplier: 1.18,
    lineHeightMultiplier: 1.0,
  },
  {
    id: "neat",
    label: "Neat",
    fontFamily: "Handwriting Neat",
    fontUrl: "/fonts/PatrickHand-Regular.ttf",
    baseSizeMultiplier: 1.0,
    lineHeightMultiplier: 1.0,
  },
  {
    id: "student",
    label: "Student",
    fontFamily: "Handwriting Student",
    fontUrl: "/fonts/IndieFlower-Regular.ttf",
    baseSizeMultiplier: 0.98,
    lineHeightMultiplier: 1.0,
  },
  {
    id: "joined-up",
    label: "Joined-up",
    fontFamily: "Handwriting JoinedUp",
    fontUrl: "/fonts/DancingScript.ttf",
    baseSizeMultiplier: 1.08,
    lineHeightMultiplier: 1.0,
  },
];

export const INK_COLORS: Record<Exclude<InkColorId, "as-printed">, { label: string; hex: string }> = {
  blue: { label: "Blue ink", hex: "#1e3a8a" },
  black: { label: "Black ink", hex: "#18181b" },
  green: { label: "Green ink", hex: "#14532d" },
  red: { label: "Red ink", hex: "#881337" },
};

export const PAGE_DIMENSIONS_PT: Record<PageSizeId, { label: string; width: number; height: number }> = {
  a4: { label: "A4", width: 595.28, height: 841.89 },
  letter: { label: "Letter", width: 612, height: 792 },
  legal: { label: "Legal", width: 612, height: 1008 },
};

export interface HandwritingOptions {
  style: HandwritingStyleId;
  customFontFamily?: string;
  ink: InkColorId;
  paper: PaperStyleId;
  pen: PenThickness;
  /** 0 = rushed (more wobble/variance), 1 = careful (neater alignment). */
  neatness: number;
  /** -1 = left slant, 0 = upright, +1 = right slant. */
  lean: number;
  /** 0.7 = small, 1 = normal, 1.4 = large. */
  writingSize: number;
  pageSize: PageSizeId;
  variationSeed: number;
}

export const DEFAULT_HANDWRITING_OPTIONS: HandwritingOptions = {
  style: "everyday",
  ink: "blue",
  paper: "ruled",
  pen: "medium",
  neatness: 0.72,
  lean: 0.08,
  writingSize: 1.0,
  pageSize: "a4",
  variationSeed: 1,
};

/** Deterministic fast PRNG for reproducible organic handwriting variation. */
export const mulberry32 = (seed: number): (() => number) => {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const loadedFonts = new Set<string>();

/** Ensure the bundled handwriting fonts are loaded into `document.fonts` before canvas drawing. */
export const ensureHandwritingFontsLoaded = async (): Promise<void> => {
  if (typeof document === "undefined" || !("fonts" in document)) return;
  const base = import.meta.env.BASE_URL ?? "/";
  await Promise.all(
    HANDWRITING_STYLES.map(async (style) => {
      if (loadedFonts.has(style.fontFamily)) return;
      try {
        const url = `${base.replace(/\/$/, "")}${style.fontUrl}`;
        const face = new FontFace(style.fontFamily, `url("${url}")`);
        const loaded = await face.load();
        document.fonts.add(loaded);
        loadedFonts.add(style.fontFamily);
      } catch {
        // Fallback fonts in CSS still work if a font fails to fetch in tests.
      }
    }),
  );
};

/** Register a user-uploaded font file (.ttf/.otf/.woff2) in-browser via FontFace API. */
export const registerCustomHandwritingFont = async (
  bytes: Uint8Array,
  familyName = "CustomUserHandwriting",
): Promise<string> => {
  const uniqueName = `${familyName}-${Date.now()}`;
  const buffer = bytes.slice().buffer;
  const face = new FontFace(uniqueName, buffer);
  const loaded = await face.load();
  document.fonts.add(loaded);
  loadedFonts.add(uniqueName);
  return uniqueName;
};

const MATH_OR_SYMBOL_RE =
  /[\u2200-\u22FF\u2190-\u21FF\u0370-\u03FF\u2070-\u209F\u00B2\u00B3\u00B9\u00B1\u00D7\u00F7\u2022\u25E6\u2013\u2014]/;

export const isMathOrSymbolChar = (ch: string): boolean => MATH_OR_SYMBOL_RE.test(ch);

export const resolveFontSpec = (options: HandwritingOptions): {
  family: string;
  sizeMultiplier: number;
  joined: boolean;
} => {
  if (options.style === "custom" && options.customFontFamily) {
    return {
      family: `"${options.customFontFamily}", "Handwriting Everyday", cursive`,
      sizeMultiplier: 1.05,
      joined: false,
    };
  }
  const meta =
    HANDWRITING_STYLES.find((entry) => entry.id === options.style) ?? HANDWRITING_STYLES[0];
  return {
    family: `"${meta.fontFamily}", cursive`,
    sizeMultiplier: meta.baseSizeMultiplier,
    joined: meta.id === "joined-up",
  };
};

/** Draw ruled, legal, grid, or plain paper background at the canvas's pixel dimensions. */
export const drawPaperBackground = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  paper: PaperStyleId,
  lineSpacingPx: number,
  topMarginPx: number,
  leftMarginPx: number,
): void => {
  if (paper === "legal") {
    ctx.fillStyle = "#fef9c3";
  } else {
    ctx.fillStyle = "#ffffff";
  }
  ctx.fillRect(0, 0, width, height);

  if (paper === "plain") return;

  if (paper === "grid") {
    const step = Math.max(14, lineSpacingPx * 0.72);
    ctx.strokeStyle = "rgba(148, 163, 184, 0.28)";
    ctx.lineWidth = Math.max(1, width / 900);
    ctx.beginPath();
    for (let x = step; x < width; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = step; y < height; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
    return;
  }

  // Ruled & Legal pad: horizontal lines + left margin rule.
  ctx.strokeStyle =
    paper === "legal" ? "rgba(59, 130, 246, 0.28)" : "rgba(59, 130, 246, 0.22)";
  ctx.lineWidth = Math.max(1, width / 850);
  ctx.beginPath();
  for (let y = topMarginPx; y < height - lineSpacingPx * 0.7; y += lineSpacingPx) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  // Vertical red/pink margin line(s)
  ctx.strokeStyle = "rgba(239, 68, 68, 0.34)";
  ctx.lineWidth = Math.max(1.1, width / 750);
  ctx.beginPath();
  ctx.moveTo(leftMarginPx, 0);
  ctx.lineTo(leftMarginPx, height);
  if (paper === "legal") {
    const offset = Math.max(3, width * 0.006);
    ctx.moveTo(leftMarginPx + offset, 0);
    ctx.lineTo(leftMarginPx + offset, height);
  }
  ctx.stroke();
};

interface HandwrittenTextRunOptions {
  fontFamily: string;
  fontSizePx: number;
  color: string;
  pen: PenThickness;
  neatness: number;
  lean: number;
  joined: boolean;
  maxWidthPx?: number;
  bold?: boolean;
  rand: () => number;
}

/**
 * Draw one line of handwritten text with organic per-character baseline drift,
 * rotation, spacing jitter, slant shear, and math-symbol font fallback.
 */
const drawHandwrittenLine = (
  ctx: CanvasRenderingContext2D,
  text: string,
  startX: number,
  baselineY: number,
  opts: HandwrittenTextRunOptions,
): void => {
  if (!text) return;
  const chaos = Math.max(0, Math.min(1, 1 - opts.neatness));
  const penWeight = opts.pen === "fine" ? "400" : opts.pen === "bold" ? "700" : "500";
  const weight = opts.bold ? "700" : penWeight;
  const shear = -opts.lean * 0.24;
  const baseFont = `${weight} ${opts.fontSizePx}px ${opts.fontFamily}`;
  const mathFont = `italic ${weight} ${Math.round(opts.fontSizePx * 0.88)}px Georgia, "Times New Roman", serif`;

  // Measure full string width so if maxWidthPx is given (Same as PDF), we fit cleanly.
  ctx.font = baseFont;
  const measuredNatural = ctx.measureText(text).width || 1;
  const fitScale =
    opts.maxWidthPx && measuredNatural > opts.maxWidthPx * 1.04
      ? (opts.maxWidthPx * 1.02) / measuredNatural
      : 1;

  // For joined-up cursive, render word-by-word instead of glyph-by-glyph so cursive ligatures connect!
  const tokens = opts.joined ? text.split(/(\s+)/) : Array.from(text);

  let cursorX = startX;
  for (const token of tokens) {
    if (!token) continue;
    const isSpace = /^\s+$/.test(token);
    const useMath = !opts.joined && token.length === 1 && isMathOrSymbolChar(token);
    ctx.font = useMath ? mathFont : baseFont;

    const advance = ctx.measureText(token).width * fitScale;
    if (isSpace) {
      cursorX += advance * (1 + (opts.rand() - 0.5) * 0.14 * chaos);
      continue;
    }

    const jitterY = (opts.rand() - 0.5) * opts.fontSizePx * 0.08 * (0.25 + chaos * 0.9);
    const jitterAngle = (opts.rand() - 0.5) * 0.055 * (0.15 + chaos * 0.95);
    const jitterScale = 1 + (opts.rand() - 0.5) * 0.05 * chaos;

    ctx.save();
    ctx.translate(cursorX, baselineY + jitterY);
    ctx.transform(1, 0, shear, 1, 0, 0);
    ctx.rotate(jitterAngle);
    ctx.scale(fitScale * jitterScale, jitterScale);
    ctx.fillStyle = opts.color;
    ctx.globalAlpha = 0.88 + opts.rand() * 0.12;
    ctx.fillText(token, 0, 0);

    // Bold pen gets a subtle 0.5px ink bleed pass for marker/gel feel.
    if (opts.pen === "bold") {
      ctx.globalAlpha = 0.45;
      ctx.fillText(token, opts.fontSizePx * 0.025, opts.fontSizePx * 0.015);
    } else if (opts.pen === "fine") {
      // Fine pen stays crisp and slightly lighter.
      ctx.globalAlpha = 0.85;
    }
    ctx.restore();

    const spacingJitter = (opts.rand() - 0.5) * opts.fontSizePx * 0.03 * chaos;
    cursorX += advance + spacingJitter;
  }
};

/** Wrap text into visual lines fitting `maxLineWidthPx`, respecting explicit line breaks. */
export const wrapTextToPages = (
  text: string,
  measureWidth: (sample: string) => number,
  maxLineWidthPx: number,
  linesPerPage: number,
): string[][] => {
  const normalized = text.replace(/\r\n/g, "\n");
  const paragraphs = normalized.split("\n");
  const allLines: string[] = [];

  for (const para of paragraphs) {
    if (para.trim() === "") {
      allLines.push("");
      continue;
    }

    const leadingSpacesMatch = /^(\s+)/.exec(para);
    const indent = leadingSpacesMatch ? leadingSpacesMatch[1] : "";
    const words = para.trimStart().split(/\s+/);
    let current = indent;

    for (const word of words) {
      const candidate = current.trim().length === 0 ? `${current}${word}` : `${current} ${word}`;
      if (measureWidth(candidate) <= maxLineWidthPx || current.trim().length === 0) {
        // Handle single ultra-long words that exceed the line width.
        if (measureWidth(candidate) > maxLineWidthPx && current.trim().length === 0) {
          let chunk = current;
          for (const ch of Array.from(word)) {
            if (measureWidth(chunk + ch) > maxLineWidthPx && chunk.length > 0) {
              allLines.push(chunk);
              chunk = "";
            }
            chunk += ch;
          }
          current = chunk;
        } else {
          current = candidate;
        }
      } else {
        allLines.push(current);
        current = word;
      }
    }
    if (current.length > 0) allLines.push(current);
  }

  if (allLines.length === 0) allLines.push("");

  const pages: string[][] = [];
  for (let i = 0; i < allLines.length; i += linesPerPage) {
    pages.push(allLines.slice(i, i + linesPerPage));
  }
  return pages;
};

export interface HandwrittenPageImage {
  pageNumber: number;
  pdfWidth: number;
  pdfHeight: number;
  blob: Blob;
  url: string;
}

/**
 * Render typed/pasted text onto one or more handwritten notebook pages.
 */
export const renderTextToHandwritingPages = async (
  text: string,
  options: HandwritingOptions,
  scale = 2,
): Promise<HandwrittenPageImage[]> => {
  await ensureHandwritingFontsLoaded();
  const pageDims = PAGE_DIMENSIONS_PT[options.pageSize];
  const widthPx = Math.round(pageDims.width * scale);
  const heightPx = Math.round(pageDims.height * scale);

  const fontSpec = resolveFontSpec(options);
  const fontSizePx = 18 * options.writingSize * fontSpec.sizeMultiplier * scale;
  const lineSpacingPx = 24 * (0.85 + options.writingSize * 0.22) * scale;
  const topMarginPx = options.paper === "plain" ? 56 * scale : 74 * scale;
  const bottomMarginPx = 42 * scale;
  const leftMarginPx = options.paper === "plain" ? 48 * scale : 68 * scale;
  const textStartX = options.paper === "plain" ? leftMarginPx : leftMarginPx + 14 * scale;
  const maxLineWidthPx = widthPx - textStartX - 34 * scale;
  const linesPerPage = Math.max(
    1,
    Math.floor((heightPx - topMarginPx - bottomMarginPx) / lineSpacingPx),
  );

  // Use a temporary canvas to measure wrapped lines accurately.
  const measureCanvas = document.createElement("canvas");
  const measureCtx = measureCanvas.getContext("2d");
  if (!measureCtx) throw new Error("Could not get a 2D canvas context.");
  measureCtx.font = `500 ${fontSizePx}px ${fontSpec.family}`;

  const wrappedPages = wrapTextToPages(
    text,
    (sample) => measureCtx.measureText(sample).width,
    maxLineWidthPx,
    linesPerPage,
  );

  const inkHex =
    options.ink === "as-printed" ? INK_COLORS.blue.hex : INK_COLORS[options.ink].hex;

  const outputs: HandwrittenPageImage[] = [];
  for (let pageIdx = 0; pageIdx < wrappedPages.length; pageIdx += 1) {
    const canvas = document.createElement("canvas");
    canvas.width = widthPx;
    canvas.height = heightPx;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not get a 2D canvas context.");

    drawPaperBackground(
      ctx,
      widthPx,
      heightPx,
      options.paper,
      lineSpacingPx,
      topMarginPx,
      leftMarginPx,
    );

    const rand = mulberry32(options.variationSeed * 7919 + pageIdx * 104729);
    const lines = wrappedPages[pageIdx];
    for (let lineIdx = 0; lineIdx < lines.length; lineIdx += 1) {
      const y = topMarginPx + lineIdx * lineSpacingPx - lineSpacingPx * 0.16;
      const lineOffsetX = (rand() - 0.5) * 3 * scale * (1 - options.neatness);
      drawHandwrittenLine(ctx, lines[lineIdx], textStartX + lineOffsetX, y, {
        fontFamily: fontSpec.family,
        fontSizePx,
        color: inkHex,
        pen: options.pen,
        neatness: options.neatness,
        lean: options.lean,
        joined: fontSpec.joined,
        rand,
      });
    }

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => (result ? resolve(result) : reject(new Error("Could not encode handwritten page."))),
        "image/jpeg",
        0.92,
      );
    });
    canvas.width = 0;
    canvas.height = 0;

    outputs.push({
      pageNumber: pageIdx + 1,
      pdfWidth: pageDims.width,
      pdfHeight: pageDims.height,
      blob,
      url: URL.createObjectURL(blob),
    });
  }

  return outputs;
};

export interface ExtractedTextRun {
  str: string;
  xPt: number;
  baselineYPt: number;
  widthPt: number;
  fontSizePt: number;
  colorHex: string;
  bold: boolean;
}

export interface ExtractedRuleLine {
  x1Pt: number;
  y1Pt: number;
  x2Pt: number;
  y2Pt: number;
  colorHex: string;
}

export interface ExtractedPdfPageLayout {
  pageNumber: number;
  widthPt: number;
  heightPt: number;
  runs: ExtractedTextRun[];
  rules: ExtractedRuleLine[];
  plainText: string;
}

export interface ExtractedPdfDocument {
  pageCount: number;
  pages: ExtractedPdfPageLayout[];
  fullText: string;
  characterCount: number;
}

const rgbArrayToHex = (rgb: unknown): string => {
  if (typeof rgb === "string" && rgb.startsWith("#")) return rgb;
  if (Array.isArray(rgb) && rgb.length >= 3) {
    const [r0, g0, b0] = rgb.map(Number);
    const scale = Math.max(r0, g0, b0) <= 1 ? 255 : 1;
    const toHex = (n: number) =>
      Math.max(0, Math.min(255, Math.round(n * scale)))
        .toString(16)
        .padStart(2, "0");
    return `#${toHex(r0)}${toHex(g0)}${toHex(b0)}`;
  }
  return "#1e293b";
};

/**
 * Extract text runs (position, size, font weight, color) and horizontal divider
 * lines from a PDF using pdf.js so `Same as PDF` handwriting mode reconstructs the
 * document's visual layout faithfully.
 */
export const extractPdfLayoutForHandwriting = async (
  bytes: Uint8Array,
): Promise<ExtractedPdfDocument> => {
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

  const pages: ExtractedPdfPageLayout[] = [];
  let characterCount = 0;

  try {
    const doc = await loadingTask.promise;
    for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
      const page = await doc.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1 });
      const textContent = await page.getTextContent();
      const styles = textContent.styles as Record<string, { fontFamily?: string }>;

      // Collect text runs with exact visual coordinates.
      const runs: ExtractedTextRun[] = [];
      for (const entry of textContent.items) {
        if (!("str" in entry) || !entry.str.trim()) continue;
        const tx = pdfjs.Util.transform(viewport.transform, entry.transform);
        const fontSizePt = Math.max(6, Math.hypot(tx[2], tx[3]) || entry.height || 10);
        const fontStyleName = styles?.[entry.fontName]?.fontFamily ?? entry.fontName ?? "";
        const bold = /bold|black|heavy|semibold|medi/i.test(fontStyleName);

        runs.push({
          str: entry.str,
          xPt: tx[4],
          baselineYPt: tx[5],
          widthPt: entry.width,
          fontSizePt,
          colorHex: "#1e293b",
          bold,
        });
      }

      // Extract horizontal rules / underlines from operator list paths & thin filled rects.
      const rules: ExtractedRuleLine[] = [];
      try {
        const opList = await page.getOperatorList();
        const OPS = pdfjs.OPS;
        let fillHex = "#334155";
        let strokeHex = "#334155";
        const ctmStack: number[][] = [];
        let ctm = [1, 0, 0, 1, 0, 0];

        const multiplyMat = (m1: number[], m2: number[]) => [
          m1[0] * m2[0] + m1[2] * m2[1],
          m1[1] * m2[0] + m1[3] * m2[1],
          m1[0] * m2[2] + m1[2] * m2[3],
          m1[1] * m2[2] + m1[3] * m2[3],
          m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
          m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
        ];

        const toTopLeft = (x: number, y: number) => {
          const full = pdfjs.Util.transform(viewport.transform, ctm);
          return [full[0] * x + full[2] * y + full[4], full[1] * x + full[3] * y + full[5]];
        };

        for (let i = 0; i < opList.fnArray.length; i += 1) {
          const fn = opList.fnArray[i];
          const args = opList.argsArray[i];
          if (fn === OPS.save) {
            ctmStack.push([...ctm]);
          } else if (fn === OPS.restore) {
            ctm = ctmStack.pop() ?? [1, 0, 0, 1, 0, 0];
          } else if (fn === OPS.transform && Array.isArray(args) && args.length >= 6) {
            ctm = multiplyMat(ctm, args as number[]);
          } else if (fn === OPS.setFillRGBColor) {
            fillHex = rgbArrayToHex(args?.length === 1 ? args[0] : args);
          } else if (fn === OPS.setStrokeRGBColor) {
            strokeHex = rgbArrayToHex(args?.length === 1 ? args[0] : args);
          } else if (fn === OPS.constructPath && Array.isArray(args)) {
            const pathOp = args[0];
            const coords = args[1] as number[] | Float32Array | null;
            if (Array.isArray(pathOp) && coords && coords.length >= 4) {
              // Simple 2-point horizontal line or thin filled rectangle (re).
              if (pathOp.includes(OPS.rectangle) && coords.length >= 4) {
                const [rx, ry, rw, rh] = [coords[0], coords[1], coords[2], coords[3]];
                const [x1, y1] = toTopLeft(rx, ry);
                const [x2, y2] = toTopLeft(rx + rw, ry + rh);
                if (Math.abs(y2 - y1) <= 3.5 && Math.abs(x2 - x1) >= 20) {
                  rules.push({
                    x1Pt: Math.min(x1, x2),
                    y1Pt: (y1 + y2) / 2,
                    x2Pt: Math.max(x1, x2),
                    y2Pt: (y1 + y2) / 2,
                    colorHex: fillHex,
                  });
                }
              } else if (pathOp.includes(OPS.moveTo) && pathOp.includes(OPS.lineTo) && coords.length >= 4) {
                const [x1, y1] = toTopLeft(coords[0], coords[1]);
                const [x2, y2] = toTopLeft(coords[2], coords[3]);
                if (Math.abs(y2 - y1) <= 2 && Math.abs(x2 - x1) >= 20) {
                  rules.push({ x1Pt: x1, y1Pt: y1, x2Pt: x2, y2Pt: y2, colorHex: strokeHex });
                }
              }
            }
          }
        }
      } catch {
        // Rules are decorative enhancement; ignore operator list edge cases.
      }

      // Build clean reading-order plain text for Notebook reflow & character count.
      const sorted = [...runs].sort((a, b) => a.baselineYPt - b.baselineYPt || a.xPt - b.xPt);
      const lineGroups: ExtractedTextRun[][] = [];
      for (const run of sorted) {
        const last = lineGroups[lineGroups.length - 1];
        if (last && Math.abs(run.baselineYPt - last[0].baselineYPt) <= Math.max(4, run.fontSizePt * 0.45)) {
          last.push(run);
        } else {
          lineGroups.push([run]);
        }
      }
      const plainLines = lineGroups.map((group) =>
        group
          .sort((a, b) => a.xPt - b.xPt)
          .map((r) => r.str.trim())
          .join(" "),
      );
      const plainText = plainLines.join("\n");
      characterCount += plainText.replace(/\s+/g, "").length;

      pages.push({
        pageNumber,
        widthPt: viewport.width,
        heightPt: viewport.height,
        runs,
        rules,
        plainText,
      });
      page.cleanup();
    }
  } finally {
    await loadingTask.destroy();
  }

  return {
    pageCount: pages.length,
    pages,
    fullText: pages.map((p) => p.plainText).join("\n\n"),
    characterCount,
  };
};

/**
 * Render an extracted PDF document as handwritten pages either keeping the
 * original PDF layout (`same-as-pdf`) or flowing onto notebook paper (`notebook`).
 */
export const renderPdfLayoutToHandwritingPages = async (
  extracted: ExtractedPdfDocument,
  layout: PdfHandwritingLayout,
  options: HandwritingOptions,
  scale = 2,
): Promise<HandwrittenPageImage[]> => {
  if (layout === "notebook") {
    return renderTextToHandwritingPages(extracted.fullText, options, scale);
  }

  await ensureHandwritingFontsLoaded();
  const fontSpec = resolveFontSpec(options);
  const outputs: HandwrittenPageImage[] = [];

  for (let pageIdx = 0; pageIdx < extracted.pages.length; pageIdx += 1) {
    const page = extracted.pages[pageIdx];
    const widthPx = Math.round(page.widthPt * scale);
    const heightPx = Math.round(page.heightPt * scale);

    const canvas = document.createElement("canvas");
    canvas.width = widthPx;
    canvas.height = heightPx;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not get a 2D canvas context.");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, widthPx, heightPx);

    const rand = mulberry32(options.variationSeed * 1337 + pageIdx * 99991);

    // Draw organic hand-sketched rules & underlines first.
    for (const rule of page.rules) {
      const inkColor =
        options.ink === "as-printed" ? rule.colorHex : INK_COLORS[options.ink].hex;
      ctx.strokeStyle = inkColor;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = Math.max(1, 0.85 * scale);
      ctx.beginPath();
      const x1 = rule.x1Pt * scale;
      const y1 = rule.y1Pt * scale;
      const x2 = rule.x2Pt * scale;
      const y2 = rule.y2Pt * scale;
      const midX = (x1 + x2) / 2;
      const midY = (y1 + y2) / 2 + (rand() - 0.5) * 1.8 * scale;
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(midX, midY, x2, y2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Group runs on the same baseline so spacing flows naturally while keeping anchors.
    for (const run of page.runs) {
      const inkColor =
        options.ink === "as-printed" ? run.colorHex : INK_COLORS[options.ink].hex;
      const fontSizePx =
        run.fontSizePt *
        options.writingSize *
        fontSpec.sizeMultiplier *
        1.06 *
        scale;

      drawHandwrittenLine(ctx, run.str, run.xPt * scale, run.baselineYPt * scale, {
        fontFamily: fontSpec.family,
        fontSizePx,
        color: inkColor,
        pen: options.pen,
        neatness: options.neatness,
        lean: options.lean,
        joined: fontSpec.joined,
        maxWidthPx: run.widthPt > 4 ? run.widthPt * scale : undefined,
        bold: run.bold,
        rand,
      });
    }

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => (result ? resolve(result) : reject(new Error("Could not encode handwritten page."))),
        "image/jpeg",
        0.92,
      );
    });
    canvas.width = 0;
    canvas.height = 0;

    outputs.push({
      pageNumber: page.pageNumber,
      pdfWidth: page.widthPt,
      pdfHeight: page.heightPt,
      blob,
      url: URL.createObjectURL(blob),
    });
  }

  return outputs;
};

/** Assemble rendered handwritten page images into a downloadable multi-page PDF. */
export const exportHandwrittenPagesToPdf = async (
  pages: readonly HandwrittenPageImage[],
): Promise<Uint8Array> => {
  const { PDFDocument } = await loadPdfLib();
  const out = await PDFDocument.create();

  for (const page of pages) {
    const bytes = new Uint8Array(await page.blob.arrayBuffer());
    const jpg = await out.embedJpg(bytes);
    const pdfPage = out.addPage([page.pdfWidth, page.pdfHeight]);
    pdfPage.drawImage(jpg, {
      x: 0,
      y: 0,
      width: page.pdfWidth,
      height: page.pdfHeight,
    });
  }

  return out.save({ useObjectStreams: true, objectsPerTick: 200 });
};
