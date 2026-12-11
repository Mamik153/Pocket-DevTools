import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";

export const INSTALL_DISMISSED_STORAGE_KEY = "pdt_install_dismissed_v1";

export type SafariPlatform = "ios" | "macos";
export type InstallMode = "native" | "safari-ios" | "safari-macos";

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt: () => Promise<void>;
}

export interface PwaInstallState {
  canShow: boolean;
  installMode: InstallMode | null;
  promptInstall: () => Promise<"accepted" | "dismissed" | "manual">;
  dismiss: () => void;
}

const STANDALONE_MEDIA_QUERIES = [
  "(display-mode: standalone)",
  "(display-mode: minimal-ui)",
  "(display-mode: window-controls-overlay)",
] as const;

const SCROLL_UP_DELTA_PX = 4;
const SCROLL_TOP_EXPAND_PX = 2;

/**
 * Compute whether the mobile install action button should show its expanded
 * "Install" label based on scroll direction, collapsing immediately as soon as
 * the user starts scrolling down and expanding when scrolling back up.
 */
export function resolveScrollExpanded(params: {
  currentExpanded: boolean;
  scrollTop: number;
  prevScrollTop: number;
  clientHeight?: number;
  scrollHeight?: number;
}): { expanded: boolean; nextPrevScrollTop: number } {
  const { currentExpanded, clientHeight = 0, scrollHeight = 0 } = params;
  const clampedTop = Math.max(0, params.scrollTop);
  const clampedPrev = Math.max(0, params.prevScrollTop);

  if (clampedTop <= SCROLL_TOP_EXPAND_PX) {
    return { expanded: true, nextPrevScrollTop: clampedTop };
  }

  // Ignore iOS rubber-band bounce at the bottom edge so bouncing back doesn't
  // falsely register as scrolling up.
  if (scrollHeight > 0 && clientHeight > 0 && clampedTop + clientHeight >= scrollHeight - 2) {
    return { expanded: false, nextPrevScrollTop: clampedTop };
  }

  const delta = clampedTop - clampedPrev;
  if (delta > 0) {
    return { expanded: false, nextPrevScrollTop: clampedTop };
  }
  if (delta < -SCROLL_UP_DELTA_PX) {
    return { expanded: true, nextPrevScrollTop: clampedTop };
  }

  return { expanded: currentExpanded, nextPrevScrollTop: clampedPrev };
}

/**
 * Track vertical scroll direction on a scrollable element so mobile controls can
 * collapse immediately when scrolling down and expand when scrolling back up.
 */
export function useScrollExpand(containerRef?: RefObject<HTMLElement | null>) {
  const [expanded, setExpanded] = useState(true);
  const expandedRef = useRef(true);
  const prevTopRef = useRef(0);

  const handleScroll = useCallback(
    (target: Pick<HTMLElement, "scrollTop" | "clientHeight" | "scrollHeight">) => {
      const result = resolveScrollExpanded({
        currentExpanded: expandedRef.current,
        scrollTop: target.scrollTop,
        prevScrollTop: prevTopRef.current,
        clientHeight: target.clientHeight,
        scrollHeight: target.scrollHeight,
      });
      prevTopRef.current = result.nextPrevScrollTop;
      if (result.expanded !== expandedRef.current) {
        expandedRef.current = result.expanded;
        setExpanded(result.expanded);
      }
    },
    [],
  );

  const reset = useCallback(() => {
    prevTopRef.current = 0;
    expandedRef.current = true;
    setExpanded(true);
  }, []);

  useEffect(() => {
    const element = containerRef?.current;
    if (!element) return;
    const initialTop = Math.max(0, element.scrollTop);
    const initialExpanded = initialTop <= SCROLL_TOP_EXPAND_PX;
    prevTopRef.current = initialTop;
    expandedRef.current = initialExpanded;
    setExpanded(initialExpanded);

    const onScroll = () => handleScroll(element);
    element.addEventListener("scroll", onScroll, { passive: true });
    return () => element.removeEventListener("scroll", onScroll);
  }, [containerRef, handleScroll]);

  return { expanded, handleScroll, reset };
}

/**
 * Returns true when the app is already running inside an installed PWA / webapp
 * shell rather than a standard browser tab.
 */
export function isRunningAsWebapp(
  win: Window | undefined = typeof window !== "undefined" ? window : undefined,
): boolean {
  if (!win) return false;

  if (typeof win.matchMedia === "function") {
    for (const query of STANDALONE_MEDIA_QUERIES) {
      if (win.matchMedia(query).matches) {
        return true;
      }
    }
  }

  const nav = win.navigator as (Navigator & { standalone?: boolean }) | undefined;
  if (nav?.standalone === true) {
    return true;
  }

  if (typeof win.document?.referrer === "string" && win.document.referrer.startsWith("android-app://")) {
    return true;
  }

  return false;
}

/**
 * Detect Apple Safari on iOS/iPadOS or macOS (which lack `beforeinstallprompt`
 * and rely on Share -> Add to Home Screen / File -> Add to Dock).
 */
export function getSafariInstallPlatform(
  nav: Pick<Navigator, "userAgent" | "maxTouchPoints"> | undefined =
    typeof navigator !== "undefined" ? navigator : undefined,
): SafariPlatform | null {
  if (!nav) return null;
  const ua = nav.userAgent || "";
  if (!ua) return null;

  const isAppleTouchDevice =
    /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && (nav.maxTouchPoints ?? 0) > 1);
  const isNonSafariEngine = /CriOS|FxiOS|EdgiOS|OPiOS|Chrome|Chromium|Edg|OPR|Firefox|Android/i.test(ua);

  if (isAppleTouchDevice && !isNonSafariEngine && /Safari/i.test(ua)) {
    return "ios";
  }

  const isMacSafari =
    /Macintosh/i.test(ua) &&
    /Safari/i.test(ua) &&
    !/Chrome|Chromium|Edg|OPR|Firefox|Brave/i.test(ua);

  return isMacSafari ? "macos" : null;
}

export function readInstallDismissed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(INSTALL_DISMISSED_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeInstallDismissed(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(INSTALL_DISMISSED_STORAGE_KEY, "1");
  } catch {
    // Ignore storage errors in private browsing or restricted contexts.
  }
}

const DEFAULT_PWA_STATE: PwaInstallState = {
  canShow: false,
  installMode: null,
  promptInstall: async () => "manual",
  dismiss: () => {},
};

const PwaInstallContext = createContext<PwaInstallState | null>(null);

export function PwaInstallProvider({ children }: { children: ReactNode }) {
  const [isWebapp, setIsWebapp] = useState<boolean>(() => isRunningAsWebapp());
  const [isInstalled, setIsInstalled] = useState(false);
  const [isDismissed, setIsDismissed] = useState<boolean>(() => readInstallDismissed());
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [safariPlatform, setSafariPlatform] = useState<SafariPlatform | null>(() =>
    getSafariInstallPlatform(),
  );

  useEffect(() => {
    if (typeof window === "undefined") return;

    setIsWebapp(isRunningAsWebapp(window));
    setSafariPlatform(getSafariInstallPlatform(window.navigator));

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    const mediaQueries =
      typeof window.matchMedia === "function"
        ? STANDALONE_MEDIA_QUERIES.map((query) => window.matchMedia(query))
        : [];
    const handleDisplayModeChange = () => {
      setIsWebapp(isRunningAsWebapp(window));
    };

    for (const mq of mediaQueries) {
      mq.addEventListener?.("change", handleDisplayModeChange);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
      for (const mq of mediaQueries) {
        mq.removeEventListener?.("change", handleDisplayModeChange);
      }
    };
  }, []);

  const installMode: InstallMode | null = deferredPrompt
    ? "native"
    : safariPlatform === "ios"
      ? "safari-ios"
      : safariPlatform === "macos"
        ? "safari-macos"
        : null;

  const canShow = !isWebapp && !isInstalled && !isDismissed && installMode !== null;

  const dismiss = useCallback(() => {
    writeInstallDismissed();
    setIsDismissed(true);
  }, []);

  const promptInstall = useCallback(async (): Promise<"accepted" | "dismissed" | "manual"> => {
    if (!deferredPrompt) {
      return "manual";
    }
    const promptEvent = deferredPrompt;
    setDeferredPrompt(null);
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    if (choice.outcome === "accepted") {
      setIsInstalled(true);
    }
    return choice.outcome;
  }, [deferredPrompt]);

  return createElement(
    PwaInstallContext.Provider,
    { value: { canShow, installMode, promptInstall, dismiss } },
    children,
  );
}

export function usePwaInstall(): PwaInstallState {
  return useContext(PwaInstallContext) ?? DEFAULT_PWA_STATE;
}
