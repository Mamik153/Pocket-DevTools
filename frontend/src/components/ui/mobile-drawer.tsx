import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion, type PanInfo } from "framer-motion";
import { ChevronLeft, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface MobileDrawerState {
  inDrawer: boolean;
  settled: boolean;
}

const MobileDrawerContext = createContext<MobileDrawerState>({
  inDrawer: false,
  settled: true,
});

export function useMobileDrawerState(): MobileDrawerState {
  return useContext(MobileDrawerContext);
}

export function isMobileViewport(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(max-width: 767px)").matches;
}

interface MobileFullScreenDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  backLabel?: string;
  rightAction?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
  desktopBreakpoint?: "md" | "lg";
}

export function MobileFullScreenDrawer({
  open,
  onClose,
  title,
  backLabel = "Back",
  rightAction,
  footer,
  children,
  className,
  desktopBreakpoint = "md",
}: MobileFullScreenDrawerProps) {
  const prefersReducedMotion = useReducedMotion();
  const scrollBodyRef = useRef<HTMLDivElement>(null);
  const [settled, setSettled] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    if (!open) return;
    scrollBodyRef.current?.scrollTo(0, 0);
    headingRef.current?.focus({ preventScroll: true });
  }, [open, title]);

  useLayoutEffect(() => {
    if (!open) {
      setSettled(false);
      return;
    }
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
    const frameId = window.requestAnimationFrame(() => {
      if (scrollBodyRef.current) {
        scrollBodyRef.current.scrollTop = 0;
      }
    });
    if (prefersReducedMotion) {
      setSettled(true);
      return () => window.cancelAnimationFrame(frameId);
    }
    // Guarantee settled becomes true even if onAnimationComplete is skipped.
    const settleTimer = window.setTimeout(() => setSettled(true), 240);
    return () => {
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(settleTimer);
    };
  }, [open, prefersReducedMotion]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const content = (
    <AnimatePresence>
      {open ? (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          initial={prefersReducedMotion ? false : { x: "100%", opacity: 0.92 }}
          animate={{ x: 0, opacity: 1 }}
          exit={prefersReducedMotion ? undefined : { x: "100%", opacity: 0.92 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          onAnimationComplete={() => setSettled(true)}
          className={cn(
            "fixed inset-0 z-50 flex flex-col overflow-x-hidden bg-background/98 backdrop-blur-2xl",
            desktopBreakpoint === "lg" ? "lg:hidden" : "md:hidden",
            className,
          )}
        >
          {/* Native iOS-style top navigation bar */}
          <header className="relative flex min-h-14 shrink-0 items-center justify-between gap-2 border-b border-border/60 bg-card/90 px-3 py-1 pt-[max(0.25rem,env(safe-area-inset-top))] backdrop-blur-xl">
            <button
              type="button"
              data-cuelume-tap=""
              onClick={onClose}
              className="inline-flex min-h-11 items-center gap-0.5 pr-1 text-sm font-medium text-primary transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>{backLabel}</span>
            </button>

            <h2 ref={headingRef} tabIndex={-1} className="outline-none min-w-0 text-center text-balance text-sm font-bold tracking-tight text-foreground">
              {title}
            </h2>

            <div className="flex shrink-0 items-center justify-end">
              {rightAction ?? (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={`Close ${title}`}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-secondary/75 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </header>

          <MobileDrawerContext.Provider value={{ inDrawer: true, settled }}>
            <div
              ref={scrollBodyRef}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain overflow-x-hidden px-4 py-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
            >
              {children}
            </div>

            {footer ? (
              <div className="shrink-0 border-t border-border/60 bg-card/90 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl">
                {footer}
              </div>
            ) : null}
          </MobileDrawerContext.Provider>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );

  if (typeof document === "undefined") return content;
  return createPortal(content, document.body);
}

interface MobileBottomDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  showCloseButton?: boolean;
  children: ReactNode;
  className?: string;
}

export function MobileBottomDrawer({
  open,
  onClose,
  title,
  subtitle,
  showCloseButton = true,
  children,
  className,
}: MobileBottomDrawerProps) {
  const prefersReducedMotion = useReducedMotion();
  const scrollBodyRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!open) return;
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
    const frameId = window.requestAnimationFrame(() => {
      if (scrollBodyRef.current) {
        scrollBodyRef.current.scrollTop = 0;
      }
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > 72 || info.velocity.y > 380) {
      onClose();
    }
  };

  const content = (
    <AnimatePresence>
      {open ? (
        <>
          <motion.div
            key="bottom-drawer-backdrop"
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-slate-950/40 dark:bg-black/65 backdrop-blur-xs md:hidden"
          />
          <motion.div
            key="bottom-drawer-sheet"
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={prefersReducedMotion ? false : { y: "100%", opacity: 0.85 }}
            animate={{ y: 0, opacity: 1 }}
            exit={prefersReducedMotion ? undefined : { y: "105%", opacity: 0.85 }}
            transition={{ type: "spring", stiffness: 360, damping: 32 }}
            drag={prefersReducedMotion ? false : "y"}
            dragConstraints={{ top: 0 }}
            dragElastic={{ top: 0.06, bottom: 0.45 }}
            onDragEnd={handleDragEnd}
            className={cn(
              "fixed inset-x-2.5 bottom-[max(0.625rem,env(safe-area-inset-bottom))] z-50 mx-auto max-w-md rounded-[30px] border border-white/70 dark:border-white/15 bg-card/95 p-5 shadow-[0_24px_64px_-12px_rgba(15,23,42,0.35)] dark:shadow-[0_24px_64px_-12px_rgba(0,0,0,0.7)] backdrop-blur-2xl md:hidden",
              className,
            )}
          >
            {/* Drag handle */}
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" aria-hidden="true" />

            {/* Centered AirPods-style title + optional circular close button */}
            <div className="relative mb-4 flex items-center justify-center">
              <div className={cn("text-center", showCloseButton && "px-9")}>
                <h2 className="text-lg font-bold tracking-tight text-foreground">
                  {title}
                </h2>
                {subtitle ? (
                  <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>
                ) : null}
              </div>
              {showCloseButton ? (
                <button
                  type="button"
                  data-cuelume-toggle=""
                  onClick={onClose}
                  aria-label={`Close ${title}`}
                  className="absolute right-0 top-1/2 -translate-y-1/2 inline-flex h-11 w-11 items-center justify-center rounded-full bg-secondary/85 text-muted-foreground transition-transform active:scale-90 hover:text-foreground"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <div
              ref={scrollBodyRef}
              className="max-h-[65dvh] overflow-y-auto overflow-x-hidden hide-scrollbar"
            >
              {children}
            </div>
          </motion.div>
        </>
      ) : null}
    </AnimatePresence>
  );

  if (typeof document === "undefined") return content;
  return createPortal(content, document.body);
}
