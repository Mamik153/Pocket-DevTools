import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const track = vi.fn();
const storage = new Map<string, string>();
const appendChild = vi.fn();
let script: HTMLScriptElement;

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("PROD", true);
  vi.stubEnv("VITE_ANALYTICS_ID", " test-id ");
  script = { dataset: {} } as HTMLScriptElement;
  vi.stubGlobal("navigator", { doNotTrack: "0" });
  vi.stubGlobal("document", { createElement: () => script, head: { appendChild } });
  vi.stubGlobal("window", {
    location: { origin: "https://example.test" },
    sessionStorage: { getItem: storage.get.bind(storage), setItem: storage.set.bind(storage) },
    umami: { track },
  });
});

afterEach(() => {
  storage.clear();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("Umami analytics", () => {
  it.each(["blank", "development", "do not track"])("stays disabled for %s", async (reason) => {
    if (reason === "blank") vi.stubEnv("VITE_ANALYTICS_ID", " ");
    if (reason === "development") vi.stubEnv("PROD", false);
    if (reason === "do not track") vi.stubGlobal("navigator", { doNotTrack: "1" });
    const analytics = await import("./analytics");
    analytics.initAnalytics();
    analytics.trackToolUsed("base64");
    expect(appendChild).not.toHaveBeenCalled();
    expect(track).not.toHaveBeenCalled();
    expect(storage.size).toBe(0);
  });

  it("loads once and leaves page views to Umami", async () => {
    const { initAnalytics } = await import("./analytics");
    initAnalytics();
    initAnalytics();
    expect(appendChild).toHaveBeenCalledTimes(1);
    expect(script.src).toBe("https://cloud.umami.is/script.js");
    expect(script.dataset).toMatchObject({
      websiteId: "test-id", excludeSearch: "true", excludeHash: "true", beforeSend: "sanitizeUmami",
    });
    script.onload?.(new Event("load"));
    expect(track).not.toHaveBeenCalled();
  });

  it("keeps shared document content and unknown paths out of page views and events", async () => {
    const { initAnalytics } = await import("./analytics");
    initAnalytics();
    const payload = {
      url: "/markdown-to-pdf/?md=secret#private", referrer: "https://example.test/?md=secret",
      title: "private document", name: "tool_used", data: { tool: "markdown-to-pdf" },
    };
    const clean = window.sanitizeUmami!("event", payload);
    expect(clean).toMatchObject({ url: "/markdown-to-pdf", referrer: "", data: payload.data });
    expect(JSON.stringify(clean)).not.toMatch(/secret|private/);
    expect(window.sanitizeUmami!("event", { url: "/private/path" })).toBe(false);
    expect(window.sanitizeUmami!("event", { url: "/?secret" })).toMatchObject({ url: "/" });
  });

  it("queues early actions, counts every open and only one use per tool per tab", async () => {
    const analytics = await import("./analytics");
    analytics.initAnalytics();
    analytics.trackToolOpened("json-scaffold");
    analytics.trackToolUsed("json-scaffold");
    expect(track).not.toHaveBeenCalled();
    script.onload?.(new Event("load"));
    analytics.trackToolOpened("json-scaffold");
    analytics.trackToolUsed("json-scaffold");
    analytics.trackToolUsed("json-compare");
    vi.resetModules();
    const reload = await import("./analytics");
    reload.initAnalytics();
    script.onload?.(new Event("load"));
    reload.trackToolUsed("json-compare");
    expect(track.mock.calls).toEqual([
      ["tool_opened", { tool: "json-scaffold" }],
      ["tool_used", { tool: "json-scaffold" }],
      ["tool_opened", { tool: "json-scaffold" }],
      ["tool_used", { tool: "json-compare" }],
    ]);
  });

  it("survives blocked storage and tracker failures", async () => {
    const analytics = await import("./analytics");
    analytics.initAnalytics();
    script.onload?.(new Event("load"));
    Object.defineProperty(window, "sessionStorage", { get() { throw new Error("blocked"); } });
    track.mockImplementationOnce(() => { throw new Error("blocked"); }).mockRejectedValueOnce("offline");
    analytics.trackToolUsed("world-clock");
    analytics.trackToolUsed("world-clock");
    analytics.trackToolUsed("inr-conversion");
    expect(track).toHaveBeenCalledTimes(2);
  });

  it("drops queued events on script failure", async () => {
    const analytics = await import("./analytics");
    analytics.initAnalytics();
    analytics.trackToolUsed("pdf-split");
    script.onerror?.(new Event("error"));
    analytics.trackToolUsed("pdf-merge");
    expect(track).not.toHaveBeenCalled();
    expect(storage.size).toBe(0);
  });
});
