import { getSharedFFmpeg } from "@/lib/ffmpeg";

const DEFAULT_WEBP_QUALITY = 0.92;

let jobCounter = 0;
let jobQueue: Promise<void> = Promise.resolve();

/**
 * Serialize FFmpeg jobs so concurrent callers never contend on virtual FS files
 * or hold multiple uncompressed RGBA frame buffers in WASM memory at once.
 */
const serializeJob = <T>(task: () => Promise<T>): Promise<T> => {
  const result = jobQueue.then(task, task);
  jobQueue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
};

const normalizeQualityArg = (quality?: number): string => {
  const clamped =
    typeof quality === "number" && Number.isFinite(quality)
      ? Math.max(0, Math.min(1, quality))
      : DEFAULT_WEBP_QUALITY;
  return String(Math.round(clamped * 100));
};

/**
 * Encode an RGBA pixel buffer to WebP using FFmpeg's bundled libwebp encoder.
 * Used as a fallback on browsers (such as Safari / WebKit) whose
 * HTMLCanvasElement.toBlob cannot encode image/webp natively.
 */
export const encodeRgbaToWebp = (
  rgba: Uint8Array,
  width: number,
  height: number,
  quality?: number,
): Promise<Blob> => {
  if (!Number.isInteger(width) || width <= 0 || !Number.isInteger(height) || height <= 0) {
    return Promise.reject(new Error("Could not encode the image."));
  }
  if (rgba.byteLength < width * height * 4) {
    return Promise.reject(new Error("Could not encode the image."));
  }

  const jobId = ++jobCounter;
  const inputName = `webp-in-${jobId}.rgba`;
  const outputName = `webp-out-${jobId}.webp`;
  const qualityArg = normalizeQualityArg(quality);

  return serializeJob(async () => {
    const engine = await getSharedFFmpeg();
    // Copy into an owned buffer if rgba is a subview so FFmpeg.writeFile can
    // transfer it cleanly without detaching caller memory outside its bounds.
    const transferable =
      rgba.byteOffset === 0 && rgba.byteLength === rgba.buffer.byteLength
        ? rgba
        : new Uint8Array(rgba);

    try {
      await engine.writeFile(inputName, transferable);
      const exitCode = await engine.exec([
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgba",
        "-s",
        `${width}x${height}`,
        "-i",
        inputName,
        "-frames:v",
        "1",
        "-c:v",
        "libwebp",
        "-quality",
        qualityArg,
        outputName,
      ]);
      if (exitCode !== 0) {
        throw new Error("Could not encode WEBP in this browser.");
      }

      const rawOutput = await engine.readFile(outputName);
      if (!(rawOutput instanceof Uint8Array) || rawOutput.byteLength === 0) {
        throw new Error("Could not encode WEBP in this browser.");
      }
      return new Blob([rawOutput as BlobPart], { type: "image/webp" });
    } finally {
      await engine.deleteFile(inputName).catch(() => undefined);
      await engine.deleteFile(outputName).catch(() => undefined);
    }
  });
};

/** Extract RGBA pixels from a 2D canvas and encode them to WebP via WASM. */
export const encodeCanvasToWebp = async (
  canvas: HTMLCanvasElement,
  quality?: number,
): Promise<Blob> => {
  const { width, height } = canvas;
  if (width <= 0 || height <= 0) {
    throw new Error("Could not encode the image.");
  }

  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Could not get a 2D canvas context.");
  }
  if (typeof context.getImageData !== "function") {
    throw new Error("This browser cannot encode WEBP.");
  }

  const { data } = context.getImageData(0, 0, width, height);
  const rgba =
    data.byteOffset === 0 && data.byteLength === data.buffer.byteLength
      ? new Uint8Array(data.buffer)
      : new Uint8Array(data);

  return encodeRgbaToWebp(rgba, width, height, quality);
};
