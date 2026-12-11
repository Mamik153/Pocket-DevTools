import { beforeEach, describe, expect, it, vi } from "vitest";

const writeFile = vi.fn();
const exec = vi.fn();
const readFile = vi.fn();
const deleteFile = vi.fn();

vi.mock("@/lib/ffmpeg", () => ({
  getSharedFFmpeg: vi.fn(async () => ({
    writeFile,
    exec,
    readFile,
    deleteFile,
  })),
}));

import { encodeCanvasToWebp, encodeRgbaToWebp } from "@/lib/webpEncoder";

const SAMPLE_WEBP = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x10, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);

beforeEach(() => {
  vi.clearAllMocks();
  writeFile.mockResolvedValue(true);
  exec.mockResolvedValue(0);
  readFile.mockResolvedValue(SAMPLE_WEBP);
  deleteFile.mockResolvedValue(true);
});

describe("encodeRgbaToWebp", () => {
  it("encodes RGBA pixels via FFmpeg libwebp and cleans up temp files", async () => {
    const rgba = new Uint8Array(4 * 2 * 4).fill(255);
    const blob = await encodeRgbaToWebp(rgba, 4, 2, 0.85);

    expect(blob.type).toBe("image/webp");
    expect(new Uint8Array(await blob.arrayBuffer())).toEqual(SAMPLE_WEBP);

    expect(writeFile).toHaveBeenCalledTimes(1);
    const [inputName, writtenBytes] = writeFile.mock.calls[0];
    expect(inputName).toMatch(/^webp-in-\d+\.rgba$/);
    expect(writtenBytes).toBeInstanceOf(Uint8Array);

    expect(exec).toHaveBeenCalledTimes(1);
    const [args] = exec.mock.calls[0];
    const outputName = args[args.length - 1];
    expect(outputName).toMatch(/^webp-out-\d+\.webp$/);
    expect(args).toEqual([
      "-f",
      "rawvideo",
      "-pix_fmt",
      "rgba",
      "-s",
      "4x2",
      "-i",
      inputName,
      "-frames:v",
      "1",
      "-c:v",
      "libwebp",
      "-quality",
      "85",
      outputName,
    ]);

    expect(deleteFile).toHaveBeenCalledWith(inputName);
    expect(deleteFile).toHaveBeenCalledWith(outputName);
  });

  it("clamps quality and defaults when omitted or non-finite", async () => {
    const rgba = new Uint8Array(4);
    await encodeRgbaToWebp(rgba, 1, 1);
    expect(exec.mock.calls[0][0]).toContain("92");

    await encodeRgbaToWebp(rgba, 1, 1, 1.5);
    expect(exec.mock.calls[1][0]).toContain("100");

    await encodeRgbaToWebp(rgba, 1, 1, -0.2);
    expect(exec.mock.calls[2][0]).toContain("0");

    await encodeRgbaToWebp(rgba, 1, 1, Number.NaN);
    expect(exec.mock.calls[3][0]).toContain("92");
  });

  it("cleans up temp files and throws when FFmpeg exec fails", async () => {
    exec.mockResolvedValueOnce(1);
    const rgba = new Uint8Array(4);

    await expect(encodeRgbaToWebp(rgba, 1, 1, 0.8)).rejects.toThrow(/webp/i);
    expect(deleteFile).toHaveBeenCalledTimes(2);
  });

  it("rejects invalid dimensions or undersized pixel buffers", async () => {
    await expect(encodeRgbaToWebp(new Uint8Array(4), 0, 1)).rejects.toThrow(/could not encode/i);
    await expect(encodeRgbaToWebp(new Uint8Array(4), 2, 2)).rejects.toThrow(/could not encode/i);
    expect(exec).not.toHaveBeenCalled();
  });

  it("serializes concurrent jobs so virtual FS operations never overlap", async () => {
    const order: string[] = [];
    let releaseFirst!: () => void;
    const firstBlocked = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });

    exec
      .mockImplementationOnce(async (args: string[]) => {
        order.push(`start:${args[7]}`);
        await firstBlocked;
        order.push(`end:${args[7]}`);
        return 0;
      })
      .mockImplementationOnce(async (args: string[]) => {
        order.push(`start:${args[7]}`);
        order.push(`end:${args[7]}`);
        return 0;
      });

    const p1 = encodeRgbaToWebp(new Uint8Array(4), 1, 1, 0.8);
    const p2 = encodeRgbaToWebp(new Uint8Array(4), 1, 1, 0.8);

    await vi.waitFor(() => expect(exec).toHaveBeenCalledTimes(1));
    expect(order).toHaveLength(1);
    releaseFirst();

    await Promise.all([p1, p2]);
    expect(order).toHaveLength(4);
    expect(order[1]).toBe(order[0].replace("start:", "end:"));
    expect(order[3]).toBe(order[2].replace("start:", "end:"));
  });
});

describe("encodeCanvasToWebp", () => {
  it("reads ImageData from the 2D context and encodes to WebP", async () => {
    const getImageData = vi.fn(() => ({
      data: new Uint8ClampedArray([10, 20, 30, 255, 40, 50, 60, 128]),
    }));
    const canvas = {
      width: 2,
      height: 1,
      getContext: () => ({ getImageData }),
    } as unknown as HTMLCanvasElement;

    const blob = await encodeCanvasToWebp(canvas, 0.75);
    expect(getImageData).toHaveBeenCalledWith(0, 0, 2, 1);
    expect(blob.type).toBe("image/webp");
    expect(exec.mock.calls[0][0]).toContain("75");
  });

  it("rejects canvases without getImageData support", async () => {
    const canvas = {
      width: 10,
      height: 10,
      getContext: () => ({}),
    } as unknown as HTMLCanvasElement;

    await expect(encodeCanvasToWebp(canvas)).rejects.toThrow(/cannot encode WEBP/i);
  });
});
