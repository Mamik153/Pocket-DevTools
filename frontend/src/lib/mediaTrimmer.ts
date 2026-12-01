export type MediaOutputFormat = "mp4" | "webm" | "mp3" | "wav" | "m4a" | "ogg";

export interface TrimExportOptions {
  inputName: string;
  outputName: string;
  sourceIsVideo: boolean;
  outputFormat: MediaOutputFormat;
  trimStart: number;
  trimEnd: number;
  duration: number;
  speed: number;
  muteAudio: boolean;
  fastCopy?: boolean;
}

const VIDEO_EXTENSIONS = new Set(["mp4", "webm", "mov", "m4v", "mkv", "avi", "ogv"]);
const AUDIO_EXTENSIONS = new Set(["mp3", "wav", "m4a", "aac", "ogg", "flac", "aiff", "opus", "wma"]);

export function getFileExtension(filename: string): string {
  return filename.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "";
}

export function isVideoFile(file: { type?: string; name: string }): boolean {
  if (file.type?.startsWith("video/")) return true;
  if (file.type?.startsWith("audio/")) return false;
  return VIDEO_EXTENSIONS.has(getFileExtension(file.name));
}

export function isAudioFile(file: { type?: string; name: string }): boolean {
  if (file.type?.startsWith("audio/")) return true;
  if (file.type?.startsWith("video/")) return false;
  return AUDIO_EXTENSIONS.has(getFileExtension(file.name));
}

export function isVideoOutputFormat(format: MediaOutputFormat): boolean {
  return format === "mp4" || format === "webm";
}

export function getOutputMimeType(format: MediaOutputFormat): string {
  switch (format) {
    case "mp4":
      return "video/mp4";
    case "webm":
      return "video/webm";
    case "mp3":
      return "audio/mpeg";
    case "m4a":
      return "audio/mp4";
    case "wav":
      return "audio/wav";
    case "ogg":
      return "audio/ogg";
  }
}

export function formatMediaTime(seconds: number, includeTenths = true): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return includeTenths ? "0:00.0" : "0:00";
  }
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (!includeTenths) {
    return `${mins}:${String(Math.floor(secs)).padStart(2, "0")}`;
  }
  const wholeSecs = Math.floor(secs);
  const tenths = Math.floor((secs - wholeSecs) * 10 + 1e-6);
  return `${mins}:${String(wholeSecs).padStart(2, "0")}.${tenths}`;
}

export function clampTrimRange(
  start: number,
  end: number,
  duration: number,
  minGap = 0.2,
): { start: number; end: number } {
  if (!Number.isFinite(duration) || duration <= 0) {
    return { start: 0, end: 0 };
  }
  const safeGap = Math.min(minGap, duration);
  const clampedStart = Math.max(0, Math.min(start, duration - safeGap));
  const clampedEnd = Math.max(clampedStart + safeGap, Math.min(end, duration));
  return {
    start: Number(clampedStart.toFixed(2)),
    end: Number(clampedEnd.toFixed(2)),
  };
}

/**
 * FFmpeg's `atempo` filter accepts multipliers in [0.5, 2.0].
 * For speeds outside that range (e.g. 0.25x or 4.0x), chain multiple filters.
 */
export function buildAtempoFilter(rawSpeed: number): string {
  const speed = Math.max(0.25, Math.min(4.0, rawSpeed));
  if (Math.abs(speed - 1) < 1e-4) {
    return "atempo=1";
  }

  const factors: number[] = [];
  let remaining = speed;

  while (remaining > 2.0 + 1e-6) {
    factors.push(2.0);
    remaining /= 2.0;
  }
  while (remaining < 0.5 - 1e-6) {
    factors.push(0.5);
    remaining /= 0.5;
  }
  factors.push(Number(remaining.toFixed(4)));

  return factors.map((factor) => `atempo=${factor}`).join(",");
}

export function estimateOutputDuration(
  trimStart: number,
  trimEnd: number,
  speed: number,
): number {
  const clipLength = Math.max(0, trimEnd - trimStart);
  const safeSpeed = Math.max(0.25, Math.min(4.0, speed));
  return clipLength / safeSpeed;
}

const AUDIO_CODEC_ARGS: Record<Exclude<MediaOutputFormat, "mp4" | "webm">, string[]> = {
  mp3: ["-c:a", "libmp3lame", "-q:a", "2"],
  m4a: ["-c:a", "aac", "-b:a", "192k"],
  wav: ["-c:a", "pcm_s16le"],
  ogg: ["-c:a", "libvorbis", "-q:a", "5"],
};

export function buildTrimFfmpegArgs(options: TrimExportOptions): string[] {
  const {
    inputName,
    outputName,
    sourceIsVideo,
    outputFormat,
    trimStart,
    trimEnd,
    duration,
    speed,
    muteAudio,
    fastCopy = false,
  } = options;

  const args: string[] = ["-y"];
  const hasStartTrim = trimStart > 0.02;
  const hasEndTrim = duration > 0 && trimEnd < duration - 0.02;
  const clipDuration = Math.max(0.1, trimEnd - trimStart);
  const speedChanged = Math.abs(speed - 1) > 0.01;
  const targetIsVideo = sourceIsVideo && isVideoOutputFormat(outputFormat);
  const inputExtension = getFileExtension(inputName);
  const canStreamCopy =
    fastCopy &&
    !speedChanged &&
    targetIsVideo &&
    inputExtension === outputFormat;

  if (hasStartTrim) {
    args.push("-ss", trimStart.toFixed(3));
  }
  args.push("-i", inputName);

  if (hasStartTrim || hasEndTrim) {
    args.push("-t", clipDuration.toFixed(3));
  }

  if (canStreamCopy) {
    if (muteAudio) {
      args.push("-c:v", "copy", "-an");
    } else {
      args.push("-c", "copy");
    }
    args.push("-avoid_negative_ts", "make_zero", outputName);
    return args;
  }

  if (targetIsVideo) {
    if (speedChanged) {
      args.push("-vf", `setpts=${(1 / speed).toFixed(6)}*PTS`);
    }

    if (outputFormat === "mp4") {
      args.push("-c:v", "libx264", "-preset", "ultrafast", "-crf", "23", "-pix_fmt", "yuv420p");
      if (muteAudio) {
        args.push("-an");
      } else {
        if (speedChanged) {
          args.push("-af", buildAtempoFilter(speed));
        }
        args.push("-c:a", "aac", "-b:a", "192k");
      }
      args.push("-movflags", "+faststart");
    } else {
      args.push("-c:v", "libvpx", "-b:v", "1M", "-deadline", "realtime");
      if (muteAudio) {
        args.push("-an");
      } else {
        if (speedChanged) {
          args.push("-af", buildAtempoFilter(speed));
        }
        args.push("-c:a", "libvorbis", "-q:a", "5");
      }
    }
    args.push(outputName);
    return args;
  }

  // Audio-only output (from audio file or audio extracted from video)
  args.push("-vn");
  if (speedChanged) {
    args.push("-af", buildAtempoFilter(speed));
  }
  const audioFmt: Exclude<MediaOutputFormat, "mp4" | "webm"> =
    outputFormat === "mp4" || outputFormat === "webm" ? "mp3" : outputFormat;
  args.push(...AUDIO_CODEC_ARGS[audioFmt], outputName);
  return args;
}

/**
 * Generates a short 6-second melodic synth WAV in memory so users can test
 * trimming, waveform scrubbing, and speed changes immediately with zero files.
 */
export function createSampleSynthWav(durationSeconds = 6): Uint8Array {
  const sampleRate = 22050;
  const numSamples = Math.floor(sampleRate * durationSeconds);
  const dataBytes = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeString = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i += 1) {
      view.setUint8(offset + i, value.charCodeAt(i));
    }
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, dataBytes, true);

  // Pentatonic arpeggio notes in Hz
  const notes = [261.63, 329.63, 392.0, 523.25, 440.0, 392.0, 329.63, 523.25];
  const noteLength = durationSeconds / notes.length;

  for (let i = 0; i < numSamples; i += 1) {
    const t = i / sampleRate;
    const noteIdx = Math.min(notes.length - 1, Math.floor(t / noteLength));
    const localT = t - noteIdx * noteLength;
    const freq = notes[noteIdx];
    const attack = Math.min(1, localT / 0.03);
    const decay = Math.exp(-localT * 3.4);
    const envelope = attack * decay;
    const signal =
      0.65 * Math.sin(2 * Math.PI * freq * t) +
      0.25 * Math.sin(2 * Math.PI * freq * 2 * t) +
      0.1 * Math.sin(2 * Math.PI * (freq * 0.5) * t);
    const sample = Math.max(-1, Math.min(1, signal * envelope * 0.65));
    view.setInt16(44 + i * 2, Math.round(sample * 32767), true);
  }

  return new Uint8Array(buffer);
}
