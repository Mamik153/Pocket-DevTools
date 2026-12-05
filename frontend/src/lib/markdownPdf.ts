export const FONT_STYLESHEET_HREF =
  "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600&family=Space+Grotesk:wght@400;500;600;700&display=swap";

const DEFAULT_PDF_TITLE = "Markdown Preview PDF";
const LOAD_TIMEOUT_MS = 5000;
const ASSET_TIMEOUT_MS = 3000;

/**
 * Print stylesheet for the exported PDF document. The app's screen styles are
 * cloned in wholesale, so anything that only makes sense on screen has to be
 * overridden here — including table scroll wrappers, overflow-hidden rules,
 * card padding/borders, and Mermaid's inline scale transform.
 */
export const MARKDOWN_PRINT_STYLES = `
      @page { margin: 14mm; }
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        background: #fff !important;
        height: auto !important;
        min-height: 0 !important;
      }
      body {
        font-family: "Space Grotesk", "Segoe UI", sans-serif;
        color: #1c1c1c;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }

      .pdf-page {
        min-height: 0 !important;
        height: auto !important;
        margin: 0 !important;
        padding: 0 !important;
      }
      .pdf-page > :not(.markdown-viewer) {
        padding: 0 !important;
        margin: 0 !important;
        border: none !important;
        border-radius: 0 !important;
        box-shadow: none !important;
        background: transparent !important;
      }

      .markdown-viewer {
        overflow-wrap: break-word !important;
        word-break: normal !important;
      }
      .markdown-viewer > :first-child { margin-top: 0 !important; }
      .markdown-viewer > :last-child { margin-bottom: 0 !important; }
      .markdown-viewer p,
      .markdown-viewer li,
      .markdown-viewer blockquote,
      .markdown-viewer h1,
      .markdown-viewer h2,
      .markdown-viewer h3,
      .markdown-viewer h4,
      .markdown-viewer h5,
      .markdown-viewer h6 {
        overflow-wrap: anywhere;
      }

      /* Labeled code boxes: the screen border token is too pale for paper.
         break-inside lives on the wrapper so a page break can't land between
         the language label and its code. */
      .markdown-viewer .code-block {
        border: 1px solid #999 !important;
        border-radius: 6px;
        break-inside: avoid;
      }
      .markdown-viewer .code-block-label {
        border-bottom: 1px solid #999 !important;
        background: #ebe9e4 !important;
        color: #4a4a4a !important;
        font-family: "JetBrains Mono", monospace;
      }

      /* Code: light background, wrap instead of clip. */
      .markdown-viewer pre {
        background: #f6f6f4 !important;
        color: #1c1c1c !important;
        padding: 0.75rem;
        white-space: pre-wrap !important;
        overflow-wrap: break-word;
        word-break: break-word;
        overflow: visible !important;
      }
      .markdown-viewer pre code {
        font-family: "JetBrains Mono", monospace;
        white-space: inherit !important;
        color: inherit;
      }
      .markdown-viewer :not(pre) > code { overflow-wrap: break-word; }

      /* Tables: unwrap scroll container, prevent overflow-hidden from breaking
         thead repetition and row break guards, and keep normal word wrapping
         so narrow columns are never crushed to single letters. */
      .markdown-table-wrap {
        overflow: visible !important;
        margin: 1.25em 0 !important;
      }
      .markdown-viewer table {
        width: 100% !important;
        max-width: 100% !important;
        margin: 0 !important;
        border-collapse: collapse !important;
        border-radius: 0 !important;
        overflow: visible !important;
        table-layout: auto !important;
        font-size: 0.85rem !important;
        line-height: 1.45 !important;
      }
      .markdown-viewer thead { display: table-header-group !important; }
      .markdown-viewer tbody { display: table-row-group !important; }
      .markdown-viewer tr {
        break-inside: avoid !important;
        page-break-inside: avoid !important;
      }
      .markdown-viewer th,
      .markdown-viewer td {
        border: 1px solid #a1a1aa !important;
        padding: 0.45rem 0.6rem !important;
        vertical-align: top !important;
        word-break: normal !important;
        overflow-wrap: break-word !important;
        hyphens: none !important;
      }
      .markdown-viewer thead th {
        background: #f4f4f5 !important;
        color: #18181b !important;
        font-weight: 600 !important;
      }

      /* Pagination hygiene */
      h1, h2, h3, h4 { break-after: avoid; }
      blockquote, img, figure { break-inside: avoid; }
      img, svg { max-width: 100%; height: auto; }

      /* Mermaid: the on-screen fixed-height scroller and scale transform crop the diagram. */
      .mermaid-diagram-container {
        height: auto !important;
        max-height: none !important;
        overflow: visible !important;
        break-inside: avoid;
      }
      .mermaid-diagram-container div {
        transform: none !important;
        width: auto !important;
        height: auto !important;
        overflow: visible !important;
      }
      .mermaid-diagram-container button { display: none !important; }
`;

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function stripInlineMarkdown(text: string): string {
  return text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/(\*\*|__|~~|\*|_)/g, "")
    .replace(/\s*#+\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function extractMarkdownPdfTitle(markdown: string): string {
  const h1Match = markdown.match(/^\s*#\s+(.+)$/m);
  const headingMatch = h1Match ?? markdown.match(/^\s*#{1,3}\s+(.+)$/m);
  if (!headingMatch) return DEFAULT_PDF_TITLE;

  const cleaned = stripInlineMarkdown(headingMatch[1]).slice(0, 120).trim();
  return cleaned || DEFAULT_PDF_TITLE;
}

export function extractMarkdownExportHtml(previewRoot: HTMLElement): string {
  const viewerNode = previewRoot.querySelector<HTMLElement>(".markdown-viewer");
  return (viewerNode ?? previewRoot).outerHTML;
}

export function collectDocumentStyleTags(doc: Document): string {
  return Array.from(
    doc.querySelectorAll<HTMLLinkElement | HTMLStyleElement>(
      'link[rel="stylesheet"], style',
    ),
  )
    .map((styleNode) => styleNode.outerHTML)
    .join("\n");
}

interface BuildMarkdownPrintHtmlOptions {
  contentHtml: string;
  title: string;
  stylesHtml: string;
  baseUri: string;
  fontHref?: string;
}

export function buildMarkdownPrintHtml({
  contentHtml,
  title,
  stylesHtml,
  baseUri,
  fontHref = FONT_STYLESHEET_HREF,
}: BuildMarkdownPrintHtmlOptions): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <!-- The print document may be about:blank, so root-relative stylesheet hrefs
         need a base URL to resolve against. Must stay above stylesHtml. -->
    <base href="${escapeHtml(baseUri)}" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(title)}</title>
    <link rel="stylesheet" href="${escapeHtml(fontHref)}" />
    ${stylesHtml}
    <style>${MARKDOWN_PRINT_STYLES}</style>
  </head>
  <body>
    <main class="pdf-page">${contentHtml}</main>
  </body>
</html>`;
}

function withTimeout(promise: Promise<void>, timeoutMs: number): Promise<void> {
  return new Promise<void>((resolve) => {
    const timer = window.setTimeout(resolve, timeoutMs);
    promise.finally(() => {
      window.clearTimeout(timer);
      resolve();
    });
  });
}

async function waitForPrintDocumentAssets(doc: Document, win: Window): Promise<void> {
  if (doc.readyState !== "complete") {
    await withTimeout(
      new Promise<void>((resolve) => {
        win.addEventListener("load", () => resolve(), { once: true });
        win.addEventListener("pagehide", () => resolve(), { once: true });
      }),
      LOAD_TIMEOUT_MS,
    );
  }

  if ("fonts" in doc) {
    await withTimeout(
      doc.fonts.ready.then(() => undefined),
      ASSET_TIMEOUT_MS,
    );
  }

  const pendingImages = Array.from(doc.images).filter((img) => !img.complete);
  if (pendingImages.length > 0) {
    await withTimeout(
      Promise.all(
        pendingImages.map(
          (img) =>
            new Promise<void>((resolve) => {
              img.addEventListener("load", () => resolve(), { once: true });
              img.addEventListener("error", () => resolve(), { once: true });
            }),
        ),
      ).then(() => undefined),
      ASSET_TIMEOUT_MS,
    );
  }
}

async function printViaHiddenIframe(html: string): Promise<void> {
  // Remove any leftover frame from an earlier cancelled print dialog.
  document.querySelectorAll('iframe[data-markdown-print-frame="true"]').forEach((node) => {
    node.remove();
  });

  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.setAttribute("data-markdown-print-frame", "true");
  iframe.tabIndex = -1;
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.style.opacity = "0";
  iframe.style.pointerEvents = "none";

  document.body.appendChild(iframe);

  const cleanup = () => {
    iframe.remove();
  };

  try {
    const frameDoc = iframe.contentDocument;
    const frameWin = iframe.contentWindow;
    if (!frameDoc || !frameWin) {
      throw new Error("Print frame unavailable.");
    }

    frameDoc.open();
    frameDoc.write(html);
    frameDoc.close();

    frameWin.addEventListener("afterprint", cleanup, { once: true });

    await waitForPrintDocumentAssets(frameDoc, frameWin);

    frameWin.focus();
    frameWin.print();
  } catch (error) {
    cleanup();
    throw error;
  }
}

export async function exportMarkdownPreviewToPdf(
  previewRoot: HTMLElement,
  markdown: string,
): Promise<void> {
  if (typeof window === "undefined") return;

  const html = buildMarkdownPrintHtml({
    contentHtml: extractMarkdownExportHtml(previewRoot),
    title: extractMarkdownPdfTitle(markdown),
    stylesHtml: collectDocumentStyleTags(document),
    baseUri: document.baseURI,
  });

  const printWindow = window.open("", "_blank", "width=1200,height=900");
  if (!printWindow) {
    try {
      await printViaHiddenIframe(html);
      return;
    } catch {
      throw new Error(
        "Your browser blocked the print window. Allow pop-ups for this site and try again.",
      );
    }
  }

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();

  // Close the popup once printing finishes; the caller's finally block resets
  // loading state either way because afterprint is unreliable when cancelled.
  printWindow.addEventListener("afterprint", () => printWindow.close(), {
    once: true,
  });

  try {
    await waitForPrintDocumentAssets(printWindow.document, printWindow);
    if (printWindow.closed) return;
    printWindow.focus();
    printWindow.print();
  } catch {
    if (!printWindow.closed) {
      printWindow.close();
    }
    throw new Error("Unable to open the print view. Try again.");
  }
}
