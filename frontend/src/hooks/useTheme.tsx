import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";

export type ThemeMode = "light" | "dark";

export const PREFERENCES_STORAGE_KEY = "preferences";
const LIGHT_THEME_COLOR = "#f8fafc";
const DARK_THEME_COLOR = "#080d17";
const RIPPLE_DURATION_MS = 560;
const FALLBACK_TRANSITION_MS = 420;

interface ViewTransitionLike {
  ready: Promise<void>;
  finished: Promise<void>;
  skipTransition?: () => void;
}

type DocumentWithViewTransition = Document & {
  startViewTransition?: (updateCallback: () => void) => ViewTransitionLike;
};

export type ThemeToggleOrigin =
  | HTMLElement
  | { clientX: number; clientY: number }
  | null
  | undefined;

interface ThemeContextValue {
  theme: ThemeMode;
  isDark: boolean;
  setTheme: (next: ThemeMode, origin?: ThemeToggleOrigin) => void;
  toggleTheme: (origin?: ThemeToggleOrigin) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "light",
  isDark: false,
  setTheme: () => {},
  toggleTheme: () => {},
});

/** Read the persisted `preferences` JSON object without discarding unknown keys. */
export function readPreferences(): Record<string, unknown> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}

export function readSavedTheme(): ThemeMode {
  const preferences = readPreferences();
  return preferences.theme === "dark" ? "dark" : "light";
}

export function saveThemePreference(theme: ThemeMode): void {
  if (typeof window === "undefined") return;
  try {
    const current = readPreferences();
    window.localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({ ...current, theme }),
    );
  } catch {
    // Ignore storage quota or private browsing errors.
  }
}

export function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.dataset.theme = theme;
  root.style.colorScheme = theme;

  const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.content = theme === "dark" ? DARK_THEME_COLOR : LIGHT_THEME_COLOR;
  }
  const appleMeta = document.querySelector<HTMLMetaElement>(
    'meta[name="apple-mobile-web-app-status-bar-style"]',
  );
  if (appleMeta) {
    appleMeta.content = theme === "dark" ? "black-translucent" : "default";
  }
}

function resolveRippleCenter(origin?: ThemeToggleOrigin): { x: number; y: number } {
  if (typeof window === "undefined") return { x: 0, y: 0 };
  const fallback = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  if (!origin) return fallback;

  if (typeof HTMLElement !== "undefined" && origin instanceof HTMLElement) {
    const rect = origin.getBoundingClientRect();
    if (rect.width > 0 || rect.height > 0) {
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
    }
    return fallback;
  }

  if ("clientX" in origin && "clientY" in origin) {
    if (origin.clientX > 0 || origin.clientY > 0) {
      return { x: origin.clientX, y: origin.clientY };
    }
  }

  return fallback;
}

function triggerRippleWave(
  x: number,
  y: number,
  endRadius: number,
  nextTheme: ThemeMode,
): void {
  if (typeof document === "undefined" || !document.body) return;
  const wave = document.createElement("div");
  wave.setAttribute("aria-hidden", "true");
  wave.className = "theme-ripple-wave";
  const diameter = endRadius * 2;
  wave.style.width = `${diameter}px`;
  wave.style.height = `${diameter}px`;
  wave.style.left = `${x - endRadius}px`;
  wave.style.top = `${y - endRadius}px`;
  wave.dataset.targetTheme = nextTheme;
  document.body.appendChild(wave);

  const remove = () => {
    wave.remove();
  };

  if (typeof wave.animate === "function") {
    const anim = wave.animate(
      [
        { transform: "scale(0.02)", opacity: 0.85 },
        { transform: "scale(0.55)", opacity: 0.45, offset: 0.55 },
        { transform: "scale(1)", opacity: 0 },
      ],
      {
        duration: RIPPLE_DURATION_MS,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        fill: "forwards",
      },
    );
    anim.finished.then(remove).catch(remove);
  } else {
    window.setTimeout(remove, RIPPLE_DURATION_MS);
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(() => readSavedTheme());
  const activeTransitionRef = useRef<ViewTransitionLike | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onStorage = (event: StorageEvent) => {
      if (event.key !== PREFERENCES_STORAGE_KEY && event.key !== null) return;
      const saved = readSavedTheme();
      applyThemeToDocument(saved);
      setThemeState(saved);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    return () => {
      if (fallbackTimerRef.current !== null) {
        window.clearTimeout(fallbackTimerRef.current);
      }
    };
  }, []);

  const setTheme = useCallback(
    (nextTheme: ThemeMode, origin?: ThemeToggleOrigin) => {
      if (nextTheme === theme) return;

      const commit = () => {
        saveThemePreference(nextTheme);
        applyThemeToDocument(nextTheme);
        setThemeState(nextTheme);
      };

      if (typeof window === "undefined" || typeof document === "undefined") {
        commit();
        return;
      }

      const prefersReducedMotion =
        window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;

      const markTransitioning = (durationMs: number) => {
        const root = document.documentElement;
        root.setAttribute("data-theme-transitioning", "true");
        if (fallbackTimerRef.current !== null) {
          window.clearTimeout(fallbackTimerRef.current);
        }
        fallbackTimerRef.current = window.setTimeout(() => {
          root.removeAttribute("data-theme-transitioning");
          fallbackTimerRef.current = null;
        }, durationMs);
      };

      if (prefersReducedMotion) {
        markTransitioning(200);
        commit();
        return;
      }

      const { x, y } = resolveRippleCenter(origin);
      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y),
      );

      const doc = document as DocumentWithViewTransition;
      if (typeof doc.startViewTransition === "function") {
        try {
          activeTransitionRef.current?.skipTransition?.();
        } catch {
          // Ignore skip errors from already-finished transitions.
        }

        const transition = doc.startViewTransition(() => {
          flushSync(commit);
        });
        activeTransitionRef.current = transition;

        triggerRippleWave(x, y, endRadius, nextTheme);

        transition.ready
          .then(() => {
            document.documentElement.animate(
              {
                clipPath: [
                  `circle(0px at ${x}px ${y}px)`,
                  `circle(${endRadius}px at ${x}px ${y}px)`,
                ],
              },
              {
                duration: RIPPLE_DURATION_MS,
                easing: "cubic-bezier(0.22, 1, 0.36, 1)",
                pseudoElement: "::view-transition-new(root)",
              },
            );
          })
          .catch(() => {
            // View transition aborted or unsupported in current frame.
          });

        transition.finished
          .finally(() => {
            if (activeTransitionRef.current === transition) {
              activeTransitionRef.current = null;
            }
          })
          .catch(() => {});

        return;
      }

      // Fallback when View Transitions API is unavailable: smooth color transition + expanding ripple wave.
      markTransitioning(FALLBACK_TRANSITION_MS);
      commit();
      triggerRippleWave(x, y, endRadius, nextTheme);
    },
    [theme],
  );

  const toggleTheme = useCallback(
    (origin?: ThemeToggleOrigin) => {
      setTheme(theme === "dark" ? "light" : "dark", origin);
    },
    [setTheme, theme],
  );

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark: theme === "dark",
        setTheme,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
