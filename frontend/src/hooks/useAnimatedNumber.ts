import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { play } from "cuelume";

export interface UseAnimatedNumberOptions {
  durationMs?: number;
  playCue?: boolean;
  cueThreshold?: number;
}

/**
 * Smoothly interpolates numeric state changes for calculator readouts and optionally
 * triggers a subtle Cuelume `count` cue when the value changes meaningfully.
 */
export function useAnimatedNumber(
  target: number,
  { durationMs = 360, playCue = false, cueThreshold = 0.01 }: UseAnimatedNumberOptions = {},
): number {
  const prefersReducedMotion = useReducedMotion();
  const safeTarget = Number.isFinite(target) ? target : 0;
  const [displayValue, setDisplayValue] = useState(safeTarget);
  const currentRef = useRef(safeTarget);
  const prevTargetRef = useRef(safeTarget);
  const lastCueAtRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const from = currentRef.current;
    const delta = safeTarget - from;

    if (prefersReducedMotion || Math.abs(delta) < 1e-6) {
      currentRef.current = safeTarget;
      prevTargetRef.current = safeTarget;
      setDisplayValue(safeTarget);
      return;
    }

    if (playCue && Math.abs(safeTarget - prevTargetRef.current) >= cueThreshold) {
      const now = performance.now();
      if (now - lastCueAtRef.current > 220) {
        lastCueAtRef.current = now;
        play("count", {
          duration: Math.max(300, Math.min(2000, durationMs)),
          direction: delta < 0 ? "back" : "forward",
          emphasis: "subtle",
          volume: 0.45,
        });
      }
    }
    prevTargetRef.current = safeTarget;

    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / durationMs);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - t, 3);
      const next = from + delta * eased;
      currentRef.current = next;
      setDisplayValue(next);

      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        currentRef.current = safeTarget;
        setDisplayValue(safeTarget);
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [safeTarget, durationMs, playCue, cueThreshold, prefersReducedMotion]);

  return displayValue;
}
