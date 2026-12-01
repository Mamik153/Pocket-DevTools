/**
 * Shared PDF logic. Every heavy library (@cantoo/pdf-lib, pdfjs-dist, fflate) is
 * loaded through a dynamic import inside this module so it stays out of the
 * initial bundle. Nothing here performs network I/O — all work is local.
 */

import { sniffImageFormat } from "@/lib/image";

/** A PDF must start with "%PDF-". Extension and MIME type are attacker-controlled. */
export const isPdfBytes = (bytes: Uint8Array): boolean => {
  const header = "%PDF-";
  if (bytes.length < header.length) return false;
  for (let index = 0; index < header.length; index += 1) {
    if (bytes[index] !== header.charCodeAt(index)) return false;
  }
  return true;
};

/** Move one item within a list, returning a new array. `to` is clamped into range. */
export const moveItem = <T,>(items: readonly T[], from: number, to: number): T[] => {
  const next = [...items];
  if (from < 0 || from >= next.length) return next;
  const target = Math.min(Math.max(to, 0), next.length - 1);
  const [moved] = next.splice(from, 1);
  next.splice(target, 0, moved);
  return next;
};

/** pdf.js viewport scale. A PDF user space unit is 1/72 inch, so 72 DPI is 1x. */
export const dpiToScale = (dpi: number): number => dpi / 72;

export const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

/**
 * Compression can make a file bigger — object streams add overhead that a small
 * document never recovers. Measured: an 878-byte PDF saved back at 884 bytes.
 * Never hand the user a larger file labelled "compressed".
 */
export const pickSmaller = (
  original: Uint8Array,
  candidate: Uint8Array,
): { bytes: Uint8Array; saved: number } =>
  candidate.length < original.length
    ? { bytes: candidate, saved: original.length - candidate.length }
    : { bytes: original, saved: 0 };

export type PdfLib = typeof import("@cantoo/pdf-lib");

let pdfLibPromise: Promise<PdfLib> | null = null;

/** Load @cantoo/pdf-lib once, lazily. Keeps ~1MB out of the initial bundle. */
export const loadPdfLib = (): Promise<PdfLib> => {
  pdfLibPromise ??= import("@cantoo/pdf-lib");
  return pdfLibPromise;
};

export interface PdfInfo {
  pageCount: number;
  isEncrypted: boolean;
}

/** Read page count and encryption status without needing a password. */
export const inspectPdf = async (bytes: Uint8Array): Promise<PdfInfo> => {
  const { PDFDocument } = await loadPdfLib();
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  return { pageCount: doc.getPageCount(), isEncrypted: doc.isEncrypted };
};

/** Concatenate PDFs in the order given. Progress fires once per input file. */
export const mergePdfs = async (
  files: readonly Uint8Array[],
  onProgress?: (done: number, total: number) => void,
): Promise<Uint8Array> => {
  const { PDFDocument } = await loadPdfLib();
  const out = await PDFDocument.create();
  for (let index = 0; index < files.length; index += 1) {
    const source = await PDFDocument.load(files[index]);
    const pages = await out.copyPages(source, source.getPageIndices());
    pages.forEach((page) => out.addPage(page));
    onProgress?.(index + 1, files.length);
  }
  // ponytail: objectsPerTick yields to the event loop, which is enough for
  // ordinary files but still runs on the main thread. Move save() into a Web
  // Worker if merging very large PDFs measurably janks the UI.
  return out.save({ useObjectStreams: true, objectsPerTick: 200 });
};

export interface PdfPageReference {
  bytes: Uint8Array;
  pageIndex: number;
}

/**
 * Assemble a PDF from an arbitrary ordered list of `(bytes, pageIndex)` entries,
 * caching each parsed source document so interleaved pages from the same file
 * are only loaded once.
 */
export const mergePdfPages = async (
  pages: readonly PdfPageReference[],
  onProgress?: (done: number, total: number) => void,
): Promise<Uint8Array> => {
  const { PDFDocument } = await loadPdfLib();
  const out = await PDFDocument.create();
  const cache = new Map<Uint8Array, Awaited<ReturnType<typeof PDFDocument.load>>>();

  for (let index = 0; index < pages.length; index += 1) {
    const entry = pages[index];
    let source = cache.get(entry.bytes);
    if (!source) {
      source = await PDFDocument.load(entry.bytes);
      cache.set(entry.bytes, source);
    }
    const [copied] = await out.copyPages(source, [entry.pageIndex]);
    out.addPage(copied);
    onProgress?.(index + 1, pages.length);
  }

  return out.save({ useObjectStreams: true, objectsPerTick: 200 });
};

/** True if the bytes still refuse a plain, optionless load. */
const isStillEncrypted = async (bytes: Uint8Array): Promise<boolean> => {
  const { PDFDocument } = await loadPdfLib();
  try {
    await PDFDocument.load(bytes);
    return false;
  } catch {
    return true;
  }
};

/**
 * Decrypt and return an unencrypted copy.
 *
 * Loading with the right password and calling save() is NOT enough: the original
 * encryption dictionary survives as an orphaned indirect object, and the output
 * reloads as encrypted. Verified experimentally against generated fixtures.
 *
 * Tier 1 deletes that dictionary, preserving the object graph so outlines,
 * bookmarks, form fields — and any pre-existing malformed-but-referenced objects
 * from older generators — survive untouched. Tier 2 rebuilds page-by-page, which
 * always clears encryption but drops those structures — hence `rebuilt`, which
 * the UI surfaces.
 */
export const decryptPdf = async (
  bytes: Uint8Array,
  password: string,
): Promise<{ bytes: Uint8Array; rebuilt: boolean }> => {
  const { PDFDocument, PDFDict, PDFName } = await loadPdfLib();

  // Throws on a wrong password — callers surface that as an inline field error.
  const doc = await PDFDocument.load(bytes, { password });

  doc.context.trailerInfo.Encrypt = undefined;
  for (const [ref, object] of doc.context.enumerateIndirectObjects()) {
    const isEncryptionDict =
      object instanceof PDFDict && object.get(PDFName.of("Filter")) === PDFName.of("Standard");
    if (isEncryptionDict) {
      doc.context.delete(ref);
    }
  }

  const stripped = await doc.save({ useObjectStreams: true, objectsPerTick: 200 });
  if (!(await isStillEncrypted(stripped))) return { bytes: stripped, rebuilt: false };

  const reloaded = await PDFDocument.load(bytes, { password });
  return { bytes: await mergePdfsFromDocument(reloaded), rebuilt: true };
};

/** Page-level rebuild. Shared by the decrypt fallback. */
const mergePdfsFromDocument = async (
  source: Awaited<ReturnType<PdfLib["PDFDocument"]["load"]>>,
): Promise<Uint8Array> => {
  const { PDFDocument } = await loadPdfLib();
  const out = await PDFDocument.create();
  const pages = await out.copyPages(source, source.getPageIndices());
  pages.forEach((page) => out.addPage(page));
  return out.save({ useObjectStreams: true, objectsPerTick: 200 });
};

/**
 * Lossless pass: drop orphaned objects and incremental-update history, then
 * recompress. Text, links and searchability all survive. Often saves nothing.
 */
export const compressLossless = async (
  bytes: Uint8Array,
): Promise<{ bytes: Uint8Array; saved: number }> => {
  const { PDFDocument } = await loadPdfLib();
  const doc = await PDFDocument.load(bytes);
  const candidate = await doc.save({
    useObjectStreams: true,
    rewrite: true,
    objectsPerTick: 200,
  });
  return pickSmaller(bytes, candidate);
};

/** Trigger a browser download of PDF bytes. Thin wrapper around downloadBlob. */
export const downloadBytes = (bytes: Uint8Array, filename: string): void => {
  downloadBlob(new Blob([bytes as BlobPart], { type: "application/pdf" }), filename);
};

export interface RenderedPage {
  pageNumber: number;
  blob: Blob;
  url: string;
}

export interface RenderOptions {
  dpi: number;
  format: "png" | "jpeg";
  /** JPEG only, 0–1. Ignored for PNG. */
  quality: number;
  onProgress?: (done: number, total: number) => void;
}

/** Render every page to an image. Uses pdf.js, which does its work in a worker. */
export const renderPdfToImages = async (
  bytes: Uint8Array,
  { dpi, format, quality, onProgress }: RenderOptions,
): Promise<RenderedPage[]> => {
  const pdfjs = await import("pdfjs-dist");
  // Vite resolves this to a hashed worker asset at build time.
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.mjs",
    import.meta.url,
  ).toString();

  // Without these, pdf.js's binary data factory throws instead of fetching, and
  // CJK text (unembedded, CMap-based) plus JPEG2000/JBIG2 images render as
  // silently blank pages. Assets are copied from pdfjs-dist at build time by
  // scripts/copy-pdfjs-assets.mjs. BASE_URL keeps this correct under a sub-path deploy.
  const assetsBase = `${import.meta.env.BASE_URL}pdfjs/`;

  // pdf.js takes ownership of the buffer, so hand it a copy.
  const loadingTask = pdfjs.getDocument({
    data: bytes.slice(),
    cMapUrl: `${assetsBase}cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${assetsBase}standard_fonts/`,
    wasmUrl: `${assetsBase}wasm/`,
  });
  const scale = dpiToScale(dpi);
  const mimeType = format === "png" ? "image/png" : "image/jpeg";
  const pages: RenderedPage[] = [];

  try {
    // Awaiting loadingTask.promise inside the try means a rejection here (e.g.
    // a locked PDF throwing PasswordException) still runs the finally below,
    // instead of leaking the PDFWorker that getDocument() spins up synchronously.
    const doc = await loadingTask.promise;
    try {
      for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
        const page = await doc.getPage(pageNumber);
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);

        // pdf.js v6: `canvas` is the required parameter and `canvasContext` is the
        // legacy one. Passing both is ambiguous — the type docs state that if the
        // context is used, `canvas` must be null. Pass the canvas alone.
        await page.render({ canvas, viewport }).promise;

        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (result) => (result ? resolve(result) : reject(new Error("Could not encode the page."))),
            mimeType,
            format === "jpeg" ? quality : undefined,
          );
        });

        pages.push({ pageNumber, blob, url: URL.createObjectURL(blob) });
        page.cleanup();
        // Zero the canvas so a long document does not accumulate memory.
        canvas.width = 0;
        canvas.height = 0;
        onProgress?.(pageNumber, doc.numPages);
      }
    } catch (error) {
      // A page failing partway through (e.g. page 5 of 10) leaves earlier
      // pages' object URLs live with no reference left to revoke them. Revoke
      // what was already created before propagating the failure.
      pages.forEach((page) => URL.revokeObjectURL(page.url));
      throw error;
    }
  } finally {
    // PDFDocumentProxy has no destroy() of its own; only the loading task does.
    await loadingTask.destroy();
  }

  return pages;
};

/** Store-only ZIP. The images are already compressed, so deflate would only cost time. */
export const zipFiles = async (
  entries: Array<{ name: string; blob: Blob }>,
): Promise<Uint8Array> => {
  const { zipSync } = await import("fflate");
  const payload: Record<string, [Uint8Array, { level: 0 }]> = {};
  for (const entry of entries) {
    payload[entry.name] = [new Uint8Array(await entry.blob.arrayBuffer()), { level: 0 }];
  }
  return zipSync(payload);
};

export const downloadBlob = (blob: Blob, filename: string): void => {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
};

/**
 * Raster compression: render each page to JPEG and rebuild the document from
 * those images at the original page size. Big savings on scans; the text stops
 * being text. This is renderPdfToImages piped into a pdf-lib rebuild.
 */
export const compressAggressive = async (
  bytes: Uint8Array,
  {
    dpi,
    quality,
    onProgress,
  }: { dpi: number; quality: number; onProgress?: (done: number, total: number) => void },
): Promise<{ bytes: Uint8Array; saved: number }> => {
  const { PDFDocument } = await loadPdfLib();
  const pages = await renderPdfToImages(bytes, { dpi, format: "jpeg", quality, onProgress });

  try {
    const out = await PDFDocument.create();
    const scale = dpiToScale(dpi);
    for (const page of pages) {
      const jpeg = await out.embedJpg(new Uint8Array(await page.blob.arrayBuffer()));
      // Divide by scale to restore the original page dimensions in PDF units.
      const width = jpeg.width / scale;
      const height = jpeg.height / scale;
      const target = out.addPage([width, height]);
      target.drawImage(jpeg, { x: 0, y: 0, width, height });
    }
    const candidate = await out.save({ useObjectStreams: true, objectsPerTick: 200 });
    return pickSmaller(bytes, candidate);
  } finally {
    pages.forEach((page) => URL.revokeObjectURL(page.url));
  }
};

/**
 * Browsers report image pixels at 96 DPI; a PDF point is 1/72 inch. Converting
 * keeps a 96 DPI screen image the same physical size on the page.
 */
export const pxToPoints = (px: number): number => (px * 72) / 96;

/**
 * Build a PDF from images, one image per page, each page sized to its own image.
 *
 * ponytail: no page-size options — every page simply matches its image, so
 * nothing is letterboxed or cropped. Add A4/Letter/fit presets if someone
 * actually wants printable uniform pages.
 */
export const imagesToPdf = async (
  images: readonly Uint8Array[],
  onProgress?: (done: number, total: number) => void,
): Promise<Uint8Array> => {
  const { PDFDocument } = await loadPdfLib();
  const out = await PDFDocument.create();

  for (let index = 0; index < images.length; index += 1) {
    const source = images[index];
    const format = sniffImageFormat(source);
    // Anything pdf-lib cannot embed goes through the browser's own decoder and
    // comes back out as JPEG. That covers GIF, BMP, WebP and AVIF.
    const embedded =
      format === "png"
        ? await out.embedPng(source)
        : await out.embedJpg(format === "jpeg" ? source : await reencodeToJpeg(source));

    const width = pxToPoints(embedded.width);
    const height = pxToPoints(embedded.height);
    const page = out.addPage([width, height]);
    page.drawImage(embedded, { x: 0, y: 0, width, height });
    onProgress?.(index + 1, images.length);
  }

  return out.save({ useObjectStreams: true, objectsPerTick: 200 });
};

/** Decode with the browser and re-encode as JPEG, for formats pdf-lib cannot embed. */
const reencodeToJpeg = async (bytes: Uint8Array): Promise<Uint8Array> => {
  const bitmap = await createImageBitmap(new Blob([bytes as BlobPart]));
  try {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not get a 2D canvas context.");
    // White ground: JPEG has no alpha, and transparent pixels would go black.
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => (result ? resolve(result) : reject(new Error("Could not encode the image."))),
        "image/jpeg",
        0.92,
      );
    });
    canvas.width = 0;
    canvas.height = 0;
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    bitmap.close();
  }
};

export interface PreviewPage {
  pageNumber: number;
  /** Original PDF page width in points (1/72 inch). */
  pdfWidth: number;
  /** Original PDF page height in points (1/72 inch). */
  pdfHeight: number;
  /** Page rotation in degrees (0, 90, 180, 270). */
  rotation: number;
  blob: Blob;
  url: string;
}

/**
 * Render pages to PNG data URLs / object URLs while also reporting each page's
 * native PDF user-space dimensions (points) so interactive overlays (Redact,
 * Sign, Fill, Watermark) map screen coordinates accurately back to PDF points.
 */
export const renderPdfPagesWithMetrics = async (
  bytes: Uint8Array,
  { dpi = 144, onProgress }: { dpi?: number; onProgress?: (done: number, total: number) => void } = {},
): Promise<PreviewPage[]> => {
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
  const scale = dpiToScale(dpi);
  const pages: PreviewPage[] = [];

  try {
    const doc = await loadingTask.promise;
    try {
      for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
        const page = await doc.getPage(pageNumber);
        const baseViewport = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await page.render({ canvas, viewport }).promise;

        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (result) => (result ? resolve(result) : reject(new Error("Could not encode the page."))),
            "image/png",
          );
        });

        pages.push({
          pageNumber,
          pdfWidth: baseViewport.width,
          pdfHeight: baseViewport.height,
          rotation: page.rotate,
          blob,
          url: URL.createObjectURL(blob),
        });
        page.cleanup();
        canvas.width = 0;
        canvas.height = 0;
        onProgress?.(pageNumber, doc.numPages);
      }
    } catch (error) {
      pages.forEach((page) => URL.revokeObjectURL(page.url));
      throw error;
    }
  } finally {
    await loadingTask.destroy();
  }

  return pages;
};

export interface EncryptPdfPermissions {
  printing: "none" | "lowResolution" | "highResolution";
  copying: boolean;
  modifying: boolean;
  annotating: boolean;
  fillingForms: boolean;
  contentAccessibility: boolean;
  documentAssembly: boolean;
}

export interface EncryptPdfOptions {
  userPassword?: string;
  ownerPassword?: string;
  permissions: EncryptPdfPermissions;
}

/**
 * Encrypt a PDF with user/owner passwords and granular permissions.
 * Requires at least one non-empty password.
 */
export const encryptPdf = async (
  bytes: Uint8Array,
  options: EncryptPdfOptions,
): Promise<Uint8Array> => {
  const userPassword = options.userPassword ?? "";
  const ownerPassword = options.ownerPassword ?? "";
  if (!userPassword && !ownerPassword) {
    throw new Error("Enter at least a user password or an owner password.");
  }

  const { PDFDocument } = await loadPdfLib();
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });

  doc.encrypt({
    userPassword: userPassword || undefined,
    ownerPassword: ownerPassword || userPassword,
    permissions: {
      printing:
        options.permissions.printing === "none" ? false : options.permissions.printing,
      copying: options.permissions.copying,
      modifying: options.permissions.modifying,
      annotating: options.permissions.annotating,
      fillingForms: options.permissions.fillingForms,
      contentAccessibility: options.permissions.contentAccessibility,
      documentAssembly: options.permissions.documentAssembly,
    },
  });

  return doc.save({ useObjectStreams: true, objectsPerTick: 200 });
};

export interface PdfMetadata {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  creationDate: string;
  modificationDate: string;
  hasXmpMetadata: boolean;
}

const toIsoDateInput = (date: Date | undefined): string => {
  if (!date || Number.isNaN(date.getTime())) return "";
  // Format as YYYY-MM-DDTHH:mm for datetime-local inputs, preserving UTC/ISO accurately.
  return date.toISOString().slice(0, 16);
};

/** Read PDF Info dictionary metadata and check for an XMP catalog stream. */
export const readPdfMetadata = async (bytes: Uint8Array): Promise<PdfMetadata> => {
  const { PDFDocument, PDFName } = await loadPdfLib();
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const hasXmpMetadata = doc.catalog.has(PDFName.of("Metadata"));

  return {
    title: doc.getTitle() ?? "",
    author: doc.getAuthor() ?? "",
    subject: doc.getSubject() ?? "",
    keywords: doc.getKeywords() ?? "",
    creator: doc.getCreator() ?? "",
    producer: doc.getProducer() ?? "",
    creationDate: toIsoDateInput(doc.getCreationDate()),
    modificationDate: toIsoDateInput(doc.getModificationDate()),
    hasXmpMetadata,
  };
};

/**
 * Update or clear PDF Info dictionary metadata and optionally strip the
 * catalog's hidden XMP `/Metadata` XML stream.
 */
export const updatePdfMetadata = async (
  bytes: Uint8Array,
  metadata: Omit<PdfMetadata, "hasXmpMetadata">,
  { stripXmp = false }: { stripXmp?: boolean } = {},
): Promise<Uint8Array> => {
  const { PDFDocument, PDFDict, PDFName } = await loadPdfLib();
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const existingInfo = doc.context.lookup(doc.context.trailerInfo.Info);
  const infoDict = existingInfo instanceof PDFDict ? existingInfo : undefined;

  const setOrClearInfo = (key: string, value: string) => {
    if (value.trim() === "") {
      infoDict?.delete(PDFName.of(key));
    } else if (key === "Title") {
      doc.setTitle(value);
    } else if (key === "Author") {
      doc.setAuthor(value);
    } else if (key === "Subject") {
      doc.setSubject(value);
    } else if (key === "Keywords") {
      doc.setKeywords(
        value
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
      );
    } else if (key === "Creator") {
      doc.setCreator(value);
    } else if (key === "Producer") {
      doc.setProducer(value);
    }
  };

  setOrClearInfo("Title", metadata.title);
  setOrClearInfo("Author", metadata.author);
  setOrClearInfo("Subject", metadata.subject);
  setOrClearInfo("Keywords", metadata.keywords);
  setOrClearInfo("Creator", metadata.creator);
  setOrClearInfo("Producer", metadata.producer);

  if (metadata.creationDate.trim()) {
    const parsed = new Date(metadata.creationDate);
    if (!Number.isNaN(parsed.getTime())) doc.setCreationDate(parsed);
  } else {
    infoDict?.delete(PDFName.of("CreationDate"));
  }

  if (metadata.modificationDate.trim()) {
    const parsed = new Date(metadata.modificationDate);
    if (!Number.isNaN(parsed.getTime())) doc.setModificationDate(parsed);
  } else {
    infoDict?.delete(PDFName.of("ModDate"));
  }

  if (stripXmp) {
    const metaRef = doc.catalog.get(PDFName.of("Metadata"));
    if (metaRef) {
      doc.catalog.delete(PDFName.of("Metadata"));
      if ("objectNumber" in metaRef) {
        doc.context.delete(metaRef as Parameters<typeof doc.context.delete>[0]);
      }
    }
  }

  return doc.save({ useObjectStreams: true, objectsPerTick: 200 });
};

export type WatermarkPattern =
  | "center"
  | "tiled"
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right";

export type WatermarkFontFamily = "sans" | "serif" | "mono";

export interface WatermarkOptions {
  text: string;
  pattern: WatermarkPattern;
  colorHex: string;
  fontSize: number;
  opacity: number;
  rotationDeg: number;
  fontFamily: WatermarkFontFamily;
  bold: boolean;
  /** 1-based page numbers; empty/undefined applies to all pages. */
  pageNumbers?: number[];
  /** Tiled spacing multiplier (1 = normal, 0.7 = dense, 1.5 = sparse). */
  tileSpacing?: number;
}

export const parseHexColor = (hex: string): { r: number; g: number; b: number } => {
  const clean = hex.replace(/^#/, "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((ch) => ch + ch)
          .join("")
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return { r: 0.4, g: 0.45, b: 0.55 };
  }
  return {
    r: parseInt(full.slice(0, 2), 16) / 255,
    g: parseInt(full.slice(2, 4), 16) / 255,
    b: parseInt(full.slice(4, 6), 16) / 255,
  };
};

/** Parse 1-based page range strings like "1-3, 5, 7-9" into sorted unique numbers. */
export const parsePageRange = (spec: string, totalPages: number): number[] => {
  if (!spec.trim()) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const result = new Set<number>();
  for (const part of spec.split(",")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const rangeMatch = /^(\d+)\s*-\s*(\d+)$/.exec(trimmed);
    if (rangeMatch) {
      const start = Math.max(1, Number(rangeMatch[1]));
      const end = Math.min(totalPages, Number(rangeMatch[2]));
      for (let p = Math.min(start, end); p <= Math.max(start, end); p += 1) {
        if (p >= 1 && p <= totalPages) result.add(p);
      }
    } else if (/^\d+$/.test(trimmed)) {
      const p = Number(trimmed);
      if (p >= 1 && p <= totalPages) result.add(p);
    }
  }
  return Array.from(result).sort((a, b) => a - b);
};

/** Apply a custom text watermark (center, tiled, or corner) onto PDF pages. */
export const watermarkPdf = async (
  bytes: Uint8Array,
  options: WatermarkOptions,
): Promise<Uint8Array> => {
  if (!options.text.trim()) throw new Error("Watermark text cannot be empty.");
  const { PDFDocument, StandardFonts, degrees, rgb } = await loadPdfLib();
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });

  const fontMap: Record<WatermarkFontFamily, [keyof typeof StandardFonts, keyof typeof StandardFonts]> = {
    sans: ["Helvetica", "HelveticaBold"],
    serif: ["TimesRoman", "TimesRomanBold"],
    mono: ["Courier", "CourierBold"],
  };
  const fontKey = fontMap[options.fontFamily][options.bold ? 1 : 0];
  const font = await doc.embedFont(StandardFonts[fontKey]);

  const { r, g, b } = parseHexColor(options.colorHex);
  const color = rgb(r, g, b);
  const textWidth = font.widthOfTextAtSize(options.text, options.fontSize);
  const textHeight = font.heightAtSize(options.fontSize);
  const rad = (options.rotationDeg * Math.PI) / 180;
  const targetPages =
    options.pageNumbers && options.pageNumbers.length > 0
      ? new Set(options.pageNumbers)
      : null;

  const pages = doc.getPages();
  pages.forEach((page, idx) => {
    const pageNumber = idx + 1;
    if (targetPages && !targetPages.has(pageNumber)) return;
    const { width, height } = page.getSize();

    const drawCenteredAt = (cx: number, cy: number, angleDeg: number) => {
      const angleRad = (angleDeg * Math.PI) / 180;
      // Offset from rotated text center back to PDF baseline origin.
      const dx = -textWidth / 2;
      const dy = -textHeight / 3;
      const x = cx + dx * Math.cos(angleRad) - dy * Math.sin(angleRad);
      const y = cy + dx * Math.sin(angleRad) + dy * Math.cos(angleRad);
      page.drawText(options.text, {
        x,
        y,
        size: options.fontSize,
        font,
        color,
        opacity: options.opacity,
        rotate: degrees(angleDeg),
      });
    };

    if (options.pattern === "center") {
      drawCenteredAt(width / 2, height / 2, options.rotationDeg);
    } else if (options.pattern === "tiled") {
      const spacing = options.tileSpacing ?? 1;
      const stepX = Math.max(textWidth + 60, 140) * spacing;
      const stepY = Math.max(textHeight + 90, 120) * spacing;
      const diag = Math.hypot(width, height);
      for (let row = -diag; row <= diag; row += stepY) {
        const offset = Math.round(row / stepY) % 2 === 0 ? 0 : stepX * 0.5;
        for (let col = -diag; col <= diag; col += stepX) {
          const rx = col + offset;
          const ry = row;
          const cx = width / 2 + rx * Math.cos(rad * 0.25) - ry * Math.sin(rad * 0.25);
          const cy = height / 2 + rx * Math.sin(rad * 0.25) + ry * Math.cos(rad * 0.25);
          if (cx > -textWidth && cx < width + textWidth && cy > -textHeight && cy < height + textHeight) {
            drawCenteredAt(cx, cy, options.rotationDeg);
          }
        }
      }
    } else {
      const margin = 36;
      const x =
        options.pattern.endsWith("left")
          ? margin + textWidth / 2
          : width - margin - textWidth / 2;
      const y =
        options.pattern.startsWith("top")
          ? height - margin - textHeight / 2
          : margin + textHeight / 2;
      drawCenteredAt(x, y, options.rotationDeg);
    }
  });

  return doc.save({ useObjectStreams: true, objectsPerTick: 200 });
};

export interface SignaturePlacement {
  pageNumber: number;
  /** Normalized 0..1 coordinates from top-left of the visual page. */
  xPct: number;
  yPct: number;
  widthPct: number;
  heightPct: number;
  pngBytes: Uint8Array;
}

/**
 * Embed PNG signature images onto the requested PDF pages at exact normalized
 * top-left coordinates.
 */
export const signPdf = async (
  bytes: Uint8Array,
  placements: readonly SignaturePlacement[],
): Promise<Uint8Array> => {
  if (placements.length === 0) throw new Error("Place at least one signature on the document.");
  const { PDFDocument } = await loadPdfLib();
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const pages = doc.getPages();

  // Deduplicate identical signature PNG buffers so repeated placements share one XObject.
  const embeddedCache = new Map<Uint8Array, Awaited<ReturnType<typeof doc.embedPng>>>();

  for (const placement of placements) {
    const page = pages[placement.pageNumber - 1];
    if (!page) continue;

    let image = embeddedCache.get(placement.pngBytes);
    if (!image) {
      image = await doc.embedPng(placement.pngBytes);
      embeddedCache.set(placement.pngBytes, image);
    }

    const { width, height } = page.getSize();
    const drawWidth = placement.widthPct * width;
    const drawHeight = placement.heightPct * height;
    const x = placement.xPct * width;
    // Screen yPct is measured from the top edge; PDF origin is bottom-left.
    const y = height - (placement.yPct * height + drawHeight);

    page.drawImage(image, {
      x,
      y,
      width: drawWidth,
      height: drawHeight,
    });
  }

  return doc.save({ useObjectStreams: true, objectsPerTick: 200 });
};

export type FormFieldType = "text" | "checkbox" | "radio" | "dropdown" | "optionlist" | "other";

export interface FormWidgetRect {
  pageNumber: number;
  /** Normalized 0..1 from top-left of the page. */
  xPct: number;
  yPct: number;
  widthPct: number;
  heightPct: number;
}

export interface PdfFormFieldInfo {
  name: string;
  type: FormFieldType;
  multiline: boolean;
  options: string[];
  value: string | boolean | string[];
  widgets: FormWidgetRect[];
}

/** Inspect all AcroForm fields and their page widget positions. */
export const inspectPdfFormFields = async (bytes: Uint8Array): Promise<PdfFormFieldInfo[]> => {
  const {
    PDFDocument,
    PDFTextField,
    PDFCheckBox,
    PDFRadioGroup,
    PDFDropdown,
    PDFOptionList,
    PDFName,
  } = await loadPdfLib();

  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const form = doc.getForm();
  const pages = doc.getPages();

  // Map each page's ref tag to its 1-based page number and size.
  const pageLookup = new Map<string, { pageNumber: number; width: number; height: number }>();
  pages.forEach((page, index) => {
    const { width, height } = page.getSize();
    pageLookup.set(page.ref.toString(), { pageNumber: index + 1, width, height });
  });

  const fields = form.getFields();
  return fields.map((field) => {
    const name = field.getName();
    let type: FormFieldType = "other";
    let multiline = false;
    let options: string[] = [];
    let value: string | boolean | string[] = "";

    if (field instanceof PDFTextField) {
      type = "text";
      multiline = field.isMultiline();
      value = field.getText() ?? "";
    } else if (field instanceof PDFCheckBox) {
      type = "checkbox";
      value = field.isChecked();
    } else if (field instanceof PDFRadioGroup) {
      type = "radio";
      options = field.getOptions();
      value = field.getSelected() ?? "";
    } else if (field instanceof PDFDropdown) {
      type = "dropdown";
      options = field.getOptions();
      value = field.isMultiselect() ? field.getSelected() : (field.getSelected()[0] ?? "");
    } else if (field instanceof PDFOptionList) {
      type = "optionlist";
      options = field.getOptions();
      value = field.getSelected();
    }

    const widgets: FormWidgetRect[] = [];
    for (const widget of field.acroField.getWidgets()) {
      const rect = widget.getRectangle();
      const pageRef = widget.P() ?? widget.dict.get(PDFName.of("P"));
      const pageInfo = pageRef ? pageLookup.get(pageRef.toString()) : undefined;
      // Fallback: if /P is omitted on single-page forms, check if pages have matching Annots.
      const resolvedPage =
        pageInfo ??
        (() => {
          for (let idx = 0; idx < pages.length; idx += 1) {
            const annots = pages[idx].node.Annots();
            if (annots) {
              const size = annots.size();
              for (let a = 0; a < size; a += 1) {
                const entry = annots.get(a);
                if (entry && doc.context.lookup(entry) === widget.dict) {
                  const { width, height } = pages[idx].getSize();
                  return { pageNumber: idx + 1, width, height };
                }
              }
            }
          }
          return pages.length === 1
            ? { pageNumber: 1, ...pages[0].getSize() }
            : undefined;
        })();

      if (resolvedPage && resolvedPage.width > 0 && resolvedPage.height > 0) {
        widgets.push({
          pageNumber: resolvedPage.pageNumber,
          xPct: rect.x / resolvedPage.width,
          yPct: 1 - (rect.y + rect.height) / resolvedPage.height,
          widthPct: rect.width / resolvedPage.width,
          heightPct: rect.height / resolvedPage.height,
        });
      }
    }

    return { name, type, multiline, options, value, widgets };
  });
};

/**
 * Fill AcroForm fields with user-supplied values and optionally flatten (lock)
 * them into static page content so answers render identically in every viewer.
 */
export const fillPdfForm = async (
  bytes: Uint8Array,
  values: Record<string, string | boolean | string[]>,
  { flatten = true }: { flatten?: boolean } = {},
): Promise<Uint8Array> => {
  const {
    PDFDocument,
    PDFTextField,
    PDFCheckBox,
    PDFRadioGroup,
    PDFDropdown,
    PDFOptionList,
    StandardFonts,
  } = await loadPdfLib();

  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const form = doc.getForm();
  const helvetica = await doc.embedFont(StandardFonts.Helvetica);

  for (const field of form.getFields()) {
    const name = field.getName();
    if (!(name in values)) continue;
    const incoming = values[name];

    if (field instanceof PDFTextField) {
      field.setText(typeof incoming === "string" ? incoming : String(incoming ?? ""));
    } else if (field instanceof PDFCheckBox) {
      if (incoming) field.check();
      else field.uncheck();
    } else if (field instanceof PDFRadioGroup) {
      if (typeof incoming === "string" && incoming) {
        field.select(incoming);
      } else {
        field.clear();
      }
    } else if (field instanceof PDFDropdown) {
      if (Array.isArray(incoming)) {
        if (incoming.length > 0) field.select(incoming);
        else field.clear();
      } else if (typeof incoming === "string" && incoming) {
        field.select(incoming);
      } else {
        field.clear();
      }
    } else if (field instanceof PDFOptionList) {
      const list = Array.isArray(incoming) ? incoming : incoming ? [String(incoming)] : [];
      if (list.length > 0) field.select(list);
      else field.clear();
    }
  }

  form.updateFieldAppearances(helvetica);
  if (flatten) {
    form.flatten({ updateFieldAppearances: false });
  }

  return doc.save({
    useObjectStreams: true,
    objectsPerTick: 200,
    updateFieldAppearances: false,
  });
};
