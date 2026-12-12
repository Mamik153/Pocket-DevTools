import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

const srcPath = path.resolve(process.cwd(), "./src");

/**
 * Inline entry stylesheets into index.html to eliminate render-blocking CSS requests
 * while keeping the CSS assets in the bundle and teaching Vite's preload helper to
 * recognize already-inlined stylesheets so lazy chunks never fail preloading them.
 */
function inlineEntryCssPlugin(): Plugin {
  return {
    name: "inline-entry-css",
    apply: "build",
    enforce: "post",
    transform(code, id) {
      if (!id.includes("preload-helper")) return null;
      const marker = 'const isCss = dep.endsWith(".css");';
      if (!code.includes(marker)) return null;
      return {
        code: code.replace(
          marker,
          `${marker}\n\t\t\tif (isCss && (document.querySelector(\`style[data-vite-inlined-href="\${dep}"]\`) || (dep.startsWith("http") && document.querySelector(\`style[data-vite-inlined-href="\${new URL(dep).pathname}"]\`)))) return;`,
        ),
        map: null,
      };
    },
    generateBundle(_options, bundle) {
      const htmlAsset = bundle["index.html"];
      if (!htmlAsset || htmlAsset.type !== "asset" || typeof htmlAsset.source !== "string") {
        return;
      }
      let html = htmlAsset.source;
      for (const [fileName, chunk] of Object.entries(bundle)) {
        if (!fileName.endsWith(".css") || chunk.type !== "asset") continue;
        const cssText =
          typeof chunk.source === "string"
            ? chunk.source
            : new TextDecoder().decode(chunk.source);
        const escapedHref = fileName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const linkRegex = new RegExp(
          `<link\\b[^>]*href="/${escapedHref}"[^>]*>`,
          "i",
        );
        const match = html.match(linkRegex);
        if (match && /rel=["']stylesheet["']/i.test(match[0])) {
          html = html.replace(
            linkRegex,
            () => `<style data-vite-inlined-href="/${fileName}">${cssText}</style>`,
          );
          // Keep the emitted CSS asset in the bundle as a safety net so any
          // cached chunk or external preload request still resolves with text/css.
        }
      }
      htmlAsset.source = html;
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), inlineEntryCssPlugin()],
  build: {
    sourcemap: true,
  },
  optimizeDeps: {
    exclude: ["@ffmpeg/ffmpeg"],
  },
  resolve: {
    alias: {
      "@": srcPath,
      // Force the prebuilt browser bundle everywhere. mammoth's "browser" field
      // is a sub-path map covering only lib/unzip.js and lib/docx/files.js, and
      // vitest's node environment does not apply it — so the Node unzip path
      // loads and { arrayBuffer } input fails with "Could not find file in
      // options". Aliasing keeps tests and production on one code path.
      mammoth: "mammoth/mammoth.browser.js"
    }
  }
});
