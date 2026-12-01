import { describe, expect, it } from "vitest";
import {
  buildAtempoFilter,
  buildTrimFfmpegArgs,
  clampTrimRange,
  createSampleSynthWav,
  estimateOutputDuration,
  formatMediaTime,
  isAudioFile,
  isVideoFile,
} from "./mediaTrimmer";

describe("mediaTrimmer", () => {
  it("detects video and audio files by MIME or extension", () => {
    expect(isVideoFile({ type: "video/mp4", name: "clip.mp4" })).toBe(true);
    expect(isVideoFile({ type: "", name: "movie.MOV" })).toBe(true);
    expect(isAudioFile({ type: "audio/mpeg", name: "song.mp3" })).toBe(true);
    expect(isAudioFile({ type: "", name: "track.flac" })).toBe(true);
    expect(isVideoFile({ type: "audio/wav", name: "voice.wav" })).toBe(false);
  });

  it("formats media timestamps with and without tenths", () => {
    expect(formatMediaTime(0)).toBe("0:00.0");
    expect(formatMediaTime(65.43)).toBe("1:05.4");
    expect(formatMediaTime(65.43, false)).toBe("1:05");
    expect(formatMediaTime(-3)).toBe("0:00.0");
  });

  it("clamps trim range while respecting minimum gap", () => {
    expect(clampTrimRange(2, 8, 10)).toEqual({ start: 2, end: 8 });
    expect(clampTrimRange(-1, 15, 10)).toEqual({ start: 0, end: 10 });
    expect(clampTrimRange(5, 5.05, 10, 0.5)).toEqual({ start: 5, end: 5.5 });
  });

  it("chains atempo filters cleanly for extreme speeds", () => {
    expect(buildAtempoFilter(1)).toBe("atempo=1");
    expect(buildAtempoFilter(1.5)).toBe("atempo=1.5");
    expect(buildAtempoFilter(4)).toBe("atempo=2,atempo=2");
    expect(buildAtempoFilter(0.25)).toBe("atempo=0.5,atempo=0.5");
    expect(buildAtempoFilter(3)).toBe("atempo=2,atempo=1.5");
  });

  it("estimates output duration after trim and speed change", () => {
    expect(estimateOutputDuration(2, 12, 2)).toBeCloseTo(5, 4);
    expect(estimateOutputDuration(1, 5, 0.5)).toBeCloseTo(8, 4);
  });

  it("builds FFmpeg arguments for fast copy, muted video, sped-up video, and audio extraction", () => {
    const fastCopyArgs = buildTrimFfmpegArgs({
      inputName: "in.mp4",
      outputName: "out.mp4",
      sourceIsVideo: true,
      outputFormat: "mp4",
      trimStart: 1.5,
      trimEnd: 6.5,
      duration: 10,
      speed: 1,
      muteAudio: true,
      fastCopy: true,
    });
    expect(fastCopyArgs).toContain("-c:v");
    expect(fastCopyArgs).toContain("copy");
    expect(fastCopyArgs).toContain("-an");

    const spedVideoArgs = buildTrimFfmpegArgs({
      inputName: "in.mp4",
      outputName: "out.mp4",
      sourceIsVideo: true,
      outputFormat: "mp4",
      trimStart: 0,
      trimEnd: 10,
      duration: 10,
      speed: 2,
      muteAudio: false,
    });
    expect(spedVideoArgs).toContain("-vf");
    expect(spedVideoArgs).toContain("setpts=0.500000*PTS");
    expect(spedVideoArgs).toContain("-af");
    expect(spedVideoArgs).toContain("atempo=2");

    const extractAudioArgs = buildTrimFfmpegArgs({
      inputName: "in.mp4",
      outputName: "out.mp3",
      sourceIsVideo: true,
      outputFormat: "mp3",
      trimStart: 1,
      trimEnd: 4,
      duration: 10,
      speed: 1.25,
      muteAudio: false,
    });
    expect(extractAudioArgs).toContain("-vn");
    expect(extractAudioArgs).toContain("libmp3lame");
    expect(extractAudioArgs).toContain("atempo=1.25");
  });

  it("generates a valid RIFF WAVE sample synth file", () => {
    const wav = createSampleSynthWav(1);
    expect(String.fromCharCode(...wav.slice(0, 4))).toBe("RIFF");
    expect(String.fromCharCode(...wav.slice(8, 12))).toBe("WAVE");
    expect(wav.length).toBeGreaterThan(44);
  });
});
