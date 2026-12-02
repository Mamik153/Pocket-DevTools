import {
  decodeImage,
  encodeCanvas,
  releaseCanvas,
  sniffImageFormat,
  splitExtension,
  type DecodedImage,
  type ImageFormat,
} from "@/lib/image";

export type SizeTargetPreset = "2mb" | "1mb" | "500kb" | "custom" | "manual";
export type CustomSizeUnit = "kb" | "mb";
export type ResizeMode = "original" | "dimensions" | "percentage";
export type CompressOutputFormat = "auto" | "jpeg" | "webp" | "png";
export type ResolvedImageFormat = "jpeg" | "webp" | "png";

export const MAX_CANVAS_EDGE_PX = 16384;
export const MIN_COMPRESS_QUALITY = 0.05;
export const MAX_COMPRESS_QUALITY = 0.96;

export const QUICK_SIZE_PRESETS: ReadonlyArray<{
  id: Exclude<SizeTargetPreset, "custom" | "manual">;
  label: string;
  shortLabel: string;
  targetBytes: number;
}> = [
  { id: "2mb", label: "Under 2 MB", shortLabel: "< 2 MB", targetBytes: 2_000_000 },
  { id: "1mb", label: "Under 1 MB", shortLabel: "< 1 MB", targetBytes: 1_000_000 },
  { id: "500kb", label: "Under 500 KB", shortLabel: "< 500 KB", targetBytes: 500_000 },
];

export const DIMENSION_PRESETS: ReadonlyArray<{
  id: string;
  label: string;
  maxWidth: number;
  maxHeight: number;
}> = [
  { id: "4k", label: "4K Ultra HD (3840 px)", maxWidth: 3840, maxHeight: 3840 },
  { id: "fhd", label: "Full HD (1920 px)", maxWidth: 1920, maxHeight: 1920 },
  { id: "hd", label: "HD Ready (1280 px)", maxWidth: 1280, maxHeight: 1280 },
  { id: "web", label: "Web / Blog (1000 px)", maxWidth: 1000, maxHeight: 1000 },
  { id: "thumb", label: "Thumbnail (400 px)", maxWidth: 400, maxHeight: 400 },
];

export interface ResizeOptions {
  mode: ResizeMode;
  width: number | null;
  height: number | null;
  lockAspectRatio: boolean;
  allowUpscale: boolean;
  /** 10-200 when mode === "percentage". */
  percentage: number;
}

export interface ImageCompressSettings {
  sizePreset: SizeTargetPreset;
  customTargetValue: number;
  customTargetUnit: CustomSizeUnit;
  /** 0.1-1.0, used when sizePreset === "manual". */
  manualQuality: number;
  outputFormat: CompressOutputFormat;
  /** CSS colour or null for transparent (JPEG always fills a colour). */
  backdrop: string | null;
  resize: ResizeOptions;
  /**
   * Strictly false by default so selecting "Under 2 MB / 1 MB / 500 KB" keeps
   * the exact resolution. Users can opt in if minimum quality still exceeds target.
   */
  allowDownscaleFallback: boolean;
  svgRenderSize: number;
}

export const DEFAULT_COMPRESS_SETTINGS: ImageCompressSettings = {
  sizePreset: "1mb",
  customTargetValue: 300,
  customTargetUnit: "kb",
  manualQuality: 0.82,
  outputFormat: "auto",
  backdrop: null,
  resize: {
    mode: "original",
    width: null,
    height: null,
    lockAspectRatio: true,
    allowUpscale: false,
    percentage: 75,
  },
  allowDownscaleFallback: false,
  svgRenderSize: 1024,
};

export interface CompressOutcome {
  blob: Blob;
  outputFormat: ResolvedImageFormat;
  originalWidth: number;
  originalHeight: number;
  outputWidth: number;
  outputHeight: number;
  qualityUsed: number | null;
  targetBytes: number | null;
  targetMet: boolean;
  keptOriginal: boolean;
  downscaledToFit: boolean;
}

const MIME_BY_FORMAT: Record<ResolvedImageFormat, string> = {
  jpeg: "image/jpeg",
  webp: "image/webp",
  png: "image/png",
};

export const EXTENSION_BY_FORMAT: Record<ResolvedImageFormat, string> = {
  jpeg: "jpg",
  webp: "webp",
  png: "png",
};

/** Resolve the byte budget for target-size compression, or null in manual mode. */
export const resolveTargetBytes = (settings: ImageCompressSettings): number | null => {
  if (settings.sizePreset === "manual") return null;
  if (settings.sizePreset === "custom") {
    const safeValue = Number.isFinite(settings.customTargetValue)
      ? Math.max(1, settings.customTargetValue)
      : 300;
    const multiplier = settings.customTargetUnit === "mb" ? 1_000_000 : 1_000;
    return Math.max(10_000, Math.round(safeValue * multiplier));
  }
  return QUICK_SIZE_PRESETS.find((preset) => preset.id === settings.sizePreset)?.targetBytes ?? 1_000_000;
};

const clampEdge = (value: number): number =>
  Math.max(1, Math.min(MAX_CANVAS_EDGE_PX, Math.round(value)));

/** Compute output pixel dimensions from source size and resize settings. */
export const computeTargetDimensions = (
  sourceWidth: number,
  sourceHeight: number,
  resize: ResizeOptions,
): { width: number; height: number } => {
  const safeW = Math.max(1, Math.round(sourceWidth));
  const safeH = Math.max(1, Math.round(sourceHeight));

  if (resize.mode === "original") {
    return { width: safeW, height: safeH };
  }

  if (resize.mode === "percentage") {
    const pct = Number.isFinite(resize.percentage) ? Math.max(1, Math.min(400, resize.percentage)) : 100;
    const factor = pct / 100;
    return {
      width: clampEdge(safeW * factor),
      height: clampEdge(safeH * factor),
    };
  }

  const reqW = resize.width && resize.width > 0 ? resize.width : null;
  const reqH = resize.height && resize.height > 0 ? resize.height : null;
  if (!reqW && !reqH) {
    return { width: safeW, height: safeH };
  }

  if (resize.lockAspectRatio) {
    const scaleW = reqW ? reqW / safeW : Number.POSITIVE_INFINITY;
    const scaleH = reqH ? reqH / safeH : Number.POSITIVE_INFINITY;
    let scale = Math.min(scaleW, scaleH);
    if (!Number.isFinite(scale) || scale <= 0) scale = 1;
    if (!resize.allowUpscale) scale = Math.min(1, scale);
    return {
      width: clampEdge(safeW * scale),
      height: clampEdge(safeH * scale),
    };
  }

  const targetW = reqW ? (resize.allowUpscale ? reqW : Math.min(safeW, reqW)) : safeW;
  const targetH = reqH ? (resize.allowUpscale ? reqH : Math.min(safeH, reqH)) : safeH;
  return {
    width: clampEdge(targetW),
    height: clampEdge(targetH),
  };
};

/**
 * Draw decoded image onto a canvas at (targetWidth, targetHeight).
 * Uses stepped 0.5x halving when shrinking > 2x for cleaner downsampling.
 */
const renderToCanvas = (
  decoded: DecodedImage,
  targetWidth: number,
  targetHeight: number,
  backdrop: string | null,
): HTMLCanvasElement => {
  let source: CanvasImageSource = decoded.source;
  let currentWidth = decoded.width;
  let currentHeight = decoded.height;
  const intermediates: HTMLCanvasElement[] = [];

  try {
    while (currentWidth * 0.5 > targetWidth * 1.15 && currentHeight * 0.5 > targetHeight * 1.15) {
      const nextWidth = Math.max(targetWidth, Math.floor(currentWidth * 0.5));
      const nextHeight = Math.max(targetHeight, Math.floor(currentHeight * 0.5));
      const stepCanvas = document.createElement("canvas");
      stepCanvas.width = nextWidth;
      stepCanvas.height = nextHeight;
      const stepCtx = stepCanvas.getContext("2d");
      if (!stepCtx) break;
      stepCtx.imageSmoothingEnabled = true;
      if ("imageSmoothingQuality" in stepCtx) {
        stepCtx.imageSmoothingQuality = "high";
      }
      stepCtx.drawImage(source, 0, 0, nextWidth, nextHeight);
      intermediates.push(stepCanvas);
      source = stepCanvas;
      currentWidth = nextWidth;
      currentHeight = nextHeight;
    }

    const finalCanvas = document.createElement("canvas");
    finalCanvas.width = targetWidth;
    finalCanvas.height = targetHeight;
    const ctx = finalCanvas.getContext("2d");
    if (!ctx) throw new Error("Could not get a 2D canvas context.");
    if (backdrop) {
      ctx.fillStyle = backdrop;
      ctx.fillRect(0, 0, targetWidth, targetHeight);
    }
    ctx.imageSmoothingEnabled = true;
    if ("imageSmoothingQuality" in ctx) {
      ctx.imageSmoothingQuality = "high";
    }
    ctx.drawImage(source, 0, 0, targetWidth, targetHeight);
    return finalCanvas;
  } finally {
    intermediates.forEach(releaseCanvas);
  }
};

const canvasHasTransparency = (canvas: HTMLCanvasElement): boolean => {
  const ctx = canvas.getContext("2d");
  if (!ctx || typeof ctx.getImageData !== "function") return false;
  try {
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 255) return true;
    }
    return false;
  } catch {
    return false;
  }
};

const binarySearchQuality = async (
  canvas: HTMLCanvasElement,
  mime: string,
  targetBytes: number,
  minQuality = MIN_COMPRESS_QUALITY,
  maxQuality = MAX_COMPRESS_QUALITY,
): Promise<{ blob: Blob; qualityUsed: number; targetMet: boolean }> => {
  const highBlob = await encodeCanvas(canvas, mime, maxQuality);
  if (highBlob.size <= targetBytes) {
    return { blob: highBlob, qualityUsed: maxQuality, targetMet: true };
  }

  const lowBlob = await encodeCanvas(canvas, mime, minQuality);
  if (lowBlob.size > targetBytes) {
    return { blob: lowBlob, qualityUsed: minQuality, targetMet: false };
  }

  let low = minQuality;
  let high = maxQuality;
  let bestBlob = lowBlob;
  let bestQuality = minQuality;

  for (let iteration = 0; iteration < 9; iteration += 1) {
    const mid = Math.round(((low + high) / 2) * 1000) / 1000;
    if (mid <= low || mid >= high) break;

    const candidate = await encodeCanvas(canvas, mime, mid);
    if (candidate.size <= targetBytes) {
      bestBlob = candidate;
      bestQuality = mid;
      low = mid;
      if (candidate.size >= targetBytes * 0.96) break;
    } else {
      high = mid;
    }
  }

  return { blob: bestBlob, qualityUsed: bestQuality, targetMet: true };
};

const sourceToResolvedFormat = (format: ImageFormat): ResolvedImageFormat | null => {
  if (format === "jpeg" || format === "webp" || format === "png") return format;
  return null;
};

const resolveFormatForImage = (
  requested: CompressOutputFormat,
  sourceFormat: ImageFormat,
  hasAlpha: boolean,
  targetBytes: number | null,
  manualQuality: number,
): ResolvedImageFormat => {
  if (requested !== "auto") return requested;
  if (sourceFormat === "jpeg") return "jpeg";
  if (sourceFormat === "webp") return "webp";
  if (hasAlpha) {
    if (sourceFormat === "png" && targetBytes === null && manualQuality >= 0.99) {
      return "png";
    }
    return "webp";
  }
  if (sourceFormat === "png" && targetBytes === null && manualQuality >= 0.99) {
    return "png";
  }
  return "jpeg";
};

export const compressedOutputName = (
  originalName: string,
  resolvedFormat: ResolvedImageFormat,
  wasResized: boolean,
): string => {
  const { stem } = splitExtension(originalName);
  const suffix = wasResized ? "-resized" : "-compressed";
  return `${stem}${suffix}.${EXTENSION_BY_FORMAT[resolvedFormat]}`;
};

/**
 * Resize and/or compress one image entirely in the browser.
 * Preserves pixel resolution by default when targeting a file size (2 MB, 1 MB, 500 KB, or custom).
 */
export const resizeAndCompressImage = async (
  bytes: Uint8Array,
  settings: ImageCompressSettings,
): Promise<CompressOutcome> => {
  const sourceFormat = sniffImageFormat(bytes);
  if (!sourceFormat) throw new Error("This file is not an image we recognise.");

  const targetBytes = resolveTargetBytes(settings);
  const decoded = await decodeImage(bytes, sourceFormat, settings.svgRenderSize);

  try {
    const originalWidth = decoded.width;
    const originalHeight = decoded.height;
    const desiredDims = computeTargetDimensions(originalWidth, originalHeight, settings.resize);
    const dimensionsUnchanged =
      desiredDims.width === originalWidth && desiredDims.height === originalHeight;

    // If the file already satisfies the target size, dimensions didn't change,
    // no backdrop fill was requested, and format matches (or Auto), keep original bytes untouched.
    const matchingSourceFormat = sourceToResolvedFormat(sourceFormat);
    const canKeepOriginalBytes =
      targetBytes !== null &&
      dimensionsUnchanged &&
      settings.backdrop === null &&
      matchingSourceFormat !== null &&
      (settings.outputFormat === "auto" || settings.outputFormat === matchingSourceFormat) &&
      bytes.length <= targetBytes;

    if (canKeepOriginalBytes) {
      return {
        blob: new Blob([bytes as BlobPart], { type: MIME_BY_FORMAT[matchingSourceFormat] }),
        outputFormat: matchingSourceFormat,
        originalWidth,
        originalHeight,
        outputWidth: originalWidth,
        outputHeight: originalHeight,
        qualityUsed: 1,
        targetBytes,
        targetMet: true,
        keptOriginal: true,
        downscaledToFit: false,
      };
    }

    // Probe transparency when Auto format needs to pick between JPEG and WebP.
    let hasAlpha = false;
    if (settings.outputFormat === "auto" && sourceFormat !== "jpeg") {
      const probeBackdrop = settings.backdrop;
      if (probeBackdrop === null) {
        const probeCanvas = renderToCanvas(decoded, desiredDims.width, desiredDims.height, null);
        try {
          hasAlpha = canvasHasTransparency(probeCanvas);
        } finally {
          releaseCanvas(probeCanvas);
        }
      }
    }

    let resolvedFormat = resolveFormatForImage(
      settings.outputFormat,
      sourceFormat,
      hasAlpha,
      targetBytes,
      settings.manualQuality,
    );

    const encodeAtDimensions = async (
      width: number,
      height: number,
      format: ResolvedImageFormat,
    ): Promise<{ blob: Blob; qualityUsed: number | null; targetMet: boolean }> => {
      const backdrop = format === "jpeg" ? (settings.backdrop ?? "#ffffff") : settings.backdrop;
      const canvas = renderToCanvas(decoded, width, height, backdrop);
      try {
        const mime = MIME_BY_FORMAT[format];
        if (format === "png") {
          const pngBlob = await encodeCanvas(canvas, mime);
          return {
            blob: pngBlob,
            qualityUsed: null,
            targetMet: targetBytes === null ? true : pngBlob.size <= targetBytes,
          };
        }

        if (targetBytes === null) {
          const quality = Math.max(0.1, Math.min(1, settings.manualQuality));
          const manualBlob = await encodeCanvas(canvas, mime, quality);
          return { blob: manualBlob, qualityUsed: quality, targetMet: true };
        }

        return await binarySearchQuality(canvas, mime, targetBytes);
      } finally {
        releaseCanvas(canvas);
      }
    };

    let outputWidth = desiredDims.width;
    let outputHeight = desiredDims.height;
    let attemptResult: { blob: Blob; qualityUsed: number | null; targetMet: boolean };

    try {
      attemptResult = await encodeAtDimensions(outputWidth, outputHeight, resolvedFormat);
    } catch (error) {
      // Safari / browsers lacking WebP canvas encoder can fall back to JPEG in Auto mode.
      if (settings.outputFormat === "auto" && resolvedFormat === "webp") {
        resolvedFormat = "jpeg";
        attemptResult = await encodeAtDimensions(outputWidth, outputHeight, resolvedFormat);
      } else {
        throw error;
      }
    }

    let downscaledToFit = false;
    if (
      targetBytes !== null &&
      !attemptResult.targetMet &&
      settings.allowDownscaleFallback &&
      resolvedFormat !== "png"
    ) {
      for (let scaleStep = 0; scaleStep < 3; scaleStep += 1) {
        if (outputWidth <= 64 || outputHeight <= 64) break;
        const ratio = Math.sqrt(targetBytes / Math.max(1, attemptResult.blob.size)) * 0.92;
        const clampedRatio = Math.max(0.35, Math.min(0.88, ratio));
        const nextWidth = Math.max(32, Math.round(outputWidth * clampedRatio));
        const nextHeight = Math.max(32, Math.round(outputHeight * clampedRatio));
        if (nextWidth === outputWidth && nextHeight === outputHeight) break;

        outputWidth = nextWidth;
        outputHeight = nextHeight;
        attemptResult = await encodeAtDimensions(outputWidth, outputHeight, resolvedFormat);
        downscaledToFit = true;
        if (attemptResult.targetMet) break;
      }
    }

    return {
      blob: attemptResult.blob,
      outputFormat: resolvedFormat,
      originalWidth,
      originalHeight,
      outputWidth,
      outputHeight,
      qualityUsed: attemptResult.qualityUsed,
      targetBytes,
      targetMet: attemptResult.targetMet,
      keptOriginal: false,
      downscaledToFit,
    };
  } finally {
    decoded.close();
  }
};
