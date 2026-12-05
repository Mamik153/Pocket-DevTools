import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Pause,
  Play,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { UseMarkdownTtsResult } from "@/hooks/useMarkdownTts";
import { cn } from "@/lib/utils";

const TTS_RATES = [
  { value: "0.75", label: "0.75x" },
  { value: "1", label: "1x" },
  { value: "1.25", label: "1.25x" },
  { value: "1.5", label: "1.5x" },
  { value: "1.75", label: "1.75x" },
  { value: "2", label: "2x" },
] as const;

const PILL_EQ_BARS = 4;

function formatDurationEstimate(seconds: number): string {
  if (seconds <= 0) return "0s";
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return `${secs}s`;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

interface MarkdownTtsButtonProps {
  tts: UseMarkdownTtsResult;
  onActivate: () => void;
  disabled?: boolean;
  iconOnly?: boolean;
  className?: string;
}

export function MarkdownTtsButton({
  tts,
  onActivate,
  disabled = false,
  iconOnly = false,
  className,
}: MarkdownTtsButtonProps) {
  const isPlaying = tts.status === "playing";
  const isPaused = tts.status === "paused";
  const isUnavailable = !tts.isSupported || tts.chunks.length === 0;

  const label = !tts.isSupported
    ? "TTS Unsupported"
    : isPlaying
      ? "Pause"
      : isPaused
        ? "Resume"
        : "Listen";

  return (
    <Button
      type="button"
      variant="secondary"
      size={iconOnly ? "icon" : "sm"}
      disabled={disabled || isUnavailable}
      onClick={() => {
        onActivate();
        tts.togglePlayPause();
      }}
      title={
        !tts.isSupported
          ? "Web Speech API is not supported in this browser."
          : tts.chunks.length === 0
            ? "Add readable markdown content to listen."
            : `${label} (${formatDurationEstimate(tts.estimatedSeconds)})`
      }
      aria-label={label}
      className={cn(
        "shrink-0 whitespace-nowrap",
        iconOnly && "h-8 w-8 rounded-full",
        (isPlaying || isPaused) && "bg-primary/12 text-primary hover:bg-primary/18",
        className,
      )}
    >
      {isPlaying ? (
        <Pause className="h-3.5 w-3.5" aria-hidden="true" />
      ) : isPaused ? (
        <Play className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      {!iconOnly ? <span>{label}</span> : null}
    </Button>
  );
}

interface MarkdownTtsDynamicIslandProps {
  tts: UseMarkdownTtsResult;
  open: boolean;
  onClose: () => void;
}

export function MarkdownTtsDynamicIsland({
  tts,
  open,
  onClose,
}: MarkdownTtsDynamicIslandProps) {
  const prefersReducedMotion = useReducedMotion();
  const [eqHeights, setEqHeights] = useState<number[]>(() => Array(PILL_EQ_BARS).fill(0.35));
  const isPlaying = tts.status === "playing";
  const totalChunks = tts.chunks.length;
  const activeIndex = Math.min(tts.currentChunkIndex, Math.max(0, totalChunks - 1));
  const currentChunk = tts.currentChunk;

  useEffect(() => {
    if (!open || !isPlaying || prefersReducedMotion) {
      setEqHeights(Array(PILL_EQ_BARS).fill(0.35));
      return;
    }

    let rafId: number | null = null;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = (now - start) / 1000;
      const rateFactor = Math.max(0.75, tts.rate);
      setEqHeights(
        Array.from({ length: PILL_EQ_BARS }, (_, index) => {
          const wave = Math.sin(elapsed * 6.5 * rateFactor + index * 1.15);
          return 0.3 + ((wave + 1) * 0.5) * 0.7;
        }),
      );
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [open, isPlaying, prefersReducedMotion, tts.rate]);

  const smoothOut: [number, number, number, number] = [0.22, 1, 0.36, 1];
  const metaText =
    totalChunks > 0
      ? `${activeIndex + 1}/${totalChunks} · ~${formatDurationEstimate(tts.estimatedSeconds)}`
      : "No content";

  const pillContent = (
    <AnimatePresence>
      {open ? (
        <motion.aside
          key="markdown-tts-island"
          aria-label="Markdown speech player"
          initial={
            prefersReducedMotion
              ? { opacity: 0 }
              : { opacity: 0, scaleX: 0.78, scaleY: 0.9, filter: "blur(4px)" }
          }
          animate={{ opacity: 1, scaleX: 1, scaleY: 1, filter: "blur(0px)" }}
          exit={
            prefersReducedMotion
              ? { opacity: 0 }
              : { opacity: 0, scale: 0.9, transition: { duration: 0.18, ease: smoothOut } }
          }
          transition={
            prefersReducedMotion
              ? { duration: 0.16 }
              : {
                  scaleX: { type: "spring", stiffness: 320, damping: 22 },
                  scaleY: { type: "spring", stiffness: 340, damping: 26 },
                  opacity: { duration: 0.22, ease: smoothOut },
                  filter: { duration: 0.24, ease: smoothOut },
                }
          }
          className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 z-[60] w-[min(calc(90vw-1rem),34rem)] -translate-x-1/2 md:bottom-auto md:top-8"
        >
          <div className="flex items-center gap-1.5 rounded-full border border-white/70 bg-card px-2 py-1.5 shadow-glass backdrop-blur-xl sm:gap-2 sm:px-2.5">
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-primary/20 bg-primary/10 text-primary"
              aria-hidden="true"
            >
              {isPlaying ? (
                <span className="flex h-3.5 items-center gap-[2px]">
                  {eqHeights.map((scale, index) => (
                    <i
                      key={index}
                      className="block h-3.5 w-[2px] origin-center rounded-full bg-current transition-transform duration-75"
                      style={{ transform: `scaleY(${scale})` }}
                    />
                  ))}
                </span>
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
            </span>

            <div className="min-w-0 flex-1 pr-1">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-xs font-semibold tracking-tight text-foreground">
                  {currentChunk?.sectionTitle ?? "Markdown Speech"}
                </p>
                <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                  {metaText}
                </span>
              </div>
              {currentChunk ? (
                <p
                  className="hidden truncate text-[11px] text-muted-foreground sm:block"
                  title={currentChunk.text}
                >
                  {currentChunk.text}
                </p>
              ) : null}
            </div>

            <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 rounded-full"
                onClick={tts.prevChunk}
                disabled={!tts.isSupported || activeIndex <= 0}
                aria-label="Previous section chunk"
                title="Previous"
              >
                <SkipBack className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>

              <Button
                type="button"
                variant={isPlaying ? "default" : "secondary"}
                size="icon"
                className="h-8 w-8 rounded-full"
                onClick={tts.togglePlayPause}
                disabled={!tts.isSupported || totalChunks === 0}
                aria-label={isPlaying ? "Pause speech" : "Play speech"}
                title={isPlaying ? "Pause" : "Play"}
              >
                {isPlaying ? (
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                )}
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 rounded-full"
                onClick={tts.nextChunk}
                disabled={!tts.isSupported || activeIndex >= totalChunks - 1}
                aria-label="Next section chunk"
                title="Next"
              >
                <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>

              <Select
                value={String(tts.rate)}
                onValueChange={(val) => tts.setRate(Number(val))}
              >
                <SelectTrigger
                  aria-label="Speech speed"
                  className="h-7 w-12 rounded-full border-border/60 bg-secondary/70 px-1.5 text-[11px] font-semibold sm:w-[3.6rem] sm:px-2"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="z-[70]">
                  {TTS_RATES.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 rounded-full"
                    aria-label="Speech settings"
                    title="Voice & reading settings"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="z-[70] w-72 space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="tts-voice-select" className="text-xs font-semibold">
                      Voice
                    </Label>
                    {tts.voices.length > 0 ? (
                      <Select
                        value={tts.selectedVoiceURI}
                        onValueChange={tts.setSelectedVoiceURI}
                      >
                        <SelectTrigger id="tts-voice-select" className="h-9 text-xs">
                          <SelectValue placeholder="System default voice" />
                        </SelectTrigger>
                        <SelectContent className="z-[70] max-h-60">
                          {tts.voices.map((voice) => (
                            <SelectItem key={voice.voiceURI} value={voice.voiceURI}>
                              {voice.name} ({voice.lang})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        Using browser default voice.
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <Label htmlFor="tts-skip-code" className="text-xs font-semibold">
                        Skip code blocks
                      </Label>
                      <p className="text-[11px] text-muted-foreground">
                        Announce fenced code blocks without reading lines.
                      </p>
                    </div>
                    <Switch
                      id="tts-skip-code"
                      checked={tts.skipCodeBlocks}
                      onCheckedChange={tts.setSkipCodeBlocks}
                    />
                  </div>

                  {tts.sections.length > 1 ? (
                    <div className="space-y-1.5 border-t border-border/60 pt-3">
                      <span className="block text-xs font-semibold">Jump to section</span>
                      <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
                        {tts.sections.map((section) => {
                          const isCurrentSection =
                            currentChunk?.sectionIndex === section.index;
                          return (
                            <button
                              key={`${section.index}-${section.title}`}
                              type="button"
                              onClick={() => {
                                tts.jumpToSection(section.index);
                                if (tts.status !== "playing") {
                                  tts.play(section.firstChunkIndex);
                                }
                              }}
                              className={cn(
                                "flex w-full items-center justify-between rounded-md px-2 py-1 text-left text-xs transition-colors",
                                isCurrentSection
                                  ? "bg-primary/15 font-medium text-primary"
                                  : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                              )}
                            >
                              <span className="truncate">{section.title}</span>
                              <span className="ml-2 shrink-0 text-[10px] opacity-75">
                                {section.chunkCount}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                </PopoverContent>
              </Popover>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 rounded-full"
                onClick={() => {
                  tts.stop();
                  onClose();
                }}
                aria-label="Close speech player"
                title="Stop & close"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>

          {tts.error ? (
            <p
              className="mx-auto mt-1.5 w-fit max-w-full rounded-full border border-rose-200 bg-rose-50/95 px-3 py-1 text-center text-[11px] font-medium text-rose-700 shadow-xs backdrop-blur-md"
              role="status"
            >
              {tts.error}
            </p>
          ) : null}
        </motion.aside>
      ) : null}
    </AnimatePresence>
  );

  if (typeof document === "undefined") return pillContent;
  return createPortal(pillContent, document.body);
}
