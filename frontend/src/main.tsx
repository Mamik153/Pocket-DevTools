import { initAnalytics } from "@/lib/analytics";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "@/App";
import "@/index.css";

const PRELOAD_RELOAD_KEY = "pocket-devtools:preload-reload-at";
const PRELOAD_RELOAD_COOLDOWN_MS = 15_000;

if (typeof window !== "undefined") {
  window.addEventListener("vite:preloadError", (event) => {
    try {
      const now = Date.now();
      const lastAttemptRaw = window.sessionStorage.getItem(PRELOAD_RELOAD_KEY);
      const lastAttempt = lastAttemptRaw ? Number(lastAttemptRaw) : 0;
      if (!Number.isFinite(lastAttempt) || now - lastAttempt > PRELOAD_RELOAD_COOLDOWN_MS) {
        window.sessionStorage.setItem(PRELOAD_RELOAD_KEY, String(now));
        event.preventDefault();
        window.location.reload();
      }
    } catch {
      // Ignore storage access errors and let the router error boundary handle it.
    }
  });
}

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  });
}

initAnalytics();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
