import { useState } from "react";
import { Link, Outlet, useLocation } from "@tanstack/react-router";
import { Volume2, VolumeX } from "lucide-react";
import { setEnabled, unlock } from "cuelume";
import { SeoManager } from "@/components/seo/SeoManager";
import { tools } from "@/config/tools";
import { cn } from "@/lib/utils";
import { FloatingWidgets } from "@/components/widgets/FloatingWidgets";

const navLinkClass =
  "rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary/50 hover:text-foreground";

export function AppLayout() {
  const [soundEnabled, setSoundEnabled] = useState(true);
  const location = useLocation();
  const isHomeRoute = location.pathname === "/";
  const isAudioConverterRoute = location.pathname === "/audio-converter";

  return (
    <div className="relative h-screen bg-background text-foreground overflow-hidden p-2 md:p-3">
      <SeoManager />
      {/* Ambient background glow mesh */}
      <div className="pointer-events-none absolute -left-28 -top-28 h-96 w-96 rounded-full bg-sky-400/15 blur-3xl animate-drift" />
      <div className="pointer-events-none absolute -right-28 -bottom-28 h-96 w-96 rounded-full bg-violet-500/15 blur-3xl animate-drift" />
      <div className="pointer-events-none absolute left-1/3 top-1/2 h-80 w-80 -translate-y-1/2 rounded-full bg-indigo-400/10 blur-3xl" />

      <div className="relative z-10 mx-auto flex h-full w-full flex-col px-1 pt-1 md:px-0 bg-transparent">
        <main
          className={cn(
            "mx-auto w-full border border-border/70 rounded-3xl relative bg-card/65 backdrop-blur-md shadow-glass h-full max-h-[calc(100vh-2rem)] overflow-y-auto hide-scrollbar flex-1",
            isHomeRoute ? "overflow-visible" : "overflow-y-auto hide-scrollbar",
          )}
        >
          <Outlet />
        </main>

        <footer className="py-2 text-center text-xs text-muted-foreground">
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              data-cuelume-toggle=""
              aria-label={`Turn sound ${soundEnabled ? "off" : "on"}`}
              aria-pressed={soundEnabled}
              className="inline-flex items-center gap-1 rounded px-1 py-0.5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => {
                const enabled = !soundEnabled;
                setSoundEnabled(enabled);
                if (enabled) {
                  void unlock().then((unlocked) => {
                    setSoundEnabled(unlocked);
                    setEnabled(unlocked);
                  });
                } else setEnabled(false);
              }}
            >
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              Sound
            </button>
            <span aria-hidden="true">•</span>
            <span>Pocket DevTools • Made with care by</span>
            <a
              href="https://www.slickspender.com/"
              target="_blank"
              rel="noreferrer noopener"
              className="underline-offset-2 hover:underline hover:text-primary font-medium"
            >
              SlickSpender
            </a>
          </div>
        </footer>
      </div>

      <FloatingWidgets />
    </div>
  );
}
