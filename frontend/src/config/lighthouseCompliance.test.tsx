import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CardTitle } from "@/components/ui/card";
import llmsTxt from "../../public/llms.txt?raw";
import ardJson from "../../public/.well-known/ard.json";
import vercelConfig from "../../../vercel.json";
import viteConfigRaw from "../../vite.config.ts?raw";
import indexHtml from "../../index.html?raw";
import manifestRaw from "../../public/manifest.webmanifest?raw";

function readIndexCss(): string {
  const proc = (
    globalThis as unknown as {
      process: {
        getBuiltinModule: (id: string) => {
          readFileSync: (path: URL, encoding: string) => string;
        };
      };
    }
  ).process;
  return proc.getBuiltinModule("node:fs").readFileSync(new URL("../index.css", import.meta.url), "utf8");
}

function extractCssBlock(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = css.match(new RegExp(`${escaped}\\s*\\{([\\s\\S]*?)\\}`));
  if (!match) {
    throw new Error(`Missing CSS block for ${selector}`);
  }
  return match[1];
}

function parseHslVar(css: string, name: string): [number, number, number] {
  const match = css.match(new RegExp(`--${name}:\\s*([\\d.]+)\\s+([\\d.]+)%\\s+([\\d.]+)%`));
  if (!match) {
    throw new Error(`Missing CSS custom property --${name}`);
  }
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const sat = s / 100;
  const light = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sat * Math.min(light, 1 - light);
  const f = (n: number) => light - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [255 * f(0), 255 * f(8), 255 * f(4)];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const channels = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(hslA: [number, number, number], hslB: [number, number, number]): number {
  const lumA = relativeLuminance(hslToRgb(...hslA));
  const lumB = relativeLuminance(hslToRgb(...hslB));
  return (Math.max(lumA, lumB) + 0.05) / (Math.min(lumA, lumB) + 0.05);
}

describe("Lighthouse & accessibility compliance", () => {
  it("formats public/llms.txt with an H1 heading and Markdown links", () => {
    expect(llmsTxt).toMatch(/^# .+/m);
    const links = llmsTxt.match(/\[[^\]]+\]\(https?:\/\/[^)\s]+\)/g) ?? [];
    expect(links.length).toBeGreaterThan(0);
  });

  it("provides a valid ARD manifest and excludes .well-known and static asset dirs from SPA rewrites", () => {
    expect(Array.isArray(ardJson.entries)).toBe(true);

    const spaRewrite = new RegExp(`^${vercelConfig.rewrites[0].source}$`);
    expect(spaRewrite.test("/")).toBe(true);
    expect(spaRewrite.test("/markdown-to-pdf")).toBe(true);
    expect(spaRewrite.test("/pdf-toolkit/compress-pdf")).toBe(true);
    expect(spaRewrite.test("/.well-known/ard.json")).toBe(false);
    expect(spaRewrite.test("/assets/index-BUmRdlXt.css")).toBe(false);
    expect(spaRewrite.test("/fonts/Caveat.ttf")).toBe(false);
    expect(spaRewrite.test("/icons/icon-192.png")).toBe(false);
    expect(spaRewrite.test("/pdfjs/cmaps/test")).toBe(false);
  });

  it("enables production source maps and preserves CSS assets when inlining entry CSS", () => {
    expect(viteConfigRaw).toMatch(/sourcemap:\s*true/);
    expect(viteConfigRaw).toContain("data-vite-inlined-href");
    expect(viteConfigRaw).not.toMatch(/delete\s+bundle\[fileName\]/);
  });

  it("meets WCAG AA (>= 4.5:1) contrast for muted-foreground and primary tokens in light and dark modes", () => {
    const indexCss = readIndexCss();
    for (const selector of [":root", ".dark"]) {
      const block = extractCssBlock(indexCss, selector);
      const bg = parseHslVar(block, "background");
      const card = parseHslVar(block, "card");
      const secondary = parseHslVar(block, "secondary");
      const mutedFg = parseHslVar(block, "muted-foreground");
      const primary = parseHslVar(block, "primary");
      const primaryFg = parseHslVar(block, "primary-foreground");

      expect(contrastRatio(mutedFg, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(mutedFg, card)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(mutedFg, secondary)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(primary, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(primary, secondary)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(primaryFg, primary)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("renders CardTitle as h2 by default and allows explicit heading level overrides", () => {
    expect(renderToStaticMarkup(<CardTitle>Default Card</CardTitle>)).toMatch(/^<h2\b/);
    expect(renderToStaticMarkup(<CardTitle as="h3">Nested Card</CardTitle>)).toMatch(/^<h3\b/);
  });

  it("avoids render-blocking Google Fonts @import and preloads WebP logo", () => {
    const indexCss = readIndexCss();
    expect(indexCss).not.toMatch(/@import\s+url\(["']https:\/\/fonts\.googleapis\.com/);
    expect(indexHtml).toContain('rel="preconnect" href="https://fonts.googleapis.com"');
    expect(indexHtml).toContain('media="print"');
    expect(indexHtml).toContain('href="/logo-96.webp"');
  });

  it("provides a valid PWA manifest, icons, and service worker", () => {
    const manifest = JSON.parse(manifestRaw) as {
      name: string;
      short_name: string;
      start_url: string;
      display: string;
      icons: Array<{ src: string; sizes: string; type: string; purpose?: string }>;
    };

    expect(manifest.name).toBe("Pocket DevTools");
    expect(manifest.start_url).toBe("/");
    expect(manifest.display).toBe("standalone");
    expect(manifest.icons.some((icon) => icon.sizes === "192x192" && icon.purpose === "any")).toBe(true);
    expect(manifest.icons.some((icon) => icon.sizes === "512x512" && icon.purpose === "any")).toBe(true);
    expect(manifest.icons.some((icon) => icon.sizes === "512x512" && icon.purpose === "maskable")).toBe(true);

    expect(indexHtml).toContain('rel="manifest" href="/manifest.webmanifest"');
    expect(indexHtml).toContain('rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png"');

    const proc = (
      globalThis as unknown as {
        process: {
          getBuiltinModule: (id: string) => {
            existsSync: (path: URL) => boolean;
          };
        };
      }
    ).process;
    const fs = proc.getBuiltinModule("node:fs");
    expect(fs.existsSync(new URL("../../public/sw.js", import.meta.url))).toBe(true);
    expect(fs.existsSync(new URL("../../public/apple-touch-icon.png", import.meta.url))).toBe(true);
    for (const icon of manifest.icons) {
      expect(fs.existsSync(new URL(`../../public${icon.src}`, import.meta.url))).toBe(true);
    }
  });
});
