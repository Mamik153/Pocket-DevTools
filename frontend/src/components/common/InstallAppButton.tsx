import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { usePwaInstall } from "@/hooks/usePwaInstall";
import { cn } from "@/lib/utils";

export function InstallAppButton({ isHomeRoute = false }: { isHomeRoute?: boolean }) {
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

  const handleInstallClick = async () => {
    if (installMode === "native") {
      await promptInstall();
      return;
    }
    setShowSafariGuide((open) => !open);
  };

  if (!canShow) {
    return null;
  }

  return (
    <div
      data-cuelume-theme="bubble"
      className={cn(
        "fixed right-3.5 sm:right-4 md:right-6 z-30 flex flex-col items-end gap-2",
        isHomeRoute
          ? "bottom-[calc(4.5rem+env(safe-area-inset-bottom))] md:bottom-5"
          : "bottom-10 sm:bottom-11 md:bottom-5",
      )}
    >
      <AnimatePresence>
        {showSafariGuide && installMode !== "native" ? (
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
                onClick={() => setShowSafariGuide(false)}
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
          </motion.div>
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
  );
}
