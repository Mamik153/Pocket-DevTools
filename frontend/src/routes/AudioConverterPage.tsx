import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { FFmpeg } from "@ffmpeg/ffmpeg";
import { toBlobURL } from "@ffmpeg/util";
import coreURL from "@ffmpeg/core?url";
import wasmURL from "@ffmpeg/core/wasm?url";
import { Download, FileAudio2, Music2, Pause, Play, RotateCcw, Square, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToolPageLayout } from "@/components/layout/ToolPageLayout";
import { downloadBlob, formatBytes } from "@/lib/pdf";

type AudioFormat = "mp3" | "m4a" | "wav" | "ogg" | "flac";
type AudioFile = { file: File; url: string };

const codec: Record<AudioFormat, string[]> = {
  mp3: ["-c:a", "libmp3lame", "-q:a", "2"],
  m4a: ["-c:a", "aac", "-b:a", "192k"],
  wav: ["-c:a", "pcm_s16le"],
  ogg: ["-c:a", "libvorbis", "-q:a", "5"],
  flac: ["-c:a", "flac"],
};

let audioContext: AudioContext | null = null;
const audioGraphs = new WeakMap<HTMLMediaElement, { context: AudioContext; analyser: AnalyserNode }>();
function getAudioGraph(audio: HTMLMediaElement) {
  const existing = audioGraphs.get(audio);
  if (existing) return existing;
  audioContext ??= new AudioContext();
  const analyser = audioContext.createAnalyser();
  analyser.fftSize = 64;
  audioContext.createMediaElementSource(audio).connect(analyser);
  analyser.connect(audioContext.destination);
  const graph = { context: audioContext, analyser };
  audioGraphs.set(audio, graph);
  return graph;
}

let ffmpeg: FFmpeg | null = null;
async function getFFmpeg() {
  if (!ffmpeg) {
    ffmpeg = new FFmpeg();
    try {
      await ffmpeg.load({
        coreURL: await toBlobURL(coreURL, "text/javascript"),
        wasmURL: await toBlobURL(wasmURL, "application/wasm"),
      });
    } catch (error) {
      ffmpeg = null;
      throw error;
    }
  }
  return ffmpeg;
}

const clock = (seconds: number) => {
  if (!Number.isFinite(seconds)) return "0:00";
  const value = Math.floor(seconds);
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`;
};

export function AudioConverterPage() {
  const [source, setSource] = useState<File | null>(null);
  const [output, setOutput] = useState<AudioFile | null>(null);
  const [target, setTarget] = useState<AudioFormat>("mp3");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [conversionProgress, setConversionProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [player, setPlayer] = useState<AudioFile | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [waveform, setWaveform] = useState<number[]>(() => Array(24).fill(4));
  const [entering, setEntering] = useState(false);
  const [closing, setClosing] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const inputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const urlsRef = useRef(new Set<string>());
  const sourceUrlRef = useRef<string | null>(null);
  const playOnOpenRef = useRef(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const audio = audioRef.current;
    if (audio && typeof AudioContext !== "undefined") {
      const graph = getAudioGraph(audio);
      audioContextRef.current = graph.context;
      analyserRef.current = graph.analyser;
    }
    return () => {
      if (animationRef.current !== null) cancelAnimationFrame(animationRef.current);
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
      urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  useEffect(() => {
    if (!playing || !analyserRef.current) return;
    const analyser = analyserRef.current;
    const frequencies = new Uint8Array(analyser.frequencyBinCount);
    const draw = () => {
      analyser.getByteFrequencyData(frequencies);
      setWaveform(Array.from({ length: 24 }, (_, index) => {
        const bucket = Math.floor(index * frequencies.length / 24);
        return 3 + (frequencies[bucket] / 255) * 25;
      }));
      animationRef.current = requestAnimationFrame(draw);
    };
    void audioContextRef.current?.resume();
    draw();
    return () => {
      if (animationRef.current !== null) cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    };
  }, [playing]);

  const clearUrls = () => {
    urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    urlsRef.current.clear();
  };
  const makeUrl = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    urlsRef.current.add(url);
    return url;
  };
  const reset = () => {
    audioRef.current?.pause();
    audioRef.current?.removeAttribute("src");
    audioRef.current?.load();
    clearUrls();
    sourceUrlRef.current = null;
    setSource(null);
    setOutput(null);
    setPlayer(null);
    setExpanded(false);
    setPlaying(false);
    setTime(0);
    playOnOpenRef.current = false;
    setError("");
    setProgress(null);
    setConversionProgress(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const convert = async () => {
    if (!source) return;
    setBusy(true);
    setError("");
    setProgress("Preparing the audio engine");
    setConversionProgress(null);
    let inputName: string | null = null;
    let outputName: string | null = null;
    let engine: FFmpeg | null = null;
    const onProgress = ({ progress: value }: { progress: number }) => {
      setConversionProgress(Math.max(0, Math.min(1, value)));
    };
    try {
      engine = await getFFmpeg();
      engine.on("progress", onProgress);
      setProgress("Converting your audio");
      const extension = source.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "audio";
      inputName = `source.${extension}`;
      outputName = `converted.${target}`;
      await engine.writeFile(inputName, new Uint8Array(await source.arrayBuffer()));
      await engine.exec(["-y", "-i", inputName, "-vn", ...codec[target], outputName]);
      const data = await engine.readFile(outputName);
      const blob = new Blob([data as BlobPart], { type: `audio/${target === "m4a" ? "mp4" : target}` });
      const next = {
        file: new File([blob], `${source.name.replace(/\.[^.]+$/, "")}.${target}`, { type: blob.type }),
        url: makeUrl(blob),
      };
      setOutput(next);
    } catch {
      setError("Could not convert this file. Try another supported input or output format.");
    } finally {
      if (engine) {
        engine.off("progress", onProgress);
        if (inputName) try { await engine.deleteFile(inputName); } catch { /* temporary file */ }
        if (outputName) try { await engine.deleteFile(outputName); } catch { /* temporary file */ }
      }
      setBusy(false);
      setProgress(null);
      setConversionProgress(null);
    }
  };

  const playFile = (file: File, url: string) => {
    const isNewTrack = player?.file !== file;
    const shouldDeferPlayback = isNewTrack || !expanded;
    setError("");
    if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = null;
    const audio = audioRef.current;
    if (audio) {
      if (audio.src !== url) audio.src = url;
      audio.currentTime = 0;
    }
    playOnOpenRef.current = shouldDeferPlayback;
    if (!shouldDeferPlayback) startPlayback();
    setPlayer({ file, url });
    setEntering(isNewTrack);
    setExpanded(!isNewTrack);
    setClosing(false);
    setTime(0);
    setWaveform(Array(24).fill(4));
  };
  const acceptFile = (file?: File) => {
    if (!file) return;
    audioRef.current?.pause();
    audioRef.current?.removeAttribute("src");
    audioRef.current?.load();
    clearUrls();
    sourceUrlRef.current = makeUrl(file);
    setSource(file);
    setOutput(null);
    setPlayer(null);
    setExpanded(false);
    setPlaying(false);
    playOnOpenRef.current = false;
    setError("");
  };
  const startPlayback = () => {
    const audio = audioRef.current;
    if (!audio) return;
    void audioContextRef.current?.resume();
    void audio.play().catch((cause: unknown) => {
      const reason = cause instanceof Error ? cause.message : "audio playback was rejected";
      setError(`Playback failed: ${reason}`);
    });
  };
  const seek = (seconds: number) => {
    if (audioRef.current) audioRef.current.currentTime = Math.max(0, Math.min(duration, seconds));
  };
  const togglePlayback = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      void audioContextRef.current?.resume();
      void audio.play();
    } else {
      audio.pause();
    }
  };
  const closePlayer = () => {
    if (closing) return;
    setClosing(true);
    playOnOpenRef.current = false;
    closeTimerRef.current = window.setTimeout(() => {
      audioRef.current?.pause();
      audioRef.current?.removeAttribute("src");
      audioRef.current?.load();
      setPlayer(null);
      setClosing(false);
    }, prefersReducedMotion ? 0 : 320);
  };

  return (
    <ToolPageLayout
      title="Audio Converter"
      description="Convert audio between popular formats. Files are processed in this browser and never uploaded."
      className="min-h-full"
    >
      <audio
        ref={audioRef}
        onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
        onDurationChange={(event) => setDuration(event.currentTarget.duration || 0)}
        onPlay={() => setPlaying(true)}
        onPause={() => {
          setPlaying(false);
          setWaveform(Array(24).fill(4));
        }}
        onEnded={() => {
          setPlaying(false);
          setWaveform(Array(24).fill(4));
        }}
      />
      <div className={`mx-auto w-full max-w-3xl space-y-5 ${player ? (expanded ? "pb-56 sm:pb-52" : "pb-24") : "pb-2"}`}>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7">
          <div className="mb-5 flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-primary/10 text-primary">
              <Music2 aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-semibold">Change your audio format</h2>
              <p className="text-sm text-muted-foreground">MP3, M4A, WAV, AAC, OGG, FLAC, and more</p>
            </div>
          </div>
          {!source ? (
            <button data-cuelume-tap=""
              onClick={() => inputRef.current?.click()}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => { event.preventDefault(); acceptFile(event.dataTransfer.files[0]); }}
              className="flex min-h-40 w-full flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border bg-secondary/20 p-5 text-center transition hover:border-primary/50 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Upload className="h-7 w-7 text-primary" aria-hidden="true" />
              <span className="font-medium">Choose an audio file</span>
              <span className="text-sm text-muted-foreground">or drop it here · processed locally</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-secondary/25 p-4">
              <FileAudio2 className="h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{source.name}</p>
                <p className="text-xs text-muted-foreground">Original · {formatBytes(source.size)}</p>
              </div>
              <Button variant="ghost" size="icon" aria-label="Remove audio file" disabled={busy} onClick={reset}>
                <X className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="sm" onClick={() => sourceUrlRef.current && playFile(source, sourceUrlRef.current)}>
                <Play className="h-4 w-4" />Play
              </Button>
            </div>
          )}
          <input
            ref={inputRef}
            type="file"
            accept="audio/*,.m4a,.mp3,.wav,.aac,.ogg,.flac,.aiff,.wma"
            className="sr-only"
            onChange={(event) => acceptFile(event.target.files?.[0])}
          />
          {source && (
            <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <label className="space-y-2 text-sm font-medium">
                Convert to
                <Select value={target} onValueChange={(value) => setTarget(value as AudioFormat)}>
                  <SelectTrigger aria-label="Convert to" className="mt-2 h-11 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mp3">MP3 · universal</SelectItem>
                    <SelectItem value="m4a">M4A · AAC</SelectItem>
                    <SelectItem value="wav">WAV · uncompressed</SelectItem>
                    <SelectItem value="ogg">OGG · Vorbis</SelectItem>
                    <SelectItem value="flac">FLAC · lossless</SelectItem>
                  </SelectContent>
                </Select>
              </label>
              <Button className="h-11" onClick={() => void convert()} disabled={busy}>
                <Music2 className="h-4 w-4" />
                {busy
                  ? "Converting…"
                  : output
                    ? `Convert again to ${target.toUpperCase()}`
                    : `Convert to ${target.toUpperCase()}`}
              </Button>
            </div>
          )}
          {progress && (
            <div className="mt-5 space-y-2" aria-live="polite">
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>{progress}</span>
                {conversionProgress !== null && <span>{Math.round(conversionProgress * 100)}%</span>}
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-label={progress} aria-valuemin={0} aria-valuemax={100} aria-valuenow={conversionProgress === null ? undefined : Math.round(conversionProgress * 100)}>
                <div className={`h-full rounded-full bg-primary ${conversionProgress === null ? "audio-loading-bar w-1/3" : "transition-[width] duration-150"}`} style={conversionProgress === null ? undefined : { width: `${Math.round(conversionProgress * 100)}%` }} />
              </div>
            </div>
          )}
          {error && <p className="mt-4 text-sm text-destructive" role="alert">{error}</p>}
        </div>

        {output && (
          <section className="rounded-2xl border border-primary/20 bg-primary/5 p-5 sm:p-6" aria-live="polite">
            <div className="mb-4 flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary text-primary-foreground">
                <FileAudio2 className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-semibold">Your audio is ready</h2>
                <p className="text-sm text-muted-foreground">{output.file.name}</p>
              </div>
            </div>
            <p className="mb-4 text-sm text-muted-foreground">
              {formatBytes(source?.size ?? 0)} <span aria-hidden="true">→</span> {formatBytes(output.file.size)}
            </p>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              <Button className="col-span-2 sm:col-span-1" onClick={() => downloadBlob(output.file, output.file.name)}>
                <Download className="h-4 w-4" />Download {target.toUpperCase()}
              </Button>
              <Button variant="outline" onClick={() => playFile(output.file, output.url)}>
                <Play className="h-4 w-4" />Play
              </Button>
              <Button variant="ghost" onClick={reset}>
                <RotateCcw className="h-4 w-4" />Convert another
              </Button>
            </div>
          </section>
        )}
      </div>

      <AnimatePresence>
        {player && (
          <motion.div
            key={player.url}
            initial={{ y: prefersReducedMotion ? 0 : 120, opacity: 0, scale: prefersReducedMotion ? 1 : 0.7 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: prefersReducedMotion ? 0 : 140, opacity: 0, scale: prefersReducedMotion ? 1 : 0.55, transition: { duration: prefersReducedMotion ? 0 : 0.22, ease: [0.4, 0, 1, 1] } }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.42, ease: [0.16, 1, 0.3, 1] }}
            onAnimationComplete={() => {
              if (entering) {
                setEntering(false);
                setExpanded(true);
              }
            }}
            className="fixed inset-x-0 bottom-0 z-50 flex justify-center px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] sm:px-4"
          >
            <motion.div
              layout
              animate={{ width: expanded ? "100%" : 58, height: expanded ? "auto" : 58, borderRadius: expanded ? 28 : 999 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.32, ease: [0.16, 1, 0.3, 1], layout: { duration: prefersReducedMotion ? 0 : 0.32, ease: [0.16, 1, 0.3, 1] } }}
              onAnimationComplete={() => {
                if (expanded && playOnOpenRef.current) {
                  playOnOpenRef.current = false;
                  startPlayback();
                }
              }}
              className={`relative max-w-2xl overflow-hidden shadow-2xl ${expanded ? "border border-border/80 bg-card" : "bg-primary"}`}
              style={{ borderRadius: 999 }}
            >
              {!expanded ? (
                <button data-cuelume-tap=""
                  className="grid h-full w-full place-items-center rounded-full p-0 text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={playing ? "Expand audio player" : "Play audio and expand player"}
                  onClick={() => {
                    if (audioRef.current?.paused) togglePlayback();
                    setExpanded(true);
                  }}
                >
                  <Music2 className="h-6 w-6" />
                </button>
              ) : (
                <>
                  <div className="flex min-h-[60px] items-center gap-3 px-4 py-1.5">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                      <Music2 className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{player.file.name}</p>
                      <p className="text-xs text-muted-foreground">{playing ? "Now playing" : "Paused"}</p>
                    </div>
                    <div className="flex h-8 shrink-0 items-center gap-[2px] text-primary" aria-label="Live audio visualization" role="img">
                      {waveform.map((height, index) => (
                        <i key={index} className="audio-wave-bar" style={{ transform: `scaleY(${height / 28})` }} />
                      ))}
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" aria-label="Close player" disabled={closing} onClick={closePlayer}>
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </>
              )}
              {expanded && (
                <motion.div initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: prefersReducedMotion ? 0 : 0.2 }} className="px-4 pb-4 sm:px-5">
                  <div className="flex items-center justify-between text-xs tabular-nums text-muted-foreground">
                    <span>{clock(time)}</span><span>{clock(duration)}</span>
                  </div>
                  <input aria-label="Seek audio" type="range" min={0} max={duration || 0} step="0.1" value={time} onChange={(event) => seek(Number(event.target.value))} className="mt-1 h-1.5 w-full cursor-pointer accent-primary" />
                  <div className="mt-3 flex items-center justify-center gap-3 sm:gap-5">
                    <Button variant="ghost" aria-label="Back 10 seconds" className="h-11 min-w-12 rounded-full px-2 text-xs font-semibold" onClick={() => seek(time - 10)}>
                      −10s
                    </Button>
                    <Button variant="outline" size="icon" aria-label={playing ? "Pause" : "Play"} className="h-12 w-12 rounded-full" onClick={togglePlayback}>
                      {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 fill-current" />}
                    </Button>
                    <Button variant="ghost" aria-label="Forward 10 seconds" className="h-11 min-w-12 rounded-full px-2 text-xs font-semibold" onClick={() => seek(time + 10)}>
                      +10s
                    </Button>
                    <Button variant="ghost" size="icon" aria-label="Stop" onClick={() => { if (audioRef.current) audioRef.current.currentTime = 0; setTime(0); setWaveform(Array(24).fill(4)); audioRef.current?.pause(); }}>
                      <Square className="h-4 w-4 fill-current" />
                    </Button>
                  </div>
                </motion.div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </ToolPageLayout>
  );
}
