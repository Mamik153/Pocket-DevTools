import { useCallback, useEffect, useState } from "react";

export const INSTALL_DISMISSED_STORAGE_KEY = "pdt_install_dismissed_v1";

export type SafariPlatform = "ios" | "macos";
export type InstallMode = "native" | "safari-ios" | "safari-macos";

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt: () => Promise<void>;
}

const STANDALONE_MEDIA_QUERIES = [
  "(display-mode: standalone)",
  "(display-mode: minimal-ui)",
  "(display-mode: window-controls-overlay)",
] as const;

/**
 * Returns true when the app is already running inside an installed PWA / webapp
 * shell rather than a standard browser tab.
 */
export function isRunningAsWebapp(win: Window | undefined = typeof window !== "undefined" ? window : undefined): boolean {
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

export function usePwaInstall() {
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

  return {
    canShow,
    installMode,
    promptInstall,
    dismiss,
  };
}
