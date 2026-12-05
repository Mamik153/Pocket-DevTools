import {
  Pause,
  Play,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Square,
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
  { value: "1", label: "1.0x" },
  { value: "1.25", label: "1.25x" },
  { value: "1.5", label: "1.5x" },
  { value: "1.75", label: "1.75x" },
  { value: "2", label: "2.0x" },
] as const;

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
  compact?: boolean;
  className?: string;
}

export function MarkdownTtsButton({
  tts,
  onActivate,
  disabled = false,
  compact = false,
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
      variant={isPlaying || isPaused ? "default" : "outline"}
      size="sm"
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
        compact && "h-8 rounded-full px-3 text-xs",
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
      <span>{label}</span>
    </Button>
  );
}

interface MarkdownTtsPlayerBarProps {
  tts: UseMarkdownTtsResult;
  onClose?: () => void;
  className?: string;
}

export function MarkdownTtsPlayerBar({
  tts,
  onClose,
  className,
}: MarkdownTtsPlayerBarProps) {
  const totalChunks = tts.chunks.length;
  const activeIndex = Math.min(tts.currentChunkIndex, Math.max(0, totalChunks - 1));
  const progressPct =
    totalChunks > 0
      ? Math.round(((activeIndex + (tts.status === "idle" ? 0 : 1)) / totalChunks) * 100)
      : 0;
  const currentChunk = tts.currentChunk;
  const isPlaying = tts.status === "playing";
  const isActive = isPlaying || tts.status === "paused";

  return (
    <div
      className={cn(
        "relative overflow-hidden border-b border-border/60 bg-secondary/35 px-3 py-2.5 sm:px-4",
        className,
      )}
      role="region"
      aria-label="Markdown text-to-speech player"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant={isPlaying ? "default" : "secondary"}
            size="icon"
            className="h-8 w-8 rounded-lg"
            onClick={tts.togglePlayPause}
            disabled={!tts.isSupported || totalChunks === 0}
            aria-label={isPlaying ? "Pause speech" : "Play speech"}
            title={isPlaying ? "Pause" : "Play"}
          >
            {isPlaying ? (
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-lg"
            onClick={tts.prevChunk}
            disabled={!tts.isSupported || activeIndex <= 0}
            aria-label="Previous section chunk"
            title="Previous chunk"
          >
            <SkipBack className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-lg"
            onClick={tts.nextChunk}
            disabled={!tts.isSupported || activeIndex >= totalChunks - 1}
            aria-label="Next section chunk"
            title="Next chunk"
          >
            <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-lg"
            onClick={tts.stop}
            disabled={!isActive && activeIndex === 0}
            aria-label="Stop speech"
            title="Stop"
          >
            <Square className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>

        <div className="min-w-0 flex-1 px-1">
          <div className="flex items-center gap-2 text-[11px] font-medium text-foreground">
            <span className="truncate">
              {currentChunk?.sectionTitle ?? "Ready to read"}
            </span>
            <span className="shrink-0 text-muted-foreground">
              {totalChunks > 0
                ? `${activeIndex + 1}/${totalChunks} · ~${formatDurationEstimate(tts.estimatedSeconds)}`
                : "No content"}
            </span>
          </div>
          {currentChunk ? (
            <p
              className="truncate text-xs text-muted-foreground"
              title={currentChunk.text}
            >
              {currentChunk.text}
            </p>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5">
          <Select
            value={String(tts.rate)}
            onValueChange={(val) => tts.setRate(Number(val))}
          >
            <SelectTrigger
              aria-label="Speech speed"
              className="h-8 w-[4.6rem] rounded-lg px-2 text-xs"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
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
                variant="outline"
                size="icon"
                className="h-8 w-8 rounded-lg"
                aria-label="Speech settings"
                title="Voice & reading settings"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72 space-y-4">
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
                    <SelectContent className="max-h-60">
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

          {onClose ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 rounded-lg"
              onClick={() => {
                tts.stop();
                onClose();
              }}
              aria-label="Close speech player"
              title="Close player"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          ) : null}
        </div>
      </div>

      {tts.error ? (
        <p className="mt-1.5 text-xs text-rose-700" role="status">
          {tts.error}
        </p>
      ) : null}

      <div
        className="absolute inset-x-0 bottom-0 h-0.5 bg-border/50"
        aria-hidden="true"
      >
        <div
          className="h-full bg-primary transition-all duration-200"
          style={{ width: `${progressPct}%` }}
        />
      </div>
    </div>
  );
}
