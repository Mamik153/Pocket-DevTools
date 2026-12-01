import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { play } from "cuelume";
import {
  CheckCircle2,
  ChevronRight,
  Download,
  Film,
  Gauge,
  Music2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Scissors,
  Sparkles,
  Upload,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { ToolPageLayout } from "@/components/layout/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isMobileViewport, MobileFullScreenDrawer } from "@/components/ui/mobile-drawer";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { getSharedFFmpeg } from "@/lib/ffmpeg";
import {
  buildTrimFfmpegArgs,
  clampTrimRange,
  createSampleSynthWav,
  estimateOutputDuration,
  formatMediaTime,
  getFileExtension,
  getOutputMimeType,
  isVideoFile,
  isVideoOutputFormat,
  type MediaOutputFormat,
} from "@/lib/mediaTrimmer";
import { downloadBlob, formatBytes } from "@/lib/pdf";
import { cn } from "@/lib/utils";

const SPEED_SELECT_OPTIONS = [
  { value: "0.25", label: "0.25x · Ultra slow-mo" },
  { value: "0.5", label: "0.5x · Half speed" },
  { value: "0.75", label: "0.75x · Relaxed" },
  { value: "1", label: "1.0x · Normal speed" },
  { value: "1.25", label: "1.25x · Crisp" },
  { value: "1.5", label: "1.5x · Fast" },
  { value: "2", label: "2.0x · Double speed" },
  { value: "3", label: "3.0x · Hyperlapse" },
  { value: "4", label: "4.0x · Max timelapse" },
] as const;
const WAVEFORM_BARS = 48;

function generateFallbackWaveform(seedString: string): number[] {
  let seed = 0;
  for (let i = 0; i < seedString.length; i += 1) {
    seed = (seed * 31 + seedString.charCodeAt(i)) >>> 0;
  }
  return Array.from({ length: WAVEFORM_BARS }, (_, idx) => {
    const wave = Math.sin(idx * 0.42 + (seed % 7)) * 0.28 + Math.cos(idx * 0.19) * 0.22;
    return Math.max(0.18, Math.min(0.95, 0.48 + wave));
  });
}

async function extractWaveformPeaks(file: File): Promise<number[]> {
  if (typeof AudioContext === "undefined" || file.size > 45 * 1024 * 1024) {
    return generateFallbackWaveform(file.name);
  }
  let ctx: AudioContext | null = null;
  try {
    ctx = new AudioContext();
    const buffer = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(buffer.slice(0));
    const channel = decoded.getChannelData(0);
    const blockSize = Math.max(1, Math.floor(channel.length / WAVEFORM_BARS));
    const peaks: number[] = [];
    let maxPeak = 0.01;
    for (let i = 0; i < WAVEFORM_BARS; i += 1) {
      let peak = 0;
      const start = i * blockSize;
      const end = Math.min(channel.length, start + blockSize);
      const step = Math.max(1, Math.floor((end - start) / 64));
      for (let j = start; j < end; j += step) {
        const val = Math.abs(channel[j]);
        if (val > peak) peak = val;
      }
      if (peak > maxPeak) maxPeak = peak;
      peaks.push(peak);
    }
    return peaks.map((p) => Math.max(0.12, Math.min(1, p / maxPeak)));
  } catch {
    return generateFallbackWaveform(file.name);
  } finally {
    if (ctx && ctx.state !== "closed") {
      void ctx.close().catch(() => {});
    }
  }
}

export function MediaTrimmerPage() {
  const prefersReducedMotion = useReducedMotion();
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [sourceIsVideo, setSourceIsVideo] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [muteAudio, setMuteAudio] = useState(false);
  const [loopSelection, setLoopSelection] = useState(true);
  const [fastCopy, setFastCopy] = useState(false);
  const [outputFormat, setOutputFormat] = useState<MediaOutputFormat>("mp3");
  const [waveform, setWaveform] = useState<number[]>(() => generateFallbackWaveform("pocket"));

  const [busy, setBusy] = useState(false);
  const [progressLabel, setProgressLabel] = useState<string | null>(null);
  const [progressRatio, setProgressRatio] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [exported, setExported] = useState<{
    file: File;
    url: string;
    isVideo: boolean;
    durationSec: number;
  } | null>(null);
  const [isMobileResultOpen, setIsMobileResultOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRef = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);
  const draggingHandleRef = useRef<"start" | "end" | "playhead" | null>(null);
  const urlsRef = useRef<Set<string>>(new Set());

  const makeUrl = useCallback((blob: Blob) => {
    const url = URL.createObjectURL(blob);
    urlsRef.current.add(url);
    return url;
  }, []);

  const revokeAllUrls = useCallback(() => {
    urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    urlsRef.current.clear();
  }, []);

  useEffect(() => {
    return () => {
      revokeAllUrls();
    };
  }, [revokeAllUrls]);

  // Keep media element playbackRate & muted synchronized live
  useEffect(() => {
    const el = mediaRef.current;
    if (!el) return;
    el.playbackRate = speed;
    el.muted = muteAudio;
  }, [speed, muteAudio, sourceUrl]);

  const loadFile = useCallback(
    (file: File) => {
      mediaRef.current?.pause();
      revokeAllUrls();
      const video = isVideoFile(file);
      const url = makeUrl(file);
      setSourceFile(file);
      setSourceUrl(url);
      setSourceIsVideo(video);
      setOutputFormat(video ? "mp4" : "mp3");
      setDuration(0);
      setCurrentTime(0);
      setTrimStart(0);
      setTrimEnd(0);
      setSpeed(1);
      setMuteAudio(false);
      setFastCopy(false);
      setPlaying(false);
      setExported(null);
      setIsMobileResultOpen(false);
      setError("");
      setProgressLabel(null);
      setProgressRatio(null);
      play("open", { theme: "bubble", emphasis: "subtle" });
      void extractWaveformPeaks(file).then(setWaveform);
    },
    [makeUrl, revokeAllUrls],
  );

  const loadSampleClip = () => {
    const wavBytes = createSampleSynthWav(6);
    const sampleFile = new File([wavBytes as BlobPart], "pocket-synth-demo.wav", {
      type: "audio/wav",
    });
    loadFile(sampleFile);
  };

  const resetAll = () => {
    mediaRef.current?.pause();
    revokeAllUrls();
    setSourceFile(null);
    setSourceUrl(null);
    setExported(null);
    setIsMobileResultOpen(false);
    setPlaying(false);
    setDuration(0);
    setCurrentTime(0);
    setError("");
    setProgressLabel(null);
    setProgressRatio(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    play("close", { emphasis: "subtle" });
  };

  const seekTo = useCallback(
    (seconds: number) => {
      const el = mediaRef.current;
      if (!el || !Number.isFinite(duration) || duration <= 0) return;
      const clamped = Math.max(0, Math.min(duration, seconds));
      el.currentTime = clamped;
      setCurrentTime(clamped);
    },
    [duration],
  );

  const togglePlay = () => {
    const el = mediaRef.current;
    if (!el) return;
    if (el.paused) {
      if (el.currentTime < trimStart || el.currentTime >= trimEnd - 0.05) {
        el.currentTime = trimStart;
      }
      el.playbackRate = speed;
      el.muted = muteAudio;
      void el.play().catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Unable to start playback.");
      });
    } else {
      el.pause();
    }
  };

  const playSelectionFromStart = () => {
    const el = mediaRef.current;
    if (!el) return;
    el.currentTime = trimStart;
    el.playbackRate = speed;
    el.muted = muteAudio;
    void el.play().catch(() => {});
  };

  const handleTimeUpdate = () => {
    const el = mediaRef.current;
    if (!el) return;
    const t = el.currentTime;
    setCurrentTime(t);
    if (trimEnd > trimStart && t >= trimEnd) {
      if (loopSelection) {
        el.currentTime = trimStart;
        if (!el.paused) {
          void el.play().catch(() => {});
        }
      } else {
        el.pause();
        el.currentTime = trimStart;
      }
    }
  };

  const updatePointerOnTimeline = useCallback(
    (clientX: number) => {
      const track = timelineRef.current;
      const handle = draggingHandleRef.current;
      if (!track || !handle || duration <= 0) return;
      const rect = track.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const targetSec = ratio * duration;

      if (handle === "start") {
        const next = clampTrimRange(targetSec, trimEnd, duration);
        setTrimStart(next.start);
        if (mediaRef.current) mediaRef.current.currentTime = next.start;
        setCurrentTime(next.start);
      } else if (handle === "end") {
        const next = clampTrimRange(trimStart, targetSec, duration);
        setTrimEnd(next.end);
      } else {
        seekTo(targetSec);
      }
    },
    [duration, trimStart, trimEnd, seekTo],
  );

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      if (!draggingHandleRef.current) return;
      updatePointerOnTimeline(e.clientX);
    };
    const onPointerUp = () => {
      if (draggingHandleRef.current) {
        draggingHandleRef.current = null;
        play("select", { emphasis: "subtle", volume: 0.35 });
      }
    };
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, [updatePointerOnTimeline]);

  const nudgeStart = (delta: number) => {
    const next = clampTrimRange(trimStart + delta, trimEnd, duration);
    setTrimStart(next.start);
    seekTo(next.start);
    play("select", { emphasis: "subtle", direction: delta > 0 ? "forward" : "back" });
  };

  const nudgeEnd = (delta: number) => {
    const next = clampTrimRange(trimStart, trimEnd + delta, duration);
    setTrimEnd(next.end);
    play("select", { emphasis: "subtle", direction: delta > 0 ? "forward" : "back" });
  };

  const estimatedDuration = useMemo(
    () => estimateOutputDuration(trimStart, trimEnd, speed),
    [trimStart, trimEnd, speed],
  );

  const targetIsVideo = sourceIsVideo && isVideoOutputFormat(outputFormat);
  const canOfferFastCopy =
    sourceIsVideo &&
    targetIsVideo &&
    Math.abs(speed - 1) <= 0.01 &&
    getFileExtension(sourceFile?.name ?? "") === outputFormat;

  const exportClip = async () => {
    if (!sourceFile || duration <= 0) return;
    setBusy(true);
    setError("");
    setProgressLabel("Loading local media engine…");
    setProgressRatio(null);
    play("loading", { emphasis: "subtle" });

    let engine: Awaited<ReturnType<typeof getSharedFFmpeg>> | null = null;
    let inputName: string | null = null;
    let outputName: string | null = null;

    const onProgress = ({ progress }: { progress: number }) => {
      if (Number.isFinite(progress)) {
        setProgressRatio(Math.max(0, Math.min(1, progress)));
      }
    };

    try {
      engine = await getSharedFFmpeg();
      engine.on("progress", onProgress);
      setProgressLabel("Processing clip in browser…");

      const ext = getFileExtension(sourceFile.name) || (sourceIsVideo ? "mp4" : "mp3");
      inputName = `input.${ext}`;
      outputName = `trimmed.${outputFormat}`;

      const args = buildTrimFfmpegArgs({
        inputName,
        outputName,
        sourceIsVideo,
        outputFormat,
        trimStart,
        trimEnd,
        duration,
        speed,
        muteAudio: targetIsVideo ? muteAudio : false,
        fastCopy: canOfferFastCopy && fastCopy,
      });

      await engine.writeFile(inputName, new Uint8Array(await sourceFile.arrayBuffer()));
      await engine.exec(args);
      const rawOutput = await engine.readFile(outputName);
      const mimeType = getOutputMimeType(outputFormat);
      const blob = new Blob([rawOutput as BlobPart], { type: mimeType });
      const baseName = sourceFile.name.replace(/\.[^.]+$/, "");
      const speedTag = Math.abs(speed - 1) > 0.01 ? `-${speed}x` : "";
      const muteTag = targetIsVideo && muteAudio ? "-muted" : "";
      const outFile = new File([blob], `${baseName}-trimmed${speedTag}${muteTag}.${outputFormat}`, {
        type: mimeType,
      });

      setExported({
        file: outFile,
        url: makeUrl(blob),
        isVideo: targetIsVideo,
        durationSec: estimatedDuration,
      });
      play("success", { emphasis: "strong" });
      if (isMobileViewport()) {
        mediaRef.current?.pause();
        setIsMobileResultOpen(true);
      }
    } catch {
      setError(
        "Could not process this file with the selected settings. Try MP4/WebM or toggle off Fast Stream Copy.",
      );
      play("error");
    } finally {
      if (engine) {
        engine.off("progress", onProgress);
        if (inputName) try { await engine.deleteFile(inputName); } catch { /* ignore */ }
        if (outputName) try { await engine.deleteFile(outputName); } catch { /* ignore */ }
      }
      setBusy(false);
      setProgressLabel(null);
      setProgressRatio(null);
    }
  };

  const startPct = duration > 0 ? (trimStart / duration) * 100 : 0;
  const endPct = duration > 0 ? (trimEnd / duration) * 100 : 100;
  const playheadPct = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <ToolPageLayout
      title="Audio & Video Trimmer"
      description="Cut clips, mute audio tracks, or change playback speed right in your browser. Zero uploads."
      shouldScroll
      className="max-w-6xl mx-auto w-full"
    >
      <div className="space-y-5">
        {!sourceFile ? (
          <Card className="border-border/80 bg-card/90 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Scissors className="h-5 w-5 text-primary" aria-hidden="true" />
                Load an audio or video clip
              </CardTitle>
              <CardDescription>
                Supports MP4, WebM, MOV, MP3, WAV, M4A, OGG, and FLAC. Everything runs locally via WebAssembly.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <button
                type="button"
                data-cuelume-tap=""
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const file = e.dataTransfer.files[0];
                  if (file) loadFile(file);
                }}
                className="flex min-h-48 w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-border bg-secondary/25 p-6 text-center transition hover:border-primary/50 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary">
                  <Upload className="h-7 w-7" aria-hidden="true" />
                </span>
                <div className="space-y-1">
                  <p className="font-semibold text-foreground">Tap to choose video or audio</p>
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    or drag and drop a file here • stays 100% on your device
                  </p>
                </div>
              </button>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-secondary/25 px-4 py-3">
                <div className="flex items-center gap-2.5 text-xs sm:text-sm text-muted-foreground">
                  <Sparkles className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                  <span>Want to try the trimmer &amp; speed controls right away?</span>
                </div>
                <Button variant="outline" size="sm" onClick={loadSampleClip} className="rounded-full">
                  <Music2 className="h-3.5 w-3.5" />
                  Load 6s Sample Clip
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Left/Top: Player + Interactive Timeline */}
            <div className="space-y-4 lg:col-span-7 min-w-0">
              <Card className="overflow-hidden border-border/80 bg-card/90 shadow-sm">
                <div className="flex items-center justify-between gap-3 border-b border-border/60 px-4 py-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                      {sourceIsVideo ? <Film className="h-4.5 w-4.5" /> : <Music2 className="h-4.5 w-4.5" />}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{sourceFile.name}</p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {formatBytes(sourceFile.size)} • {formatMediaTime(duration)} total
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Remove media file"
                    disabled={busy}
                    onClick={resetAll}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                {/* Live Video or Audio Stage */}
                <CardContent className="space-y-4 p-4 sm:p-5">
                  <div className="relative overflow-hidden rounded-2xl border border-border/70 bg-slate-950 text-white">
                    {sourceIsVideo ? (
                      <video
                        ref={mediaRef}
                        src={sourceUrl ?? undefined}
                        playsInline
                        onLoadedMetadata={(e) => {
                          const d = e.currentTarget.duration || 0;
                          setDuration(d);
                          setTrimStart(0);
                          setTrimEnd(d);
                        }}
                        onTimeUpdate={handleTimeUpdate}
                        onPlay={() => setPlaying(true)}
                        onPause={() => setPlaying(false)}
                        onEnded={() => setPlaying(false)}
                        onClick={togglePlay}
                        className="aspect-video w-full cursor-pointer object-contain bg-black"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-4 px-5 py-8 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900">
                        <audio
                          ref={mediaRef}
                          src={sourceUrl ?? undefined}
                          onLoadedMetadata={(e) => {
                            const d = e.currentTarget.duration || 0;
                            setDuration(d);
                            setTrimStart(0);
                            setTrimEnd(d);
                          }}
                          onTimeUpdate={handleTimeUpdate}
                          onPlay={() => setPlaying(true)}
                          onPause={() => setPlaying(false)}
                          onEnded={() => setPlaying(false)}
                        />
                        <div className="flex h-16 items-end gap-1" aria-hidden="true">
                          {waveform.slice(0, 28).map((amp, i) => {
                            const active =
                              duration > 0 &&
                              (i / 28) * duration >= trimStart &&
                              (i / 28) * duration <= trimEnd;
                            const pulse = playing && !prefersReducedMotion ? (i % 3 === 0 ? 1.15 : 0.9) : 1;
                            return (
                              <span
                                key={i}
                                className={cn(
                                  "w-1.5 rounded-full transition-all duration-150",
                                  active ? "bg-sky-400" : "bg-white/25",
                                )}
                                style={{
                                  height: `${Math.round(amp * 56 * pulse)}px`,
                                }}
                              />
                            );
                          })}
                        </div>
                        <p className="text-xs font-mono text-white/75 tabular-nums">
                          {formatMediaTime(currentTime)} / {formatMediaTime(duration)}
                        </p>
                      </div>
                    )}

                    {/* Floating Status Pills */}
                    <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-1.5">
                      <span className="rounded-full bg-black/65 px-2.5 py-0.5 font-mono text-[11px] font-semibold backdrop-blur-sm">
                        {speed.toFixed(2).replace(/\.?0+$/, "")}x
                      </span>
                      {muteAudio && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/85 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm">
                          <VolumeX className="h-3 w-3" /> Muted
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Transport Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        onClick={togglePlay}
                        className="rounded-full px-5"
                        disabled={duration <= 0}
                      >
                        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
                        {playing ? "Pause" : "Preview"}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={playSelectionFromStart}
                        disabled={duration <= 0}
                        className="rounded-full"
                      >
                        From In
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setTrimStart(0);
                          setTrimEnd(duration);
                          setSpeed(1);
                          setMuteAudio(false);
                          seekTo(0);
                          play("close", { emphasis: "subtle" });
                        }}
                        disabled={duration <= 0}
                        className="rounded-full text-xs text-muted-foreground"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reset
                      </Button>
                    </div>

                    <button
                      type="button"
                      data-cuelume-toggle=""
                      aria-pressed={loopSelection}
                      onClick={() => setLoopSelection((prev) => !prev)}
                      className={cn(
                        "inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors",
                        loopSelection
                          ? "border-primary/40 bg-primary/10 text-primary"
                          : "border-border bg-secondary/40 text-muted-foreground",
                      )}
                    >
                      <Repeat className="h-3.5 w-3.5" />
                      Loop Trim
                    </button>
                  </div>

                  {/* Interactive Waveform & Dual Trim Scrubber */}
                  <div className="space-y-3 rounded-2xl border border-border/80 bg-secondary/20 p-3.5 sm:p-4">
                    <div className="flex items-center justify-between text-xs font-medium text-muted-foreground tabular-nums">
                      <span>In: {formatMediaTime(trimStart)}</span>
                      <span className="font-semibold text-foreground">
                        Clip: {formatMediaTime(Math.max(0, trimEnd - trimStart))}
                      </span>
                      <span>Out: {formatMediaTime(trimEnd)}</span>
                    </div>

                    <div
                      ref={timelineRef}
                      onPointerDown={(e) => {
                        if ((e.target as HTMLElement).dataset.handle) return;
                        draggingHandleRef.current = "playhead";
                        updatePointerOnTimeline(e.clientX);
                      }}
                      className="relative h-20 w-full cursor-pointer select-none touch-none overflow-hidden rounded-xl border border-border bg-background/80"
                      role="group"
                      aria-label="Clip trim timeline"
                    >
                      {/* Waveform bars */}
                      <div className="flex h-full w-full items-center justify-between gap-[2px] px-1.5">
                        {waveform.map((amp, i) => {
                          const posPct = ((i + 0.5) / WAVEFORM_BARS) * 100;
                          const inside = posPct >= startPct && posPct <= endPct;
                          return (
                            <div
                              key={i}
                              className={cn(
                                "flex-1 rounded-full transition-colors",
                                inside ? "bg-primary/70" : "bg-muted-foreground/25",
                              )}
                              style={{ height: `${Math.round(amp * 76)}%` }}
                            />
                          );
                        })}
                      </div>

                      {/* Left dimmed region */}
                      <div
                        className="pointer-events-none absolute inset-y-0 left-0 bg-slate-950/35"
                        style={{ width: `${startPct}%` }}
                      />
                      {/* Right dimmed region */}
                      <div
                        className="pointer-events-none absolute inset-y-0 right-0 bg-slate-950/35"
                        style={{ width: `${Math.max(0, 100 - endPct)}%` }}
                      />

                      {/* Active selection frame */}
                      <div
                        className="pointer-events-none absolute inset-y-0 border-y-2 border-primary bg-primary/10"
                        style={{
                          left: `${startPct}%`,
                          width: `${Math.max(0, endPct - startPct)}%`,
                        }}
                      />

                      {/* Playhead needle */}
                      <div
                        className="pointer-events-none absolute inset-y-0 w-0.5 bg-rose-500 shadow-xs"
                        style={{ left: `${playheadPct}%` }}
                      />

                      {/* Start Handle */}
                      <button
                        type="button"
                        role="slider"
                        data-handle="start"
                        aria-label="Trim start handle"
                        aria-valuemin={0}
                        aria-valuemax={Number(trimEnd.toFixed(2))}
                        aria-valuenow={Number(trimStart.toFixed(2))}
                        onKeyDown={(e) => {
                          if (e.key === "ArrowLeft") {
                            e.preventDefault();
                            nudgeStart(e.shiftKey ? -1 : -0.1);
                          } else if (e.key === "ArrowRight") {
                            e.preventDefault();
                            nudgeStart(e.shiftKey ? 1 : 0.1);
                          }
                        }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          draggingHandleRef.current = "start";
                        }}
                        className="absolute inset-y-0 z-10 flex w-6 -translate-x-1/2 cursor-ew-resize items-center justify-center rounded-md bg-primary text-primary-foreground shadow-md touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        style={{ left: `${startPct}%` }}
                      >
                        <span className="h-6 w-1 rounded-full bg-white/90" />
                      </button>

                      {/* End Handle */}
                      <button
                        type="button"
                        role="slider"
                        data-handle="end"
                        aria-label="Trim end handle"
                        aria-valuemin={Number(trimStart.toFixed(2))}
                        aria-valuemax={Number(duration.toFixed(2))}
                        aria-valuenow={Number(trimEnd.toFixed(2))}
                        onKeyDown={(e) => {
                          if (e.key === "ArrowLeft") {
                            e.preventDefault();
                            nudgeEnd(e.shiftKey ? -1 : -0.1);
                          } else if (e.key === "ArrowRight") {
                            e.preventDefault();
                            nudgeEnd(e.shiftKey ? 1 : 0.1);
                          }
                        }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          draggingHandleRef.current = "end";
                        }}
                        className="absolute inset-y-0 z-10 flex w-6 -translate-x-1/2 cursor-ew-resize items-center justify-center rounded-md bg-primary text-primary-foreground shadow-md touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        style={{ left: `${endPct}%` }}
                      >
                        <span className="h-6 w-1 rounded-full bg-white/90" />
                      </button>
                    </div>

                    {/* Timeline Ruler Ticks */}
                    <div className="flex justify-between px-0.5 font-mono text-[10px] text-muted-foreground tabular-nums">
                      <span>{formatMediaTime(0, false)}</span>
                      <span>{formatMediaTime(duration / 2, false)}</span>
                      <span>{formatMediaTime(duration, false)}</span>
                    </div>

                    {/* Fine Nudge & Snap-to-Playhead Controls */}
                    <div className="grid grid-cols-1 gap-2 pt-1 sm:flex sm:flex-wrap sm:items-center sm:justify-between">
                      <div className="grid grid-cols-3 gap-1.5 sm:flex sm:items-center sm:gap-1">
                        <Button type="button" variant="outline" size="sm" onClick={() => nudgeStart(-0.5)}>
                          In −0.5s
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            const next = clampTrimRange(currentTime, trimEnd, duration);
                            setTrimStart(next.start);
                            play("select", { emphasis: "subtle" });
                          }}
                        >
                          Set In
                        </Button>
                        <Button type="button" variant="outline" size="sm" onClick={() => nudgeStart(0.5)}>
                          +0.5s
                        </Button>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 sm:flex sm:items-center sm:justify-end sm:gap-1">
                        <Button type="button" variant="outline" size="sm" onClick={() => nudgeEnd(-0.5)}>
                          −0.5s
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            const next = clampTrimRange(trimStart, currentTime, duration);
                            setTrimEnd(next.end);
                            play("select", { emphasis: "subtle" });
                          }}
                        >
                          Set Out
                        </Button>
                        <Button type="button" variant="outline" size="sm" onClick={() => nudgeEnd(0.5)}>
                          Out +0.5s
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Right/Bottom: Speed, Mute, Format & Export */}
            <div className="space-y-4 lg:col-span-5 min-w-0">
              <Card className="border-border/80 bg-card/90 shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Gauge className="h-4.5 w-4.5 text-primary" aria-hidden="true" />
                    Speed &amp; Audio Controls
                  </CardTitle>
                  <CardDescription>
                    Adjust playback tempo in real time or strip the audio track.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  {/* Speed Preset Select + Precision Slider */}
                  <div className="space-y-2.5" data-cuelume-theme="bubble">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">Playback Speed</span>
                      <span className="rounded-full bg-primary/10 px-2.5 py-0.5 font-mono text-xs font-bold text-primary">
                        {speed.toFixed(2).replace(/\.?0+$/, "")}x
                      </span>
                    </div>

                    <Select
                      value={
                        SPEED_SELECT_OPTIONS.some((opt) => Math.abs(Number(opt.value) - speed) < 0.01)
                          ? String(
                              SPEED_SELECT_OPTIONS.find(
                                (opt) => Math.abs(Number(opt.value) - speed) < 0.01,
                              )?.value,
                            )
                          : undefined
                      }
                      onValueChange={(val) => setSpeed(Number(val))}
                    >
                      <SelectTrigger aria-label="Speed preset" className="h-10 rounded-xl">
                        <SelectValue placeholder={`Custom (${speed.toFixed(2).replace(/\.?0+$/, "")}x)`} />
                      </SelectTrigger>
                      <SelectContent>
                        {SPEED_SELECT_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <input
                      type="range"
                      aria-label="Custom playback speed"
                      min={0.25}
                      max={4}
                      step={0.05}
                      value={speed}
                      onChange={(e) => setSpeed(Number(e.target.value))}
                      className="h-2 w-full cursor-pointer accent-primary"
                    />
                    <div className="flex justify-between text-[11px] text-muted-foreground tabular-nums">
                      <span>0.25x (Slow-mo)</span>
                      <span>1.0x</span>
                      <span>4.0x (Timelapse)</span>
                    </div>
                  </div>

                  {/* Mute Toggle */}
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-secondary/20 px-3.5 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-9 w-9 place-items-center rounded-xl bg-background text-foreground border border-border/60">
                        {muteAudio ? <VolumeX className="h-4 w-4 text-rose-500" /> : <Volume2 className="h-4 w-4 text-primary" />}
                      </span>
                      <div>
                        <label htmlFor="mute-audio-toggle" className="text-sm font-medium block cursor-pointer">
                          Mute audio track
                        </label>
                        <p className="text-xs text-muted-foreground">
                          {targetIsVideo
                            ? "Removes audio completely from exported video"
                            : "Mutes preview (switch to MP4/WebM to export silent video)"}
                        </p>
                      </div>
                    </div>
                    <Switch
                      id="mute-audio-toggle"
                      checked={muteAudio}
                      onCheckedChange={setMuteAudio}
                    />
                  </div>

                  {/* Output Format */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Export Format</label>
                    <Select
                      value={outputFormat}
                      onValueChange={(val) => setOutputFormat(val as MediaOutputFormat)}
                    >
                      <SelectTrigger aria-label="Export format" className="h-11 rounded-xl">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {sourceIsVideo && <SelectItem value="mp4">MP4 Video (H.264 · universal)</SelectItem>}
                        {sourceIsVideo && <SelectItem value="webm">WebM Video (VP8)</SelectItem>}
                        <SelectItem value="mp3">MP3 Audio {sourceIsVideo ? "(extract audio)" : ""}</SelectItem>
                        <SelectItem value="m4a">M4A Audio (AAC)</SelectItem>
                        <SelectItem value="wav">WAV Audio (Uncompressed)</SelectItem>
                        <SelectItem value="ogg">OGG Audio (Vorbis)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {canOfferFastCopy && (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-secondary/20 px-3.5 py-2.5">
                      <div>
                        <label htmlFor="fast-copy-toggle" className="text-xs font-semibold block cursor-pointer">
                          Fast stream copy (no re-encode)
                        </label>
                        <p className="text-[11px] text-muted-foreground">
                          Near-instant trim when speed is 1x
                        </p>
                      </div>
                      <Switch
                        id="fast-copy-toggle"
                        checked={fastCopy}
                        onCheckedChange={setFastCopy}
                      />
                    </div>
                  )}

                  {/* Summary Pill */}
                  <div className="flex items-center justify-between rounded-xl bg-primary/5 border border-primary/20 px-3.5 py-2.5 text-xs">
                    <span className="text-muted-foreground">Estimated output duration</span>
                    <span className="font-mono font-bold text-primary tabular-nums">
                      {formatMediaTime(estimatedDuration)}
                    </span>
                  </div>

                  <Button
                    type="button"
                    variant="gradient"
                    size="lg"
                    className="w-full rounded-2xl"
                    disabled={busy || duration <= 0}
                    onClick={() => void exportClip()}
                  >
                    <Scissors className="h-4 w-4" />
                    {busy ? "Processing…" : `Export ${outputFormat.toUpperCase()} Clip`}
                  </Button>

                  {progressLabel && (
                    <div className="space-y-1.5" aria-live="polite">
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>{progressLabel}</span>
                        {progressRatio !== null && (
                          <span className="tabular-nums">{Math.round(progressRatio * 100)}%</span>
                        )}
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-secondary">
                        <div
                          className={cn(
                            "h-full rounded-full bg-primary",
                            progressRatio === null ? "audio-loading-bar w-1/3" : "transition-[width] duration-150",
                          )}
                          style={
                            progressRatio === null
                              ? undefined
                              : { width: `${Math.round(progressRatio * 100)}%` }
                          }
                        />
                      </div>
                    </div>
                  )}

                  {error && (
                    <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700" role="alert">
                      {error}
                    </p>
                  )}
                </CardContent>
              </Card>

              {/* Mobile: Tap card to reopen Clip Ready screen if closed */}
              {exported && (
                <button
                  type="button"
                  data-cuelume-navigate=""
                  onClick={() => setIsMobileResultOpen(true)}
                  className="md:hidden flex w-full items-center justify-between gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-left shadow-xs active:scale-[0.99] transition-transform"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-500 text-white">
                      <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-foreground">Clip Ready!</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {exported.file.name} • {formatBytes(exported.file.size)}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </button>
              )}

              {/* Desktop: Inline Clip Ready card */}
              <AnimatePresence>
                {exported && (
                  <motion.section
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 12, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
                    transition={{ type: "spring", stiffness: 320, damping: 24 }}
                    className="hidden md:block rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4 sm:p-5 space-y-3"
                    aria-live="polite"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="font-semibold text-foreground">Clip Ready!</h3>
                        <p className="text-xs text-muted-foreground truncate max-w-[260px]">
                          {exported.file.name}
                        </p>
                      </div>
                      <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 font-mono text-xs font-semibold text-emerald-700">
                        {formatBytes(exported.file.size)}
                      </span>
                    </div>

                    {exported.isVideo ? (
                      <video
                        src={exported.url}
                        controls
                        playsInline
                        className="aspect-video w-full rounded-xl bg-black"
                      />
                    ) : (
                      <audio src={exported.url} controls className="w-full" />
                    )}

                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        className="flex-1 rounded-xl"
                        onClick={() => downloadBlob(exported.file, exported.file.name)}
                      >
                        <Download className="h-4 w-4" />
                        Download
                      </Button>
                      <Button type="button" variant="outline" className="rounded-xl" onClick={resetAll}>
                        <RotateCcw className="h-4 w-4" />
                        New File
                      </Button>
                    </div>
                  </motion.section>
                )}
              </AnimatePresence>
            </div>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="video/*,audio/*,.mp4,.webm,.mov,.m4v,.mp3,.m4a,.wav,.ogg,.flac,.aac"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) loadFile(file);
          }}
        />
      </div>

      {/* Mobile Full-Screen Clip Ready Result Screen */}
      <MobileFullScreenDrawer
        open={Boolean(exported && isMobileResultOpen)}
        onClose={() => {
          setIsMobileResultOpen(false);
          play("navigate", { direction: "back", emphasis: "subtle" });
        }}
        title="Clip Ready!"
        backLabel="Editor"
        rightAction={
          exported ? (
            <Button
              size="sm"
              onClick={() => downloadBlob(exported.file, exported.file.name)}
              className="h-8 rounded-full px-3 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              Save
            </Button>
          ) : undefined
        }
        footer={
          exported ? (
            <div className="grid grid-cols-2 gap-2.5">
              <Button
                type="button"
                variant="outline"
                className="h-11 rounded-full"
                onClick={resetAll}
              >
                <RotateCcw className="h-4 w-4" />
                New File
              </Button>
              <Button
                type="button"
                variant="gradient"
                className="h-11 rounded-full"
                onClick={() => downloadBlob(exported.file, exported.file.name)}
              >
                <Download className="h-4 w-4" />
                Download
              </Button>
            </div>
          ) : undefined
        }
      >
        {exported ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-500 text-white">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-foreground">{exported.file.name}</p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {formatMediaTime(exported.durationSec)} • {formatBytes(exported.file.size)}
                </p>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-border/75 bg-slate-950 p-2 shadow-sm">
              {exported.isVideo ? (
                <video
                  src={exported.url}
                  controls
                  playsInline
                  className="aspect-video w-full rounded-xl bg-black"
                />
              ) : (
                <div className="flex flex-col items-center gap-4 px-3 py-6 text-white">
                  <span className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/20 text-sky-400">
                    <Music2 className="h-7 w-7" aria-hidden="true" />
                  </span>
                  <audio src={exported.url} controls className="w-full" />
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-border/70 bg-card/90 p-3.5 text-xs">
              <div>
                <p className="text-muted-foreground">Original</p>
                <p className="mt-0.5 font-mono font-semibold tabular-nums">
                  {formatMediaTime(duration)} • {formatBytes(sourceFile?.size ?? 0)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-muted-foreground">Exported</p>
                <p className="mt-0.5 font-mono font-semibold text-emerald-700 tabular-nums">
                  {formatMediaTime(exported.durationSec)} • {formatBytes(exported.file.size)}
                </p>
              </div>
            </div>
          </div>
        ) : null}
      </MobileFullScreenDrawer>
    </ToolPageLayout>
  );
}
