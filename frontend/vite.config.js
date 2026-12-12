import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";
var srcPath = path.resolve(process.cwd(), "./src");
/**
 * Inline entry stylesheets into index.html to eliminate render-blocking CSS requests
 * while keeping the CSS assets in the bundle and teaching Vite's preload helper to
 * recognize already-inlined stylesheets so lazy chunks never fail preloading them.
 */
function inlineEntryCssPlugin() {
    return {
        name: "inline-entry-css",
        apply: "build",
        enforce: "post",
        transform: function (code, id) {
            if (!id.includes("preload-helper"))
                return null;
            var marker = 'const isCss = dep.endsWith(".css");';
            if (!code.includes(marker))
                return null;
            return {
                code: code.replace(marker, "".concat(marker, "\n\t\t\tif (isCss && (document.querySelector(`style[data-vite-inlined-href=\"${dep}\"]`) || (dep.startsWith(\"http\") && document.querySelector(`style[data-vite-inlined-href=\"${new URL(dep).pathname}\"]`)))) return;")),
                map: null,
            };
        },
        generateBundle: function (_options, bundle) {
            var htmlAsset = bundle["index.html"];
            if (!htmlAsset || htmlAsset.type !== "asset" || typeof htmlAsset.source !== "string") {
                return;
            }
            var html = htmlAsset.source;
            var _loop_1 = function (fileName, chunk) {
                if (!fileName.endsWith(".css") || chunk.type !== "asset")
                    return "continue";
                var cssText = typeof chunk.source === "string"
                    ? chunk.source
                    : new TextDecoder().decode(chunk.source);
                var escapedHref = fileName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
                var linkRegex = new RegExp("<link\\b[^>]*href=\"/".concat(escapedHref, "\"[^>]*>"), "i");
                var match = html.match(linkRegex);
                if (match && /rel=["']stylesheet["']/i.test(match[0])) {
                    html = html.replace(linkRegex, function () { return "<style data-vite-inlined-href=\"/".concat(fileName, "\">").concat(cssText, "</style>"); });
                    // Keep the emitted CSS asset in the bundle as a safety net so any
                    // cached chunk or external preload request still resolves with text/css.
                }
            };
            for (var _i = 0, _a = Object.entries(bundle); _i < _a.length; _i++) {
                var _b = _a[_i], fileName = _b[0], chunk = _b[1];
                _loop_1(fileName, chunk);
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
