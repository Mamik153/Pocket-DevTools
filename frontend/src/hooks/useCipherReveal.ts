import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { play } from "cuelume";

const DEFAULT_GLYPHS = "0123456789abcdef#$%&*+?@~";
const DEFAULT_PRESERVE_PATTERN = /\s/;
const DEFAULT_DURATION_MS = 460;
const ROW_STAGGER_MS = 35;
const MAX_ROW_STAGGER_MS = 300;
const GLYPH_STEP_MS = 36;
const MAX_SCRAMBLE_CHARS = 2000;

export interface CipherFrame {
  resolved: string;
  cipher: string;
}

export interface UseCipherRevealOptions {
  /** Monotonically increasing key to re-trigger the decryption reveal. */
  triggerKey: number;
  /** Characters to keep unscrambled as structural anchors (defaults to whitespace + newlines). */
  preservePattern?: RegExp;
  durationMs?: number;
  glyphs?: string;
  /** When false (e.g., while a mobile drawer is sliding in), hold on scrambled glyphs until true. */
  ready?: boolean;
}

/** Pure helper computing one frame of left-to-right cipher decryption. */
export const buildCipherFrame = (
  target: string,
  progress: number,
  preservePattern: RegExp = DEFAULT_PRESERVE_PATTERN,
  glyphs: string = DEFAULT_GLYPHS,
): CipherFrame => {
  const clamped = Math.max(0, Math.min(1, progress));
  const lockedCount = Math.floor(clamped * target.length);
  if (lockedCount >= target.length) {
    return { resolved: target, cipher: "" };
  }

  const resolved = target.slice(0, lockedCount);
  const scrambleEnd = Math.min(target.length, lockedCount + MAX_SCRAMBLE_CHARS);
  let cipher = "";
  for (let i = lockedCount; i < scrambleEnd; i += 1) {
    const ch = target[i];
    if (preservePattern.test(ch)) {
      cipher += ch;
    } else {
      cipher += glyphs[Math.floor(Math.random() * glyphs.length)];
    }
  }
  if (scrambleEnd < target.length) {
    cipher += target.slice(scrambleEnd);
  }
  return { resolved, cipher };
};

/**
 * Animates one or more strings with a left-to-right hacker-style glyph scramble
 * until resolving onto the real values. Skips animation when `prefers-reduced-motion` is set.
 */
export const useCipherReveal = (
  targets: readonly string[],
  {
    triggerKey,
    preservePattern = DEFAULT_PRESERVE_PATTERN,
    durationMs = DEFAULT_DURATION_MS,
    glyphs = DEFAULT_GLYPHS,
    ready = true,
  }: UseCipherRevealOptions,
): { frames: CipherFrame[]; isScrambling: boolean } => {
  const prefersReducedMotion = useReducedMotion();
  const [frames, setFrames] = useState<CipherFrame[]>(() =>
    targets.map((text) => ({ resolved: text, cipher: "" })),
  );
  const [isScrambling, setIsScrambling] = useState(false);
  const rafRef = useRef<number | null>(null);

  // Keep latest targets & pattern refs so inline arrays/RegExps never re-trigger the animation loop.
  const targetsRef = useRef(targets);
  targetsRef.current = targets;
  const preservePatternRef = useRef(preservePattern);
  preservePatternRef.current = preservePattern;

  useEffect(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const activeTargets = targetsRef.current;
    const hasAnyContent = activeTargets.some((t) => t.length > 0);
    if (prefersReducedMotion || !hasAnyContent || triggerKey === 0) {
      setFrames(activeTargets.map((text) => ({ resolved: text, cipher: "" })));
      setIsScrambling(false);
      return;
    }

    if (!ready) {
      setFrames(
        activeTargets.map((text) =>
          text ? buildCipherFrame(text, 0, preservePatternRef.current, glyphs) : { resolved: "", cipher: "" },
        ),
      );
      setIsScrambling(true);
      return;
    }

    const start = performance.now();
    let lastGlyphTick = -GLYPH_STEP_MS;
    const perRowDelay =
      activeTargets.length > 1
        ? Math.min(ROW_STAGGER_MS, MAX_ROW_STAGGER_MS / (activeTargets.length - 1))
        : 0;
    const totalDuration = durationMs + perRowDelay * Math.max(0, activeTargets.length - 1);

    setIsScrambling(true);
    play("loading", { theme: "bubble" });

    const step = (now: number) => {
      const elapsed = now - start;
      const shouldUpdateGlyphs =
        elapsed - lastGlyphTick >= GLYPH_STEP_MS || elapsed >= totalDuration;

      if (shouldUpdateGlyphs) {
        lastGlyphTick = elapsed;
        setFrames(
          activeTargets.map((target, rowIdx) => {
            if (!target) return { resolved: "", cipher: "" };
            const rowElapsed = Math.max(0, elapsed - rowIdx * perRowDelay);
            const progress = Math.min(1, rowElapsed / durationMs);
            return buildCipherFrame(
              target,
              progress,
              preservePatternRef.current,
              glyphs,
            );
          }),
        );
      }

      if (elapsed < totalDuration) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        setFrames(activeTargets.map((text) => ({ resolved: text, cipher: "" })));
        setIsScrambling(false);
        play("ready", { theme: "bubble" });
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [triggerKey, durationMs, glyphs, prefersReducedMotion, ready]);

  return { frames, isScrambling };
};
