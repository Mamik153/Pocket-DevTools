import { useEffect, useState, type RefObject } from "react";
import { Download, Share, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { usePwaInstall, useScrollExpand, type InstallMode } from "@/hooks/usePwaInstall";
import { cn } from "@/lib/utils";

function SafariInstallGuide({
  installMode,
  onClose,
  onDismiss,
  allowDismiss = false,
  prefersReducedMotion,
}: {
  installMode: Exclude<InstallMode, "native">;
  onClose: () => void;
  onDismiss: () => void;
  allowDismiss?: boolean;
  prefersReducedMotion: boolean | null;
}) {
  return (
    <motion.div
      role="dialog"
      aria-label="How to install Pocket DevTools"
      initial={prefersReducedMotion ? false : { opacity: 0, y: 8, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={prefersReducedMotion ? undefined : { opacity: 0, y: 8, scale: 0.96 }}
      transition={{ duration: 0.16, ease: "easeOut" }}
      className="w-64 rounded-2xl border border-border/80 bg-card/95 p-3 text-xs text-foreground shadow-xl backdrop-blur-xl"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <img
            src="/logo-96.webp"
            alt=""
            width={20}
            height={20}
            className="h-5 w-5 rounded-md border border-border/60"
          />
          <p className="font-semibold text-foreground">Install Pocket DevTools</p>
        </div>
        <button
          type="button"
          aria-label="Close install instructions"
          onClick={onClose}
          className="inline-flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
        >
          <X className="h-3 w-3" aria-hidden="true" />
        </button>
      </div>
      {installMode === "safari-ios" ? (
        <ol className="mt-2 space-y-1.5 text-muted-foreground">
          <li className="flex items-center gap-1.5">
            <span className="font-semibold text-foreground">1.</span>
            <span>Tap</span>
            <Share className="inline h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span className="font-medium text-foreground">Share</span>
            <span>in Safari.</span>
          </li>
          <li>
            <span className="font-semibold text-foreground">2.</span> Tap{" "}
            <span className="font-medium text-foreground">Add to Home Screen</span>.
          </li>
        </ol>
      ) : (
        <ol className="mt-2 space-y-1.5 text-muted-foreground">
          <li>
            <span className="font-semibold text-foreground">1.</span> Open{" "}
            <span className="font-medium text-foreground">File</span> or{" "}
            <Share className="inline h-3.5 w-3.5 text-primary" aria-hidden="true" />{" "}
            <span className="font-medium text-foreground">Share</span> in Safari.
          </li>
          <li>
            <span className="font-semibold text-foreground">2.</span> Choose{" "}
            <span className="font-medium text-foreground">Add to Dock…</span>
          </li>
        </ol>
      )}
      {allowDismiss ? (
        <div className="mt-2.5 flex justify-end border-t border-border/60 pt-2">
          <button
            type="button"
            data-cuelume-tap=""
            onClick={onDismiss}
            className="text-[11px] font-medium text-muted-foreground hover:text-foreground"
          >
            Hide install button
          </button>
        </div>
      ) : null}
    </motion.div>
  );
}

/**
 * Mobile action-button style install trigger: a glossy blue circular icon that
 * collapses to icon-only when scrolling down and expands to show "Install"
 * when scrolling up.
 */
export function MobileInstallActionButton({
  expanded,
  className,
}: {
  expanded: boolean;
  className?: string;
}) {
  const { canShow, installMode, promptInstall, dismiss } = usePwaInstall();
  const [showSafariGuide, setShowSafariGuide] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!canShow) {
      setShowSafariGuide(false);
    }
  }, [canShow]);

  useEffect(() => {
    if (!showSafariGuide) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShowSafariGuide(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showSafariGuide]);

  if (!canShow || !installMode) {
    return null;
  }

  const handleClick = async () => {
    if (installMode === "native") {
      await promptInstall();
      return;
    }
    setShowSafariGuide((open) => !open);
  };

  return (
    <div className={cn("pointer-events-auto relative shrink-0", className)}>
      <AnimatePresence>
        {showSafariGuide && installMode !== "native" ? (
          <div className="absolute bottom-full right-0 mb-2.5 z-40">
            <SafariInstallGuide
              installMode={installMode}
              onClose={() => setShowSafariGuide(false)}
              onDismiss={() => {
                setShowSafariGuide(false);
                dismiss();
              }}
              allowDismiss
              prefersReducedMotion={prefersReducedMotion}
            />
          </div>
        ) : null}
      </AnimatePresence>

      <motion.button
        type="button"
        data-cuelume-tap=""
        data-expanded={expanded}
        aria-label={expanded ? undefined : "Install"}
        aria-expanded={installMode !== "native" ? showSafariGuide : undefined}
        onClick={() => void handleClick()}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
        className="inline-flex h-11 min-w-11 items-center justify-center rounded-full border border-blue-400/50 bg-gradient-to-b from-blue-500 via-blue-600 to-blue-700 px-[14px] text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_10px_24px_-6px_rgba(37,99,235,0.6)] transition-shadow active:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
        <motion.span
          aria-hidden={!expanded}
          initial={false}
          animate={
            expanded
              ? { opacity: 1, width: "auto", marginLeft: 6 }
              : { opacity: 0, width: 0, marginLeft: 0 }
          }
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }
          }
          className="inline-block overflow-hidden whitespace-nowrap text-xs font-semibold tracking-tight"
        >
          Install
        </motion.span>
      </motion.button>
    </div>
  );
}

export function InstallAppButton({
  isHomeRoute = false,
  scrollContainerRef,
}: {
  isHomeRoute?: boolean;
  scrollContainerRef?: RefObject<HTMLElement | null>;
}) {
  const { canShow, installMode, promptInstall, dismiss } = usePwaInstall();
  const { expanded: mobileExpanded, reset: resetMobileExpand } = useScrollExpand(scrollContainerRef);
  const [showSafariGuide, setShowSafariGuide] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    resetMobileExpand();
  }, [isHomeRoute, resetMobileExpand]);

  useEffect(() => {
    if (!canShow) {
      setShowSafariGuide(false);
    }
  }, [canShow]);

  useEffect(() => {
    if (!showSafariGuide) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShowSafariGuide(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showSafariGuide]);

  const handleInstallClick = async () => {
    if (installMode === "native") {
      await promptInstall();
      return;
    }
    setShowSafariGuide((open) => !open);
  };

  if (!canShow || !installMode) {
    return null;
  }

  return (
    <>
      {/* Desktop: compact dismissable glass pill */}
      <div
        data-cuelume-theme="bubble"
        className="fixed bottom-5 right-6 z-30 hidden md:flex flex-col items-end gap-2"
      >
        <AnimatePresence>
          {showSafariGuide && installMode !== "native" ? (
            <SafariInstallGuide
              installMode={installMode}
              onClose={() => setShowSafariGuide(false)}
              onDismiss={() => {
                setShowSafariGuide(false);
                dismiss();
              }}
              prefersReducedMotion={prefersReducedMotion}
            />
          ) : null}
        </AnimatePresence>

        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 10, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="inline-flex items-center gap-1 rounded-full border border-white/65 bg-card/90 p-1 pl-2.5 shadow-glass backdrop-blur-xl"
        >
          <button
            type="button"
            data-cuelume-tap=""
            onClick={() => void handleInstallClick()}
            aria-expanded={installMode !== "native" ? showSafariGuide : undefined}
            className="inline-flex items-center gap-1.5 rounded-full py-0.5 pr-1 text-xs font-semibold text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Download className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span className="whitespace-nowrap">Install as app</span>
          </button>
          <button
            type="button"
            data-cuelume-tap=""
            aria-label="Dismiss install prompt"
            onClick={() => {
              setShowSafariGuide(false);
              dismiss();
            }}
            className="inline-flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        </motion.div>
      </div>

      {/* Mobile tool routes: same action-button style at bottom-right (HomePage renders it next to Search) */}
      {!isHomeRoute ? (
        <div
          data-cuelume-theme="bubble"
          className="fixed bottom-10 sm:bottom-11 right-3.5 sm:right-4 z-30 md:hidden"
        >
          <MobileInstallActionButton expanded={mobileExpanded} />
        </div>
      ) : null}
    </>
  );
}
