import { FFmpeg } from "@ffmpeg/ffmpeg";
import { toBlobURL } from "@ffmpeg/util";
import coreURL from "@ffmpeg/core?url";
import wasmURL from "@ffmpeg/core/wasm?url";

let sharedFfmpeg: FFmpeg | null = null;
let loadPromise: Promise<FFmpeg> | null = null;

/**
 * Lazily loads and caches a single @ffmpeg/ffmpeg instance using the bundled
 * @ffmpeg/core WASM assets so media processing stays 100% client-side.
 */
export async function getSharedFFmpeg(): Promise<FFmpeg> {
  if (sharedFfmpeg) return sharedFfmpeg;
  if (!loadPromise) {
    loadPromise = (async () => {
      const instance = new FFmpeg();
      try {
        await instance.load({
          coreURL: await toBlobURL(coreURL, "text/javascript"),
          wasmURL: await toBlobURL(wasmURL, "application/wasm"),
        });
        sharedFfmpeg = instance;
        return instance;
      } catch (err) {
        loadPromise = null;
        throw err;
      }
    })();
  }
  return loadPromise;
}
