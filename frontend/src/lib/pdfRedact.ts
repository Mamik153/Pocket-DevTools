/**
 * Client-side PII detection, OCR image-text scanning, invisible-text /
 * hidden-metadata inspection, and pixel-perfect irreversible PDF redaction.
 *
 * All scanning and rendering happens locally in the browser. Exported PDFs are
 * rebuilt from flattened page canvases with redaction bars burned directly into
 * the pixels and all text layers, hidden streams, and metadata removed.
 */

import { dpiToScale, loadPdfLib, readPdfMetadata, type PdfMetadata } from "@/lib/pdf";

export type PiiCategory =
  | "email"
  | "phone"
  | "card"
  | "aadhaar"
  | "pan"
  | "ifsc"
  | "ssn"
  | "invisible-text"
  | "custom";

export type AutoDetectCategory = Exclude<PiiCategory, "invisible-text" | "custom">;

export type OcrScanMode = "all" | "scanned-only" | "off";

export interface NormalizedBox {
  /** Normalized 0..1 coordinates from top-left of the visual page. */
  xPct: number;
  yPct: number;
  widthPct: number;
  heightPct: number;
}

export interface PiiFinding {
  id: string;
  category: PiiCategory;
  pageNumber: number;
  /** Masked or descriptive preview shown in the findings list. */
  preview: string;
  /** Raw matched text (kept in memory only for display/matching). */
  value: string;
  /** Extra note such as "Verhoeff verified" or "Hidden text mode (Tr=3)". */
  detail: string;
  source: "text" | "ocr" | "invisible";
  boxes: NormalizedBox[];
  selected: boolean;
}

export interface MetadataFinding {
  key: string;
  label: string;
  value: string;
}

export interface RedactScanResult {
  findings: PiiFinding[];
  metadataFindings: MetadataFinding[];
  hasXmpMetadata: boolean;
  pageCount: number;
  ocrPagesRead: number;
  rawMetadata: PdfMetadata;
}

export const AUTO_DETECT_CATEGORIES: Array<{
  id: AutoDetectCategory;
  label: string;
  defaultEnabled: boolean;
}> = [
  { id: "email", label: "Email addresses", defaultEnabled: true },
  { id: "phone", label: "Phone numbers", defaultEnabled: true },
  { id: "card", label: "Card numbers", defaultEnabled: true },
  { id: "aadhaar", label: "Aadhaar numbers", defaultEnabled: true },
  { id: "pan", label: "PAN numbers", defaultEnabled: true },
  { id: "ifsc", label: "IFSC codes", defaultEnabled: true },
  { id: "ssn", label: "US SSNs", defaultEnabled: false },
];

export const PII_CATEGORY_META: Record<
  PiiCategory,
  { label: string; badgeClass: string; strokeColor: string; fillColor: string }
> = {
  email: {
    label: "Email addresses",
    badgeClass: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
    strokeColor: "#0284c7",
    fillColor: "rgba(2, 132, 199, 0.16)",
  },
  phone: {
    label: "Phone numbers",
    badgeClass: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
    strokeColor: "#4f46e5",
    fillColor: "rgba(79, 70, 229, 0.16)",
  },
  card: {
    label: "Card numbers",
    badgeClass: "bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30",
    strokeColor: "#9333ea",
    fillColor: "rgba(147, 51, 234, 0.16)",
  },
  aadhaar: {
    label: "Aadhaar numbers",
    badgeClass: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
    strokeColor: "#e11d48",
    fillColor: "rgba(225, 29, 72, 0.16)",
  },
  pan: {
    label: "PAN numbers",
    badgeClass: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30",
    strokeColor: "#d97706",
    fillColor: "rgba(217, 119, 6, 0.16)",
  },
  ifsc: {
    label: "IFSC codes",
    badgeClass: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    strokeColor: "#059669",
    fillColor: "rgba(5, 150, 105, 0.16)",
  },
  ssn: {
    label: "US SSNs",
    badgeClass: "bg-orange-500/15 text-orange-800 dark:text-orange-300 border-orange-500/30",
    strokeColor: "#ea580c",
    fillColor: "rgba(234, 88, 12, 0.16)",
  },
  "invisible-text": {
    label: "Invisible text",
    badgeClass: "bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-500/30",
    strokeColor: "#c026d3",
    fillColor: "rgba(192, 38, 211, 0.16)",
  },
  custom: {
    label: "Phrase match",
    badgeClass: "bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30",
    strokeColor: "#0f172a",
    fillColor: "rgba(15, 23, 42, 0.14)",
  },
};

// Verhoeff multiplication, permutation, and inverse tables for Aadhaar checksum validation.
const VERHOEFF_D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];

const VERHOEFF_P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];

/** Validate a 12-digit string using the Verhoeff checksum used by UIDAI Aadhaar. */
export const isValidVerhoeff = (digits: string): boolean => {
  if (!/^\d{12}$/.test(digits)) return false;
  let c = 0;
  const reversed = digits.split("").reverse().map(Number);
  for (let i = 0; i < reversed.length; i += 1) {
    c = VERHOEFF_D[c][VERHOEFF_P[i % 8][reversed[i]]];
  }
  return c === 0;
};

/** Validate a payment card number (13–19 digits) with the Luhn checksum. */
export const isValidLuhn = (digits: string): boolean => {
  if (!/^\d{13,19}$/.test(digits)) return false;
  let sum = 0;
  let doubleNext = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let n = digits.charCodeAt(i) - 48;
    if (doubleNext) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    doubleNext = !doubleNext;
  }
  return sum % 10 === 0;
};

/** Mask sensitive middle characters for safe UI display. */
export const maskSensitiveValue = (value: string, category: PiiCategory): string => {
  const trimmed = value.trim();
  if (category === "email") {
    const [local, domain] = trimmed.split("@");
    if (!domain) return trimmed;
    const head = local.slice(0, 2);
    return `${head}${"*".repeat(Math.max(2, local.length - 2))}@${domain}`;
  }
  if (category === "pan" || category === "ifsc") {
    if (trimmed.length <= 4) return trimmed;
    return `${trimmed.slice(0, 2)}${"*".repeat(trimmed.length - 4)}${trimmed.slice(-2)}`;
  }
  if (category === "aadhaar" || category === "card" || category === "ssn") {
    const digits = trimmed.replace(/\D/g, "");
    if (digits.length <= 4) return trimmed;
    return `${"*".repeat(digits.length - 4)}${digits.slice(-4)}`;
  }
  return trimmed.length > 36 ? `${trimmed.slice(0, 33)}…` : trimmed;
};

export interface TextMatchSpan {
  category: Exclude<PiiCategory, "invisible-text">;
  start: number;
  end: number;
  value: string;
  detail: string;
}

const PAN_ENTITY_CHARS = new Set(["P", "C", "H", "A", "B", "G", "J", "L", "F", "T"]);

const DEFAULT_ENABLED_SET = new Set<AutoDetectCategory>([
  "email",
  "phone",
  "card",
  "aadhaar",
  "pan",
  "ifsc",
]);

/**
 * Detect Aadhaar, PAN, Luhn-valid payment cards, emails, IFSC codes, phone numbers,
 * US SSNs, and custom phrases in a line of text.
 */
export const detectPiiInText = (
  text: string,
  customTerms: readonly string[] = [],
  enabledCategories: ReadonlySet<AutoDetectCategory> = DEFAULT_ENABLED_SET,
): TextMatchSpan[] => {
  const rawMatches: TextMatchSpan[] = [];
  const overlapsHigher = (start: number, end: number) =>
    rawMatches.some((m) => start < m.end && end > m.start);

  // 1. Payment cards (13-19 digits with optional space/dash separators, Luhn verified)
  if (enabledCategories.has("card")) {
    const cardRe = /(?<!\d)(?:\d[ -]?){12,18}\d(?!\d)/g;
    for (const match of text.matchAll(cardRe)) {
      const value = match[0];
      const digits = value.replace(/\D/g, "");
      if (digits.length >= 13 && digits.length <= 19 && isValidLuhn(digits)) {
        rawMatches.push({
          category: "card",
          start: match.index ?? 0,
          end: (match.index ?? 0) + value.length,
          value,
          detail: `${digits.length}-digit Luhn-verified card`,
        });
      }
    }
  }

  // 2. Aadhaar (12 digits starting 2-9, optional spaces or hyphens in 4-4-4 groups)
  if (enabledCategories.has("aadhaar")) {
    const aadhaarRe = /(?<!\d)[2-9]\d{3}(?:[\s-]?\d{4}){2}(?!\d)/g;
    for (const match of text.matchAll(aadhaarRe)) {
      const value = match[0];
      const start = match.index ?? 0;
      const end = start + value.length;
      const digits = value.replace(/\D/g, "");
      if (!overlapsHigher(start, end) && digits.length === 12) {
        rawMatches.push({
          category: "aadhaar",
          start,
          end,
          value,
          detail: isValidVerhoeff(digits) ? "Verhoeff checksum verified" : "12-digit Aadhaar pattern",
        });
      }
    }
  }

  // 3. PAN (AAAAA9999A)
  if (enabledCategories.has("pan")) {
    const panRe = /\b[A-Z]{5}[0-9]{4}[A-Z]\b/g;
    for (const match of text.matchAll(panRe)) {
      const value = match[0];
      const start = match.index ?? 0;
      rawMatches.push({
        category: "pan",
        start,
        end: start + value.length,
        value,
        detail: PAN_ENTITY_CHARS.has(value[3])
          ? "Indian PAN (valid holder type)"
          : "PAN pattern",
      });
    }
  }

  // 4. IFSC (AAAA0AAAAAA)
  if (enabledCategories.has("ifsc")) {
    const ifscRe = /\b[A-Z]{4}0[A-Z0-9]{6}\b/g;
    for (const match of text.matchAll(ifscRe)) {
      const value = match[0];
      const start = match.index ?? 0;
      rawMatches.push({
        category: "ifsc",
        start,
        end: start + value.length,
        value,
        detail: "Bank IFSC code",
      });
    }
  }

  // 5. Email
  if (enabledCategories.has("email")) {
    const emailRe = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
    for (const match of text.matchAll(emailRe)) {
      const value = match[0];
      const start = match.index ?? 0;
      rawMatches.push({
        category: "email",
        start,
        end: start + value.length,
        value,
        detail: "Email address",
      });
    }
  }

  // 6. US SSN (XXX-XX-XXXX)
  if (enabledCategories.has("ssn")) {
    const ssnRe = /\b(?!000|666|9\d{2})\d{3}-(?!00)\d{2}-(?!0000)\d{4}\b/g;
    for (const match of text.matchAll(ssnRe)) {
      const value = match[0];
      const start = match.index ?? 0;
      const end = start + value.length;
      if (!overlapsHigher(start, end)) {
        rawMatches.push({
          category: "ssn",
          start,
          end,
          value,
          detail: "US Social Security Number",
        });
      }
    }
  }

  // 7. Phone numbers (Indian 10-digit mobile, +country code, or formatted 10-digit)
  if (enabledCategories.has("phone")) {
    const phoneRe =
      /(?<!\d)(?:\+\d{1,3}[\s.-]?(?:\(?\d{2,5}\)?[\s.-]?){2,4}\d{2,4}|(?:\+91[\s-]?)?[6-9]\d{9}|\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4})(?!\d)/g;
    for (const match of text.matchAll(phoneRe)) {
      const value = match[0];
      const start = match.index ?? 0;
      const end = start + value.length;
      const digits = value.replace(/\D/g, "");
      if (digits.length >= 10 && digits.length <= 15 && !overlapsHigher(start, end)) {
        rawMatches.push({
          category: "phone",
          start,
          end,
          value,
          detail: "Phone number",
        });
      }
    }
  }

  // 8. Custom phrases (case-insensitive literal substring search)
  const lowerText = text.toLowerCase();
  for (const term of customTerms) {
    const clean = term.trim();
    if (!clean) continue;
    const lowerTerm = clean.toLowerCase();
    let offset = 0;
    while (offset < lowerText.length) {
      const idx = lowerText.indexOf(lowerTerm, offset);
      if (idx === -1) break;
      rawMatches.push({
        category: "custom",
        start: idx,
        end: idx + clean.length,
        value: text.slice(idx, idx + clean.length),
        detail: `Custom phrase "${clean}"`,
      });
      offset = idx + clean.length;
    }
  }

  const seen = new Set<string>();
  return rawMatches
    .filter((item) => {
      const key = `${item.category}:${item.start}:${item.end}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => a.start - b.start || b.end - a.end);
};

interface SegmentBox {
  startChar: number;
  endChar: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface VisualLine {
  text: string;
  segments: SegmentBox[];
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

const sliceBoxFromSegments = (
  segments: readonly SegmentBox[],
  matchStart: number,
  matchEnd: number,
  pageWidth: number,
  pageHeight: number,
): NormalizedBox[] => {
  const boxes: NormalizedBox[] = [];
  for (const seg of segments) {
    if (seg.endChar <= matchStart || seg.startChar >= matchEnd) continue;
    const segLen = Math.max(1, seg.endChar - seg.startChar);
    const overlapStart = Math.max(seg.startChar, matchStart) - seg.startChar;
    const overlapEnd = Math.min(seg.endChar, matchEnd) - seg.startChar;
    const padX = Math.min(2, seg.height * 0.15);
    const padY = Math.min(1.5, seg.height * 0.1);
    const x = seg.x + (overlapStart / segLen) * seg.width - padX;
    const w = ((overlapEnd - overlapStart) / segLen) * seg.width + padX * 2;
    const y = seg.y - padY;
    const h = seg.height + padY * 2;

    if (w > 0 && h > 0 && pageWidth > 0 && pageHeight > 0) {
      boxes.push({
        xPct: clamp01(x / pageWidth),
        yPct: clamp01(y / pageHeight),
        widthPct: clamp01(w / pageWidth),
        heightPct: clamp01(h / pageHeight),
      });
    }
  }
  return boxes;
};

/** Merge segment boxes on the same match into one tight bounding box per line. */
const mergeBoxesToBounds = (boxes: readonly NormalizedBox[]): NormalizedBox[] => {
  if (boxes.length <= 1) return [...boxes];
  let minX = 1;
  let minY = 1;
  let maxX = 0;
  let maxY = 0;
  for (const b of boxes) {
    minX = Math.min(minX, b.xPct);
    minY = Math.min(minY, b.yPct);
    maxX = Math.max(maxX, b.xPct + b.widthPct);
    maxY = Math.max(maxY, b.yPct + b.heightPct);
  }
  return [
    {
      xPct: minX,
      yPct: minY,
      widthPct: Math.max(0, maxX - minX),
      heightPct: Math.max(0, maxY - minY),
    },
  ];
};

const boxesOverlapSignificantly = (a: NormalizedBox, b: NormalizedBox): boolean => {
  const ix = Math.max(0, Math.min(a.xPct + a.widthPct, b.xPct + b.widthPct) - Math.max(a.xPct, b.xPct));
  const iy = Math.max(0, Math.min(a.yPct + a.heightPct, b.yPct + b.heightPct) - Math.max(a.yPct, b.yPct));
  const inter = ix * iy;
  const minArea = Math.min(a.widthPct * a.heightPct, b.widthPct * b.heightPct);
  return minArea > 0 && inter / minArea > 0.45;
};

/** Inspect PDF operator list for invisible text rendering modes (Tr=3, zero alpha, near-white). */
const detectInvisibleTextFromOperators = async (
  page: { getOperatorList: () => Promise<{ fnArray: number[]; argsArray: unknown[][] }> },
  OPS: Record<string, number>,
): Promise<Array<{ text: string; reason: string }>> => {
  const opList = await page.getOperatorList();
  const stateStack: Array<{ textRenderMode: number; alpha: number; isNearWhite: boolean }> = [];
  let state = { textRenderMode: 0, alpha: 1, isNearWhite: false };
  const hiddenChunks: Array<{ text: string; reason: string }> = [];

  const decodeGlyphs = (glyphs: unknown): string => {
    if (!Array.isArray(glyphs)) return "";
    let out = "";
    for (const g of glyphs) {
      if (typeof g === "number") {
        if (g < -120) out += " ";
      } else if (g && typeof g === "object" && "unicode" in g) {
        out += String((g as { unicode?: string }).unicode ?? "");
      }
    }
    return out;
  };

  for (let i = 0; i < opList.fnArray.length; i += 1) {
    const fn = opList.fnArray[i];
    const args = opList.argsArray[i];

    if (fn === OPS.save) {
      stateStack.push({ ...state });
    } else if (fn === OPS.restore) {
      state = stateStack.pop() ?? { textRenderMode: 0, alpha: 1, isNearWhite: false };
    } else if (fn === OPS.setTextRenderingMode && typeof args?.[0] === "number") {
      state.textRenderMode = args[0];
    } else if (fn === OPS.setFillRGBColor && args && args.length >= 1) {
      if (typeof args[0] === "string") {
        const hex = args[0].toLowerCase();
        state.isNearWhite = hex === "#ffffff" || hex === "#fefefe" || hex === "#fdfdfd";
      } else if (typeof args[0] === "number" && typeof args[1] === "number" && typeof args[2] === "number") {
        const max = Math.max(args[0], args[1], args[2]) <= 1 ? 1 : 255;
        state.isNearWhite = args[0] / max > 0.98 && args[1] / max > 0.98 && args[2] / max > 0.98;
      }
    } else if (fn === OPS.setFillGray && typeof args?.[0] === "number") {
      state.isNearWhite = args[0] > 0.98;
    } else if (fn === OPS.setGState && Array.isArray(args?.[0])) {
      for (const pair of args[0] as Array<[string, unknown]>) {
        if (Array.isArray(pair) && (pair[0] === "ca" || pair[0] === "CA") && typeof pair[1] === "number") {
          state.alpha = pair[1];
        }
      }
    } else if (
      fn === OPS.showText ||
      fn === OPS.showSpacedText ||
      fn === OPS.nextLineShowText ||
      fn === OPS.nextLineSetSpacingShowText
    ) {
      const hiddenReason =
        state.textRenderMode === 3
          ? "Invisible rendering mode (Tr=3)"
          : state.alpha <= 0.02
            ? "Zero-opacity text (alpha=0)"
            : state.isNearWhite
              ? "White / camouflaged text"
              : null;

      if (hiddenReason) {
        const text = decodeGlyphs(args?.[0]).trim();
        if (text) hiddenChunks.push({ text, reason: hiddenReason });
      }
    }
  }

  const merged: Array<{ text: string; reason: string }> = [];
  for (const chunk of hiddenChunks) {
    const prev = merged[merged.length - 1];
    if (prev && prev.reason === chunk.reason && prev.text.length < 120) {
      prev.text = `${prev.text} ${chunk.text}`.trim();
    } else {
      merged.push({ ...chunk });
    }
  }
  return merged;
};

export interface ScanPdfOptions {
  customTerms?: readonly string[];
  enabledCategories?: ReadonlySet<AutoDetectCategory>;
  ocrMode?: OcrScanMode;
  onStatus?: (status: string) => void;
}

/**
 * Scan a PDF completely client-side for PII, custom phrases, OCR text inside
 * embedded images/scans, hidden metadata, and invisible text.
 */
export const scanPdfForPii = async (
  bytes: Uint8Array,
  options: ScanPdfOptions = {},
): Promise<RedactScanResult> => {
  const customTerms = options.customTerms ?? [];
  const enabledCategories = options.enabledCategories ?? DEFAULT_ENABLED_SET;
  const ocrMode = options.ocrMode ?? "all";

  options.onStatus?.("Inspecting metadata and text layer…");
  const rawMetadata = await readPdfMetadata(bytes);
  const metadataFindings: MetadataFinding[] = [];
  const metaFields: Array<[keyof Omit<PdfMetadata, "hasXmpMetadata">, string]> = [
    ["title", "Title"],
    ["author", "Author"],
    ["subject", "Subject"],
    ["keywords", "Keywords"],
    ["creator", "Creator"],
    ["producer", "Producer"],
    ["creationDate", "Creation Date"],
    ["modificationDate", "Modification Date"],
  ];
  for (const [key, label] of metaFields) {
    const val = rawMetadata[key];
    if (val) metadataFindings.push({ key, label, value: val });
  }
  if (rawMetadata.hasXmpMetadata) {
    metadataFindings.push({
      key: "xmp",
      label: "Hidden XMP Stream",
      value: "Embedded XML metadata catalog present",
    });
  }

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

  const findings: PiiFinding[] = [];
  let pageCount = 0;
  let ocrPagesRead = 0;

  try {
    const doc = await loadingTask.promise;
    pageCount = doc.numPages;
    const pagesWithNoText = new Set<number>();

    for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
      const page = await doc.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1 });
      const textContent = await page.getTextContent();

      interface RawItemBox {
        str: string;
        x: number;
        y: number;
        width: number;
        height: number;
        baselineY: number;
        offPage: boolean;
        tiny: boolean;
      }

      const positioned: RawItemBox[] = [];
      for (const entry of textContent.items) {
        if (!("str" in entry) || !entry.str) continue;
        const tx = pdfjs.Util.transform(viewport.transform, entry.transform);
        const fontHeight = Math.hypot(tx[2], tx[3]) || entry.height || 10;
        const x = tx[4];
        const baselineY = tx[5];
        const y = baselineY - fontHeight * 0.85;
        const width = Math.max(entry.width, 0.5);
        const height = Math.max(fontHeight * 1.1, 1);

        const offPage =
          x + width < 0 || x > viewport.width || y + height < 0 || y > viewport.height;
        const tiny = fontHeight < 1.5;

        positioned.push({
          str: entry.str,
          x,
          y,
          width,
          height,
          baselineY,
          offPage,
          tiny,
        });
      }

      if (positioned.every((p) => p.str.trim().length === 0)) {
        pagesWithNoText.add(pageNumber);
      }

      for (const item of positioned) {
        if ((item.offPage || item.tiny) && item.str.trim().length > 0) {
          findings.push({
            id: crypto.randomUUID(),
            category: "invisible-text",
            pageNumber,
            preview: maskSensitiveValue(item.str, "custom"),
            value: item.str,
            detail: item.tiny
              ? `Microscopic text (${item.height.toFixed(1)}pt)`
              : "Off-page hidden text",
            source: "invisible",
            boxes: item.offPage
              ? []
              : [
                  {
                    xPct: clamp01(item.x / viewport.width),
                    yPct: clamp01(item.y / viewport.height),
                    widthPct: clamp01(item.width / viewport.width),
                    heightPct: clamp01(item.height / viewport.height),
                  },
                ],
            selected: true,
          });
        }
      }

      const opHidden = await detectInvisibleTextFromOperators(page, pdfjs.OPS);
      for (const chunk of opHidden) {
        const matchingItem = positioned.find((p) => p.str.includes(chunk.text.slice(0, 12)));
        findings.push({
          id: crypto.randomUUID(),
          category: "invisible-text",
          pageNumber,
          preview: maskSensitiveValue(chunk.text, "custom"),
          value: chunk.text,
          detail: chunk.reason,
          source: "invisible",
          boxes: matchingItem
            ? [
                {
                  xPct: clamp01(matchingItem.x / viewport.width),
                  yPct: clamp01(matchingItem.y / viewport.height),
                  widthPct: clamp01(matchingItem.width / viewport.width),
                  heightPct: clamp01(matchingItem.height / viewport.height),
                },
              ]
            : [],
          selected: true,
        });
      }

      // Group text items into visual lines (sorted top-to-bottom, left-to-right).
      const sorted = [...positioned].sort(
        (a, b) => a.baselineY - b.baselineY || a.x - b.x,
      );
      const lines: Array<{ baselineY: number; avgHeight: number; items: RawItemBox[] }> = [];
      for (const item of sorted) {
        const last = lines[lines.length - 1];
        if (last && Math.abs(item.baselineY - last.baselineY) <= Math.max(3, last.avgHeight * 0.45)) {
          last.items.push(item);
        } else {
          lines.push({ baselineY: item.baselineY, avgHeight: item.height, items: [item] });
        }
      }

      for (const line of lines) {
        line.items.sort((a, b) => a.x - b.x);
        const visualLine: VisualLine = { text: "", segments: [] };

        for (const item of line.items) {
          const prev = visualLine.segments[visualLine.segments.length - 1];
          if (prev) {
            const gap = item.x - (prev.x + prev.width);
            if (
              gap > Math.max(1.5, item.height * 0.15) &&
              !visualLine.text.endsWith(" ") &&
              !item.str.startsWith(" ")
            ) {
              visualLine.text += " ";
            }
          }
          const startChar = visualLine.text.length;
          visualLine.text += item.str;
          const endChar = visualLine.text.length;
          visualLine.segments.push({
            startChar,
            endChar,
            x: item.x,
            y: item.y,
            width: item.width,
            height: item.height,
          });
        }

        const matches = detectPiiInText(visualLine.text, customTerms, enabledCategories);
        for (const match of matches) {
          const boxes = mergeBoxesToBounds(
            sliceBoxFromSegments(
              visualLine.segments,
              match.start,
              match.end,
              viewport.width,
              viewport.height,
            ),
          );
          findings.push({
            id: crypto.randomUUID(),
            category: match.category,
            pageNumber,
            preview: match.value,
            value: match.value,
            detail: match.detail,
            source: "text",
            boxes,
            selected: true,
          });
        }
      }

      page.cleanup();
    }

    // OCR scan for embedded images, screenshots, or scanned pages.
    const ocrTargets: number[] = [];
    for (let p = 1; p <= doc.numPages; p += 1) {
      if (ocrMode === "all" || (ocrMode === "scanned-only" && pagesWithNoText.has(p))) {
        ocrTargets.push(p);
      }
    }

    if (ocrTargets.length > 0) {
      options.onStatus?.("Loading in-browser OCR model…");
      const { createWorker } = await import("tesseract.js");
      let currentPage = ocrTargets[0];
      const worker = await createWorker("eng", 1, {
        logger: (msg) => {
          if (typeof msg.progress === "number" && msg.status === "recognizing text") {
            options.onStatus?.(
              `Reading text inside images (page ${currentPage} of ${doc.numPages} · ${Math.round(msg.progress * 100)}%)…`,
            );
          }
        },
      });

      try {
        const ocrScale = dpiToScale(200);
        for (const pageNumber of ocrTargets) {
          currentPage = pageNumber;
          options.onStatus?.(`OCR scanning page ${pageNumber} of ${doc.numPages}…`);
          const page = await doc.getPage(pageNumber);
          const viewport = page.getViewport({ scale: ocrScale });
          const canvas = document.createElement("canvas");
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            await page.render({ canvas, viewport }).promise;
            const res = await worker.recognize(canvas, undefined, { blocks: true });
            ocrPagesRead += 1;

            for (const block of res.data.blocks ?? []) {
              for (const para of block.paragraphs) {
                for (const line of para.lines) {
                  const visualLine: VisualLine = { text: "", segments: [] };
                  for (const word of line.words) {
                    const cleanWord = word.text.trim();
                    if (!cleanWord) continue;
                    if (visualLine.text.length > 0) visualLine.text += " ";
                    const startChar = visualLine.text.length;
                    visualLine.text += cleanWord;
                    const endChar = visualLine.text.length;
                    visualLine.segments.push({
                      startChar,
                      endChar,
                      x: word.bbox.x0,
                      y: word.bbox.y0,
                      width: Math.max(1, word.bbox.x1 - word.bbox.x0),
                      height: Math.max(1, word.bbox.y1 - word.bbox.y0),
                    });
                  }

                  const matches = detectPiiInText(
                    visualLine.text,
                    customTerms,
                    enabledCategories,
                  );
                  for (const match of matches) {
                    const boxes = mergeBoxesToBounds(
                      sliceBoxFromSegments(
                        visualLine.segments,
                        match.start,
                        match.end,
                        canvas.width,
                        canvas.height,
                      ),
                    );
                    if (boxes.length === 0) continue;

                    // Avoid duplicate mark if the exact same area was already caught by text layer.
                    const alreadyMarked = findings.some(
                      (existing) =>
                        existing.pageNumber === pageNumber &&
                        existing.boxes.some((eb) =>
                          boxes.some((nb) => boxesOverlapSignificantly(eb, nb)),
                        ),
                    );
                    if (!alreadyMarked) {
                      findings.push({
                        id: crypto.randomUUID(),
                        category: match.category,
                        pageNumber,
                        preview: match.value,
                        value: match.value,
                        detail: `${match.detail} · OCR`,
                        source: "ocr",
                        boxes,
                        selected: true,
                      });
                    }
                  }
                }
              }
            }
          }
          page.cleanup();
          canvas.width = 0;
          canvas.height = 0;
        }
      } finally {
        await worker.terminate();
      }
    }
  } finally {
    await loadingTask.destroy();
  }

  return {
    findings,
    metadataFindings,
    hasXmpMetadata: rawMetadata.hasXmpMetadata,
    pageCount,
    ocrPagesRead,
    rawMetadata,
  };
};

export interface ManualRedactionBox extends NormalizedBox {
  id: string;
  pageNumber: number;
}

export interface ApplyRedactionOptions {
  dpi?: number;
  barColor?: string;
  boxesByPage: Map<number, NormalizedBox[]>;
  onProgress?: (done: number, total: number) => void;
}

/**
 * Produce a pixel-perfect, permanently redacted PDF.
 *
 * Every page is rasterised at `dpi`, opaque redaction boxes are painted into
 * the bitmap pixels, and a brand-new PDF is assembled with `updateMetadata: false`
 * so zero underlying text streams, zero invisible text, and zero hidden metadata survive.
 */
export const exportRedactedPdf = async (
  bytes: Uint8Array,
  { dpi = 200, barColor = "#000000", boxesByPage, onProgress }: ApplyRedactionOptions,
): Promise<Uint8Array> => {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.mjs",
    import.meta.url,
  ).toString();
  const assetsBase = `${import.meta.env.BASE_URL}pdfjs/`;

  const { PDFDocument } = await loadPdfLib();
  const out = await PDFDocument.create({ updateMetadata: false });
  const scale = dpiToScale(dpi);

  const loadingTask = pdfjs.getDocument({
    data: bytes.slice(),
    cMapUrl: `${assetsBase}cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${assetsBase}standard_fonts/`,
    wasmUrl: `${assetsBase}wasm/`,
  });

  try {
    const doc = await loadingTask.promise;
    for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
      const page = await doc.getPage(pageNumber);
      const baseViewport = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not get a 2D canvas context.");

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvas, viewport }).promise;

      const pageBoxes = boxesByPage.get(pageNumber) ?? [];
      ctx.fillStyle = barColor;
      for (const box of pageBoxes) {
        ctx.fillRect(
          Math.floor(box.xPct * canvas.width),
          Math.floor(box.yPct * canvas.height),
          Math.ceil(box.widthPct * canvas.width),
          Math.ceil(box.heightPct * canvas.height),
        );
      }

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (result) => (result ? resolve(result) : reject(new Error("Could not encode redacted page."))),
          "image/png",
        );
      });

      const png = await out.embedPng(new Uint8Array(await blob.arrayBuffer()));
      const target = out.addPage([baseViewport.width, baseViewport.height]);
      target.drawImage(png, {
        x: 0,
        y: 0,
        width: baseViewport.width,
        height: baseViewport.height,
      });

      page.cleanup();
      canvas.width = 0;
      canvas.height = 0;
      onProgress?.(pageNumber, doc.numPages);
    }
  } finally {
    await loadingTask.destroy();
  }

  return out.save({ useObjectStreams: true, objectsPerTick: 200 });
};
