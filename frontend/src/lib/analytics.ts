import { tools, type ToolId } from "@/config/tools";

export type AnalyticsTool = ToolId
  | "json-scaffold" | "markdown-tts" | "world-clock" | "inr-conversion"
  | "compound-interest" | "qr-generator" | "barcode-generator"
  | "bill-equal" | "bill-itemized"
  | "document-invoice" | "document-receipt" | "document-resume";

type ToolEvent = "tool_opened" | "tool_used";
type Payload = Record<string, unknown>;

declare global {
  interface Window {
    umami?: { track: (name: ToolEvent, data: { tool: AnalyticsTool }) => unknown };
    sanitizeUmami?: (type: string, payload: Payload) => Payload | false;
  }
}

// Share links can contain entire documents. Only report known public routes.
function sanitizeUmami(type: string, payload: Payload) {
  if (type !== "event" || typeof payload.url !== "string") return false;
  try {
    const path = new URL(payload.url, window.location.origin).pathname.replace(/\/$/, "") || "/";
    const page = tools.find((tool) => tool.path === path);
    if (path !== "/" && !page) return false;
    return { ...payload, url: path, title: page?.name ?? "Pocket DevTools", referrer: "" };
  } catch {
    return false;
  }
}

const used = new Set<AnalyticsTool>();
const pending: [ToolEvent, AnalyticsTool][] = [];
let state: "disabled" | "loading" | "ready" = "disabled";

function send(name: ToolEvent, tool: AnalyticsTool) {
  if (state === "loading") {
    if (pending.length < 100) pending.push([name, tool]);
    return;
  }
  if (state !== "ready" || !window.umami) return;
  const key = "pocket-devtools:used:" + tool;
  if (name === "tool_used") {
    if (used.has(tool)) return;
    used.add(tool);
    try {
      if (window.sessionStorage.getItem(key)) return;
      window.sessionStorage.setItem(key, "1");
    } catch {
      // The in-memory set still deduplicates when storage is blocked.
    }
  }
  try {
    void Promise.resolve(window.umami.track(name, { tool })).catch(() => undefined);
  } catch {
    // Analytics must never interrupt a tool.
  }
}

export function initAnalytics() {
  const id = import.meta.env.VITE_ANALYTICS_ID?.trim();
  if (!import.meta.env.PROD || !id || state !== "disabled" || typeof window === "undefined") return;
  if (navigator.doNotTrack === "1") return;

  state = "loading";
  window.sanitizeUmami = sanitizeUmami;
  const script = document.createElement("script");
  script.async = true;
  script.referrerPolicy = "no-referrer";
  script.src = "https://cloud.umami.is/script.js";
  Object.assign(script.dataset, {
    websiteId: id,
    doNotTrack: "true",
    excludeSearch: "true",
    excludeHash: "true",
    beforeSend: "sanitizeUmami",
  });
  script.onload = () => {
    state = "ready";
    for (const [name, tool] of pending.splice(0)) send(name, tool);
  };
  script.onerror = () => {
    state = "disabled";
    pending.length = 0;
  };
  document.head.appendChild(script);
}

export function trackToolOpened(tool: AnalyticsTool) {
  send("tool_opened", tool);
}

export function trackToolUsed(tool: AnalyticsTool) {
  send("tool_used", tool);
}
