import { afterEach, describe, expect, it, vi } from "vitest";
import {
  compressedOutputName,
  computeTargetDimensions,
  DEFAULT_COMPRESS_SETTINGS,
  QUICK_SIZE_PRESETS,
  resizeAndCompressImage,
  resolveTargetBytes,
  type ImageCompressSettings,
} from "@/lib/imageCompress";

vi.mock("@/lib/webpEncoder", () => ({
  encodeCanvasToWebp: vi.fn(
    async (_canvas: HTMLCanvasElement, quality = 0.8) =>
      new Blob([new Uint8Array(Math.max(1_000, Math.round(quality * 1_200_000)))], {
        type: "image/webp",
      }),
  ),
}));

const withBytes = (...values: number[]) => new Uint8Array(values);
const jpegHeader = (size = 128) => {
  const arr = new Uint8Array(size);
  arr[0] = 0xff;
  arr[1] = 0xd8;
  arr[2] = 0xff;
  return arr;
};
const pngHeader = (size = 128) => {
  const arr = new Uint8Array(size);
  arr.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return arr;
};

interface MockCanvasOptions {
  srcWidth: number;
  srcHeight: number;
  hasAlpha?: boolean;
  /** Given canvas dims, mime, and quality, return simulated byte size. */
  sizeFor: (width: number, height: number, mime: string, quality?: number) => number;
}

function stubCanvasEnvironment(opts: MockCanvasOptions) {
  const close = vi.fn();
  const recordedDraws: Array<{ width: number; height: number; mime: string; quality?: number }> = [];
  const fillColors: string[] = [];

  vi.stubGlobal("createImageBitmap", async () => ({
    width: opts.srcWidth,
    height: opts.srcHeight,
    close,
  }));

  vi.stubGlobal("document", {
    createElement: () => {
      const canvas = {
        width: 0,
        height: 0,
        getContext: () => ({
          imageSmoothingEnabled: true,
          imageSmoothingQuality: "high",
          fillStyle: "",
          fillRect() {
            fillColors.push(this.fillStyle);
          },
          drawImage() {},
          getImageData: () => ({
            data: new Uint8ClampedArray(
              opts.hasAlpha ? [255, 255, 255, 0] : [255, 255, 255, 255],
            ),
          }),
        }),
        toBlob(callback: BlobCallback, type: string, quality?: number) {
          recordedDraws.push({ width: canvas.width, height: canvas.height, mime: type, quality });
          const byteCount = opts.sizeFor(canvas.width, canvas.height, type, quality);
          callback(new Blob([new Uint8Array(byteCount)], { type }));
        },
      };
      return canvas;
    },
  });

  return { close, recordedDraws, fillColors };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("QUICK_SIZE_PRESETS & resolveTargetBytes", () => {
  it("provides quick presets for under 2 MB, 1 MB, and 500 KB", () => {
    expect(QUICK_SIZE_PRESETS.map((p) => p.id)).toEqual(["2mb", "1mb", "500kb"]);
    expect(resolveTargetBytes({ ...DEFAULT_COMPRESS_SETTINGS, sizePreset: "2mb" })).toBe(2_000_000);
    expect(resolveTargetBytes({ ...DEFAULT_COMPRESS_SETTINGS, sizePreset: "1mb" })).toBe(1_000_000);
    expect(resolveTargetBytes({ ...DEFAULT_COMPRESS_SETTINGS, sizePreset: "500kb" })).toBe(500_000);
  });

  it("supports custom KB/MB targets with a safe minimum floor", () => {
    expect(
      resolveTargetBytes({
        ...DEFAULT_COMPRESS_SETTINGS,
        sizePreset: "custom",
        customTargetValue: 250,
        customTargetUnit: "kb",
      }),
    ).toBe(250_000);
    expect(
      resolveTargetBytes({
        ...DEFAULT_COMPRESS_SETTINGS,
        sizePreset: "custom",
        customTargetValue: 1.5,
        customTargetUnit: "mb",
      }),
    ).toBe(1_500_000);
    expect(
      resolveTargetBytes({
        ...DEFAULT_COMPRESS_SETTINGS,
        sizePreset: "custom",
        customTargetValue: 1,
        customTargetUnit: "kb",
      }),
    ).toBe(10_000);
  });

  it("returns null in manual quality mode", () => {
    expect(resolveTargetBytes({ ...DEFAULT_COMPRESS_SETTINGS, sizePreset: "manual" })).toBeNull();
  });
});

describe("computeTargetDimensions", () => {
  it("keeps original dimensions in original mode", () => {
    expect(
      computeTargetDimensions(4000, 3000, {
        mode: "original",
        width: 500,
        height: 500,
        lockAspectRatio: true,
        allowUpscale: false,
        percentage: 50,
      }),
    ).toEqual({ width: 4000, height: 3000 });
  });

  it("scales by percentage", () => {
    expect(
      computeTargetDimensions(4000, 3000, {
        mode: "percentage",
        width: null,
        height: null,
        lockAspectRatio: true,
        allowUpscale: false,
        percentage: 50,
      }),
    ).toEqual({ width: 2000, height: 1500 });
  });

  it("respects aspect ratio lock and prevents upscaling by default", () => {
    expect(
      computeTargetDimensions(4000, 2000, {
        mode: "dimensions",
        width: 1000,
        height: null,
        lockAspectRatio: true,
        allowUpscale: false,
        percentage: 100,
      }),
    ).toEqual({ width: 1000, height: 500 });

    expect(
      computeTargetDimensions(800, 600, {
        mode: "dimensions",
        width: 1920,
        height: 1080,
        lockAspectRatio: true,
        allowUpscale: false,
        percentage: 100,
      }),
    ).toEqual({ width: 800, height: 600 });

    expect(
      computeTargetDimensions(800, 400, {
        mode: "dimensions",
        width: 1600,
        height: 1600,
        lockAspectRatio: true,
        allowUpscale: true,
        percentage: 100,
      }),
    ).toEqual({ width: 1600, height: 800 });
  });

  it("allows independent width and height when aspect ratio is unlocked", () => {
    expect(
      computeTargetDimensions(2000, 1000, {
        mode: "dimensions",
        width: 1000,
        height: 800,
        lockAspectRatio: false,
        allowUpscale: false,
        percentage: 100,
      }),
    ).toEqual({ width: 1000, height: 800 });
  });
});

describe("compressedOutputName", () => {
  it("labels compressed vs resized outputs and swaps extension", () => {
    expect(compressedOutputName("photo.png", "jpeg", false)).toBe("photo-compressed.jpg");
    expect(compressedOutputName("hero.jpg", "webp", true)).toBe("hero-resized.webp");
  });
});

describe("resizeAndCompressImage", () => {
  it("compresses under 500 KB while preserving full pixel resolution via quality binary search", async () => {
    const { close, recordedDraws } = stubCanvasEnvironment({
      srcWidth: 4000,
      srcHeight: 3000,
      // Linearly relates quality (0..1) to size (0..2,500,000 bytes) at full resolution
      sizeFor: (w, h, _mime, q = 0.92) => Math.round((w * h / (4000 * 3000)) * q * 2_500_000),
    });

    const settings: ImageCompressSettings = {
      ...DEFAULT_COMPRESS_SETTINGS,
      sizePreset: "500kb",
    };

    const result = await resizeAndCompressImage(jpegHeader(3_000_000), settings);

    expect(result.originalWidth).toBe(4000);
    expect(result.originalHeight).toBe(3000);
    expect(result.outputWidth).toBe(4000);
    expect(result.outputHeight).toBe(3000);
    expect(result.targetMet).toBe(true);
    expect(result.blob.size).toBeLessThanOrEqual(500_000);
    // Should find quality near 0.2 (0.2 * 2,500,000 = 500,000)
    expect(result.qualityUsed).toBeGreaterThan(0.18);
    expect(result.qualityUsed).toBeLessThanOrEqual(0.21);
    expect(result.downscaledToFit).toBe(false);
    expect(recordedDraws.every((d) => d.width === 4000 && d.height === 3000)).toBe(true);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("keeps original bytes untouched when image is already under target and resolution is kept", async () => {
    const { close, recordedDraws } = stubCanvasEnvironment({
      srcWidth: 1920,
      srcHeight: 1080,
      sizeFor: () => 400_000,
    });

    const original = jpegHeader(350_000);
    const result = await resizeAndCompressImage(original, {
      ...DEFAULT_COMPRESS_SETTINGS,
      sizePreset: "500kb",
    });

    expect(result.keptOriginal).toBe(true);
    expect(result.targetMet).toBe(true);
    expect(result.blob.size).toBe(350_000);
    expect(result.outputWidth).toBe(1920);
    expect(result.outputHeight).toBe(1080);
    expect(recordedDraws).toHaveLength(0);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("uses WebP in Auto mode for transparent PNGs and JPEG for opaque PNGs", async () => {
    stubCanvasEnvironment({
      srcWidth: 2000,
      srcHeight: 1500,
      hasAlpha: true,
      sizeFor: (_w, _h, _mime, q = 0.8) => Math.round(q * 1_200_000),
    });

    const transparentOutcome = await resizeAndCompressImage(pngHeader(2_500_000), {
      ...DEFAULT_COMPRESS_SETTINGS,
      sizePreset: "500kb",
    });
    expect(transparentOutcome.outputFormat).toBe("webp");
    expect(transparentOutcome.targetMet).toBe(true);

    vi.unstubAllGlobals();
    const opaqueEnv = stubCanvasEnvironment({
      srcWidth: 2000,
      srcHeight: 1500,
      hasAlpha: false,
      sizeFor: (_w, _h, _mime, q = 0.8) => Math.round(q * 1_200_000),
    });

    const opaqueOutcome = await resizeAndCompressImage(pngHeader(2_500_000), {
      ...DEFAULT_COMPRESS_SETTINGS,
      sizePreset: "500kb",
    });
    expect(opaqueOutcome.outputFormat).toBe("jpeg");
    expect(opaqueOutcome.targetMet).toBe(true);
    expect(opaqueEnv.fillColors).toContain("#ffffff");
  });

  it("keeps resolution and reports targetMet=false if min quality still exceeds target when fallback is off", async () => {
    stubCanvasEnvironment({
      srcWidth: 6000,
      srcHeight: 4000,
      sizeFor: (w, h, _mime, q = 0.5) => Math.round((w * h / (6000 * 4000)) * (600_000 + q * 3_000_000)),
    });

    const result = await resizeAndCompressImage(jpegHeader(4_000_000), {
      ...DEFAULT_COMPRESS_SETTINGS,
      sizePreset: "500kb",
      allowDownscaleFallback: false,
    });

    expect(result.outputWidth).toBe(6000);
    expect(result.outputHeight).toBe(4000);
    expect(result.targetMet).toBe(false);
    expect(result.downscaledToFit).toBe(false);
  });

  it("downscales only when allowDownscaleFallback is enabled and min quality exceeds target", async () => {
    stubCanvasEnvironment({
      srcWidth: 6000,
      srcHeight: 4000,
      sizeFor: (w, h, _mime, q = 0.5) => Math.round((w * h / (6000 * 4000)) * (600_000 + q * 3_000_000)),
    });

    const result = await resizeAndCompressImage(jpegHeader(4_000_000), {
      ...DEFAULT_COMPRESS_SETTINGS,
      sizePreset: "500kb",
      allowDownscaleFallback: true,
    });

    expect(result.targetMet).toBe(true);
    expect(result.downscaledToFit).toBe(true);
    expect(result.blob.size).toBeLessThanOrEqual(500_000);
    expect(result.outputWidth).toBeLessThan(6000);
  });

  it("supports manual quality mode with explicit resize", async () => {
    stubCanvasEnvironment({
      srcWidth: 3000,
      srcHeight: 2000,
      sizeFor: (w, h, _mime, q = 0.8) => Math.round((w * h / (3000 * 2000)) * q * 1_000_000),
    });

    const result = await resizeAndCompressImage(jpegHeader(2_000_000), {
      ...DEFAULT_COMPRESS_SETTINGS,
      sizePreset: "manual",
      manualQuality: 0.75,
      resize: {
        mode: "dimensions",
        width: 1500,
        height: null,
        lockAspectRatio: true,
        allowUpscale: false,
        percentage: 100,
      },
    });

    expect(result.outputWidth).toBe(1500);
    expect(result.outputHeight).toBe(1000);
    expect(result.qualityUsed).toBe(0.75);
    expect(result.targetBytes).toBeNull();
    expect(result.targetMet).toBe(true);
  });

  it("rejects unknown binary formats", async () => {
    await expect(
      resizeAndCompressImage(withBytes(0x00, 0x01, 0x02, 0x03), DEFAULT_COMPRESS_SETTINGS),
    ).rejects.toThrow(/not an image/i);
  });

  it("uses WebP WASM fallback in Resize & Compress when canvas.toBlob lacks WebP", async () => {
    const close = vi.fn();
    vi.stubGlobal("createImageBitmap", async () => ({ width: 2000, height: 1500, close }));
    vi.stubGlobal("document", {
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: () => ({
          imageSmoothingEnabled: true,
          imageSmoothingQuality: "high",
          fillStyle: "",
          fillRect() {},
          drawImage() {},
          getImageData: () => ({
            data: new Uint8ClampedArray([255, 255, 255, 0]),
          }),
        }),
        toBlob(callback: BlobCallback, type: string) {
          // Simulate Safari returning image/png for image/webp requests
          callback(new Blob([new Uint8Array(900_000)], { type: type === "image/webp" ? "image/png" : type }));
        },
      }),
    });

    const outcome = await resizeAndCompressImage(pngHeader(2_500_000), {
      ...DEFAULT_COMPRESS_SETTINGS,
      sizePreset: "500kb",
      outputFormat: "webp",
    });

    expect(outcome.outputFormat).toBe("webp");
    expect(outcome.blob.type).toBe("image/webp");
    expect(outcome.targetMet).toBe(true);
    expect(outcome.blob.size).toBeLessThanOrEqual(500_000);
    expect(close).toHaveBeenCalledTimes(1);
  });
});
