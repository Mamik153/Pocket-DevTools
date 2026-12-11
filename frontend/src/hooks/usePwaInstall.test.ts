import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getSafariInstallPlatform,
  INSTALL_DISMISSED_STORAGE_KEY,
  isRunningAsWebapp,
  readInstallDismissed,
  resolveScrollExpanded,
  writeInstallDismissed,
} from "@/hooks/usePwaInstall";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("isRunningAsWebapp", () => {
  it("returns false for a standard browser tab", () => {
    const mockWin = {
      matchMedia: () => ({ matches: false }),
      navigator: {},
      document: { referrer: "https://google.com" },
    } as unknown as Window;

    expect(isRunningAsWebapp(mockWin)).toBe(false);
  });

  it.each([
    "(display-mode: standalone)",
    "(display-mode: minimal-ui)",
    "(display-mode: window-controls-overlay)",
  ])("returns true when %s matches", (activeQuery) => {
    const mockWin = {
      matchMedia: (query: string) => ({ matches: query === activeQuery }),
      navigator: {},
      document: { referrer: "" },
    } as unknown as Window;

    expect(isRunningAsWebapp(mockWin)).toBe(true);
  });

  it("returns true for iOS navigator.standalone and Android TWA referrer", () => {
    const iosWin = {
      matchMedia: () => ({ matches: false }),
      navigator: { standalone: true },
      document: { referrer: "" },
    } as unknown as Window;
    expect(isRunningAsWebapp(iosWin)).toBe(true);

    const twaWin = {
      matchMedia: () => ({ matches: false }),
      navigator: {},
      document: { referrer: "android-app://com.example.pocketdevtools" },
    } as unknown as Window;
    expect(isRunningAsWebapp(twaWin)).toBe(true);
  });
});

describe("getSafariInstallPlatform", () => {
  it("detects iOS Safari and iPadOS desktop-mode Safari", () => {
    expect(
      getSafariInstallPlatform({
        userAgent:
          "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
        maxTouchPoints: 5,
      }),
    ).toBe("ios");

    expect(
      getSafariInstallPlatform({
        userAgent:
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15",
        maxTouchPoints: 5,
      }),
    ).toBe("ios");
  });

  it("detects macOS Safari", () => {
    expect(
      getSafariInstallPlatform({
        userAgent:
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15",
        maxTouchPoints: 0,
      }),
    ).toBe("macos");
  });

  it("returns null for Chrome, Edge, Firefox, and iOS Chrome", () => {
    expect(
      getSafariInstallPlatform({
        userAgent:
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        maxTouchPoints: 0,
      }),
    ).toBeNull();

    expect(
      getSafariInstallPlatform({
        userAgent:
          "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.0.0 Mobile/15E148 Safari/604.1",
        maxTouchPoints: 5,
      }),
    ).toBeNull();

    expect(
      getSafariInstallPlatform({
        userAgent:
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:132.0) Gecko/20100101 Firefox/132.0",
        maxTouchPoints: 0,
      }),
    ).toBeNull();
  });
});

describe("dismiss persistence helpers", () => {
  it("reads and writes dismissal flag in localStorage safely", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, value);
        },
      },
    });

    expect(readInstallDismissed()).toBe(false);
    writeInstallDismissed();
    expect(store.get(INSTALL_DISMISSED_STORAGE_KEY)).toBe("1");
    expect(readInstallDismissed()).toBe(true);
  });

  it("swallows localStorage errors cleanly", () => {
    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => {
          throw new Error("SecurityError");
        },
        setItem: () => {
          throw new Error("QuotaExceededError");
        },
      },
    });

    expect(readInstallDismissed()).toBe(false);
    expect(() => writeInstallDismissed()).not.toThrow();
  });
});

describe("resolveScrollExpanded", () => {
  it("expands near the top of the page", () => {
    expect(
      resolveScrollExpanded({ currentExpanded: false, scrollTop: 0, prevScrollTop: 40 }),
    ).toEqual({ expanded: true, nextPrevScrollTop: 0 });
  });

  it("collapses to icon-only as soon as the user starts scrolling down", () => {
    expect(
      resolveScrollExpanded({ currentExpanded: true, scrollTop: 4, prevScrollTop: 1 }),
    ).toEqual({ expanded: false, nextPrevScrollTop: 4 });
  });

  it("expands to show 'Install' label when scrolling up", () => {
    expect(
      resolveScrollExpanded({ currentExpanded: false, scrollTop: 120, prevScrollTop: 130 }),
    ).toEqual({ expanded: true, nextPrevScrollTop: 120 });
  });

  it("ignores tiny upward micro-jitter within the scroll-up threshold", () => {
    expect(
      resolveScrollExpanded({ currentExpanded: false, scrollTop: 98, prevScrollTop: 100 }),
    ).toEqual({ expanded: false, nextPrevScrollTop: 100 });
  });

  it("keeps collapsed on bottom rubber-band overscroll", () => {
    expect(
      resolveScrollExpanded({
        currentExpanded: false,
        scrollTop: 900,
        prevScrollTop: 910,
        clientHeight: 600,
        scrollHeight: 1500,
      }),
    ).toEqual({ expanded: false, nextPrevScrollTop: 900 });
  });
});
