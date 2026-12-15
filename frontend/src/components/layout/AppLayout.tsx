import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { Category } from "@/config/catalog";
import { Outlet, useLocation } from "@tanstack/react-router";
import { Volume2, VolumeX } from "lucide-react";
import { setEnabled, unlock } from "cuelume";
import { SeoManager } from "@/components/seo/SeoManager";
import { cn } from "@/lib/utils";
import { FloatingWidgets } from "@/components/widgets/FloatingWidgets";
import { InstallAppButton } from "@/components/common/InstallAppButton";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { PwaInstallProvider } from "@/hooks/usePwaInstall";

interface HomeState {
  category: Category["id"] | "all";
  query: string;
  scroll: number;
}

const HomeContext = createContext<React.RefObject<HomeState>>({
  current: { category: "all", query: "", scroll: 0 },
});

export function useHomeState() {
  return useContext(HomeContext);
}

interface AppSoundContextValue {
  soundEnabled: boolean;
  toggleSound: () => void;
}

const AppSoundContext = createContext<AppSoundContextValue>({
  soundEnabled: true,
  toggleSound: () => {},
});

export function useAppSound() {
  return useContext(AppSoundContext);
}

export function AppLayout() {
  const [soundEnabled, setSoundEnabled] = useState(true);
  const location = useLocation();
  const home = useRef<HomeState>({ category: "all", query: "", scroll: 0 });
  const isHomeRoute = location.pathname === "/";
  const [toolsScrolled, setToolsScrolled] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const prevRouteRef = useRef(`${location.pathname}${location.searchStr}`);

  useEffect(() => {
    const currentRoute = `${location.pathname}${location.searchStr}`;
    if (prevRouteRef.current === currentRoute) {
      return;
    }
    prevRouteRef.current = currentRoute;
    if (mainRef.current && mainRef.current.scrollTop !== 0) {
      mainRef.current.scrollTop = 0;
    }
    if (typeof window !== "undefined" && (window.scrollX !== 0 || window.scrollY !== 0)) {
      window.scrollTo(0, 0);
    }
  }, [location.pathname, location.searchStr]);

  const toggleSound = () => {
    const enabled = !soundEnabled;
    setSoundEnabled(enabled);
    if (enabled) {
      void unlock().then((unlocked) => {
        setSoundEnabled(unlocked);
        setEnabled(unlocked);
      });
    } else {
      setEnabled(false);
    }
  };

  return (
    <PwaInstallProvider>
      <AppSoundContext.Provider value={{ soundEnabled, toggleSound }}>
      <div className="app-shell relative h-dvh bg-background text-foreground overflow-hidden p-1.5 sm:p-2 md:p-3">
        <SeoManager />
        {/* Ambient background glow mesh */}
        <div className="pointer-events-none absolute -left-28 -top-28 h-96 w-96 rounded-full bg-sky-400/15 blur-3xl animate-drift" />
        <div className="pointer-events-none absolute -right-28 -bottom-28 h-96 w-96 rounded-full bg-violet-500/15 blur-3xl animate-drift" />
        <div className="pointer-events-none absolute left-1/3 top-1/2 h-80 w-80 -translate-y-1/2 rounded-full bg-indigo-400/10 blur-3xl" />

        <div className="relative z-10 mx-auto flex h-full w-full flex-col bg-transparent">
          <main
            ref={mainRef}
            onScroll={(event) => setToolsScrolled(event.currentTarget.scrollTop > 12)}
            className={cn(
              "mx-auto w-full min-w-0 min-h-0 flex-1 border border-border/70 rounded-2xl sm:rounded-3xl relative bg-card/65 backdrop-blur-md shadow-glass",
              isHomeRoute ? "overflow-visible" : "overflow-y-auto overflow-x-hidden hide-scrollbar",
            )}
          >
            <HomeContext.Provider value={home}>
              <Outlet />
            </HomeContext.Provider>
          </main>

          <footer
            className={cn(
              "@container py-1.5 sm:py-2 text-center text-xs text-muted-foreground",
              isHomeRoute && "hidden md:block",
            )}
          >
            <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 px-2">
              <button
                type="button"
                data-cuelume-toggle=""
                aria-label={`Turn sound ${soundEnabled ? "off" : "on"}`}
                aria-pressed={soundEnabled}
                className="inline-flex items-center gap-1 rounded px-1 py-0.5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={toggleSound}
              >
                {soundEnabled ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )}
                Sound
              </button>
              <span aria-hidden="true">•</span>
              <ThemeToggle variant="footer" />
              <span aria-hidden="true">•</span>
              <span className="hidden sm:inline">Pocket DevTools • Made with care by</span>
              <span className="sm:hidden"><span className="@max-[19rem]:hidden">Pocket DevTools • </span>By</span>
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

        <FloatingWidgets hideShortcuts={!isHomeRoute && toolsScrolled} />
        <InstallAppButton isHomeRoute={isHomeRoute} />
      </div>
    </AppSoundContext.Provider>
    </PwaInstallProvider>
  );
}
