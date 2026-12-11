import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

const srcPath = path.resolve(process.cwd(), "./src");

/** Inline entry stylesheets into index.html to eliminate render-blocking CSS requests. */
function inlineEntryCssPlugin(): Plugin {
  return {
    name: "inline-entry-css",
    apply: "build",
    enforce: "post",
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
          html = html.replace(linkRegex, () => `<style>${cssText}</style>`);
          delete bundle[fileName];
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
