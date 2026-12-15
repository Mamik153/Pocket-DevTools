import { Moon, Sun } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useTheme } from "@/hooks/useTheme";
import { cn } from "@/lib/utils";

type ThemeToggleVariant = "mobile-pill" | "header-pill" | "footer";

interface ThemeToggleProps {
  variant?: ThemeToggleVariant;
  className?: string;
}

export function ThemeToggle({ variant = "footer", className }: ThemeToggleProps) {
  const { isDark, toggleTheme } = useTheme();
  const prefersReducedMotion = useReducedMotion();

  const label = isDark ? "Switch to light mode" : "Switch to dark mode";

  const animatedIcon = (iconSizeClass: string) => (
    <span className="relative inline-flex items-center justify-center">
      <AnimatePresence mode="wait" initial={false}>
        {isDark ? (
          <motion.span
            key="sun"
            initial={prefersReducedMotion ? false : { rotate: -70, scale: 0.65, opacity: 0 }}
            animate={{ rotate: 0, scale: 1, opacity: 1 }}
            exit={prefersReducedMotion ? undefined : { rotate: 70, scale: 0.65, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="inline-flex"
          >
            <Sun className={cn(iconSizeClass, "text-amber-400")} aria-hidden="true" />
          </motion.span>
        ) : (
          <motion.span
            key="moon"
            initial={prefersReducedMotion ? false : { rotate: 70, scale: 0.65, opacity: 0 }}
            animate={{ rotate: 0, scale: 1, opacity: 1 }}
            exit={prefersReducedMotion ? undefined : { rotate: -70, scale: 0.65, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="inline-flex"
          >
            <Moon className={cn(iconSizeClass, "text-primary")} aria-hidden="true" />
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );

  if (variant === "mobile-pill") {
    return (
      <div
        className={cn(
          "rounded-full  shadow-[0_12px_36px_-8px_rgba(15,23,42,0.22)] dark:shadow-[0_12px_36px_-8px_rgba(0,0,0,0.65)] backdrop-blur-2xl",
          className,
        )}
      >
        <button
          type="button"
          data-cuelume-toggle=""
          aria-label={label}
          aria-pressed={isDark}
          onClick={(event) => toggleTheme(event.currentTarget)}
          className="inline-flex h-13 w-13 items-center justify-center rounded-full border border-border/60 bg-background/75 text-foreground transition-transform active:scale-92 hover:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {animatedIcon("h-4 w-4")}
        </button>
      </div>
    );
  }

  if (variant === "header-pill") {
    return (
      <button
        type="button"
        data-cuelume-toggle=""
        aria-label={label}
        aria-pressed={isDark}
        title={label}
        onClick={(event) => toggleTheme(event.currentTarget)}
        className={cn(
          "inline-flex h-8 w-8 items-center justify-center rounded-full border border-border/75 bg-background/75 text-foreground shadow-2xs transition-colors hover:border-primary/40 hover:bg-secondary/70 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          className,
        )}
      >
        {animatedIcon("h-4 w-4")}
      </button>
    );
  }

  return (
    <button
      type="button"
      data-cuelume-toggle=""
      aria-label={label}
      aria-pressed={isDark}
      onClick={(event) => toggleTheme(event.currentTarget)}
      className={cn(
        "inline-flex items-center gap-1 rounded px-1.5 py-0.5 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      {animatedIcon("h-3.5 w-3.5")}
      <span>{isDark ? "Dark" : "Light"}</span>
    </button>
  );
}
