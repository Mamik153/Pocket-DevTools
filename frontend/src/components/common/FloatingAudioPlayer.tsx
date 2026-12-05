import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronDown, Music2, Pause, Play, Square, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const DEFAULT_WAVEFORM_BARS = 24;

export function createIdleWaveform(bars = DEFAULT_WAVEFORM_BARS): number[] {
  return Array(bars).fill(4);
}

export interface FloatingAudioPlayerProps {
  open: boolean;
  instanceKey: string;
  expanded: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  onEnterComplete?: () => void;
  onExpandComplete?: () => void;
  closing?: boolean;
  onClose: () => void;
  collapsedAriaLabel: string;
  onCollapsedClick: () => void;
  collapsedIcon?: ReactNode;
  icon?: ReactNode;
  title: string;
  subtitle: string;
  waveform: number[];
  waveformAriaLabel?: string;
  progressLeftLabel: string;
  progressRightLabel: string;
  progressValue: number;
  progressMax: number;
  progressStep?: number | string;
  seekAriaLabel: string;
  onSeek: (value: number) => void;
  isPlaying: boolean;
  onTogglePlayPause: () => void;
  playDisabled?: boolean;
  onStepBack: () => void;
  stepBackLabel: string;
  stepBackContent: ReactNode;
  stepBackDisabled?: boolean;
  onStepForward: () => void;
  stepForwardLabel: string;
  stepForwardContent: ReactNode;
  stepForwardDisabled?: boolean;
  onStop: () => void;
  stopDisabled?: boolean;
  headerActions?: ReactNode;
  extraControls?: ReactNode;
  errorBanner?: ReactNode;
  allowCollapse?: boolean;
  className?: string;
}

export function FloatingAudioPlayer({
  open,
  instanceKey,
  expanded,
  onExpandedChange,
  onEnterComplete,
  onExpandComplete,
  closing = false,
  onClose,
  collapsedAriaLabel,
  onCollapsedClick,
  collapsedIcon,
  icon,
  title,
  subtitle,
  waveform,
  waveformAriaLabel = "Live audio visualization",
  progressLeftLabel,
  progressRightLabel,
  progressValue,
  progressMax,
  progressStep = 0.1,
  seekAriaLabel,
  onSeek,
  isPlaying,
  onTogglePlayPause,
  playDisabled = false,
  onStepBack,
  stepBackLabel,
  stepBackContent,
  stepBackDisabled = false,
  onStepForward,
  stepForwardLabel,
  stepForwardContent,
  stepForwardDisabled = false,
  onStop,
  stopDisabled = false,
  headerActions,
  extraControls,
  errorBanner,
  allowCollapse = false,
  className,
}: FloatingAudioPlayerProps) {
  const prefersReducedMotion = useReducedMotion();

  const content = (
    <AnimatePresence>
      {open ? (
        <motion.div
          key={instanceKey}
          initial={{
            y: prefersReducedMotion ? 0 : 120,
            opacity: 0,
            scale: prefersReducedMotion ? 1 : 0.7,
          }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{
            y: prefersReducedMotion ? 0 : 140,
            opacity: 0,
            scale: prefersReducedMotion ? 1 : 0.55,
            transition: {
              duration: prefersReducedMotion ? 0 : 0.22,
              ease: [0.4, 0, 1, 1],
            },
          }}
          transition={{
            duration: prefersReducedMotion ? 0 : 0.42,
            ease: [0.16, 1, 0.3, 1],
          }}
          onAnimationComplete={onEnterComplete}
          className={cn(
            "pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex justify-center px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] sm:px-4",
            className,
          )}
        >
          <motion.div
            layout
            animate={{
              width: expanded ? "100%" : 58,
              height: expanded ? "auto" : 58,
              borderRadius: expanded ? 28 : 999,
            }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.32,
              ease: [0.16, 1, 0.3, 1],
              layout: {
                duration: prefersReducedMotion ? 0 : 0.32,
                ease: [0.16, 1, 0.3, 1],
              },
            }}
            onAnimationComplete={onExpandComplete}
            className={cn(
              "pointer-events-auto relative max-w-2xl overflow-hidden shadow-2xl",
              expanded
                ? "border border-border/80 bg-card/98 backdrop-blur-xl"
                : "bg-primary",
            )}
            style={{ borderRadius: 999 }}
          >
            {!expanded ? (
              <button
                type="button"
                data-cuelume-tap=""
                className="grid h-full w-full place-items-center rounded-full p-0 text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={collapsedAriaLabel}
                onClick={onCollapsedClick}
              >
                {collapsedIcon ?? <Music2 className="h-6 w-6" aria-hidden="true" />}
              </button>
            ) : (
              <>
                <div className="flex min-h-[60px] items-center gap-3 px-4 py-2">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                    {icon ?? <Music2 className="h-5 w-5" aria-hidden="true" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">{title}</p>
                    <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
                  </div>
                  <div
                    className="flex h-8 shrink-0 items-center gap-[2px] text-primary"
                    aria-label={waveformAriaLabel}
                    role="img"
                  >
                    {waveform.map((height, index) => (
                      <i
                        key={index}
                        className="audio-wave-bar"
                        style={{ transform: `scaleY(${height / 28})` }}
                      />
                    ))}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {headerActions}
                    {allowCollapse && onExpandedChange ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 rounded-full"
                        aria-label="Minimize player"
                        onClick={() => onExpandedChange(false)}
                      >
                        <ChevronDown className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 rounded-full"
                      aria-label="Close player"
                      disabled={closing}
                      onClick={onClose}
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>

                <motion.div
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
                  className="px-4 pb-4 sm:px-5"
                >
                  <div className="flex items-center justify-between text-xs tabular-nums text-muted-foreground">
                    <span>{progressLeftLabel}</span>
                    <span>{progressRightLabel}</span>
                  </div>
                  <input
                    aria-label={seekAriaLabel}
                    type="range"
                    min={0}
                    max={progressMax}
                    step={progressStep}
                    value={progressValue}
                    disabled={progressMax <= 0}
                    onChange={(event) => onSeek(Number(event.target.value))}
                    className="mt-1 h-1.5 w-full cursor-pointer accent-primary disabled:cursor-default disabled:opacity-50"
                  />

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="hidden sm:flex sm:flex-1" aria-hidden="true" />
                    <div className="flex flex-1 items-center justify-center gap-3 sm:flex-none sm:gap-5">
                      <Button
                        type="button"
                        variant="ghost"
                        aria-label={stepBackLabel}
                        disabled={stepBackDisabled}
                        className="h-11 min-w-11 rounded-full px-2 text-xs font-semibold"
                        onClick={onStepBack}
                      >
                        {stepBackContent}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label={isPlaying ? "Pause" : "Play"}
                        disabled={playDisabled}
                        className="h-12 w-12 rounded-full"
                        onClick={onTogglePlayPause}
                      >
                        {isPlaying ? (
                          <Pause className="h-5 w-5" aria-hidden="true" />
                        ) : (
                          <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        aria-label={stepForwardLabel}
                        disabled={stepForwardDisabled}
                        className="h-11 min-w-11 rounded-full px-2 text-xs font-semibold"
                        onClick={onStepForward}
                      >
                        {stepForwardContent}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Stop"
                        disabled={stopDisabled}
                        onClick={onStop}
                      >
                        <Square className="h-4 w-4 fill-current" aria-hidden="true" />
                      </Button>
                    </div>
                    <div className="flex items-center justify-end gap-1.5 sm:flex-1">
                      {extraControls}
                    </div>
                  </div>

                  {errorBanner}
                </motion.div>
              </>
            )}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );

  if (typeof document === "undefined") return content;
  return createPortal(content, document.body);
}
