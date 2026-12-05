import { describe, expect, it, vi } from "vitest";
import {
  buildMarkdownPrintHtml,
  escapeHtml,
  exportMarkdownPreviewToPdf,
  extractMarkdownExportHtml,
  extractMarkdownPdfTitle,
  FONT_STYLESHEET_HREF,
  MARKDOWN_PRINT_STYLES,
} from "./markdownPdf";

describe("markdownPdf", () => {
  it("extracts and cleans the first heading for the PDF title", () => {
    expect(extractMarkdownPdfTitle("# Anko revenue strategy\n\nBody")).toBe(
      "Anko revenue strategy",
    );
    expect(
      extractMarkdownPdfTitle("# **Anko** [revenue](https://example.com) `v2` #"),
    ).toBe("Anko revenue v2");
    expect(extractMarkdownPdfTitle("## Fallback Section\n\nText")).toBe(
      "Fallback Section",
    );
    expect(extractMarkdownPdfTitle("Plain text without headings")).toBe(
      "Markdown Preview PDF",
    );
  });

  it("escapes HTML special characters in titles and attributes", () => {
    expect(escapeHtml(`<script>"a"&'b'</script>`)).toBe(
      "&lt;script&gt;&quot;a&quot;&amp;&#39;b&#39;&lt;/script&gt;",
    );
  });

  it("builds print HTML with escaped title, base URI, font weights, and print CSS", () => {
    const html = buildMarkdownPrintHtml({
      contentHtml: '<div class="markdown-viewer"><table></table></div>',
      title: `Report <Q4> & "Summary"`,
      stylesHtml: '<link rel="stylesheet" href="/assets/index.css" />',
      baseUri: "https://pocketdevtools.app/markdown-to-pdf",
    });

    expect(html).toContain('<base href="https://pocketdevtools.app/markdown-to-pdf" />');
    expect(html).toContain("<title>Report &lt;Q4&gt; &amp; &quot;Summary&quot;</title>");
    expect(html).toContain(escapeHtml(FONT_STYLESHEET_HREF));
    expect(html).toContain("Space+Grotesk:wght@400;500;600;700");
    expect(html).toContain('<main class="pdf-page"><div class="markdown-viewer"><table></table></div></main>');
  });

  it("keeps table sizing and pagination CSS free of mid-word breaking and overflow clipping", () => {
    expect(MARKDOWN_PRINT_STYLES).toContain("word-break: normal !important;");
    expect(MARKDOWN_PRINT_STYLES).toContain("overflow-wrap: break-word !important;");
    expect(MARKDOWN_PRINT_STYLES).toContain("overflow: visible !important;");
    expect(MARKDOWN_PRINT_STYLES).toContain("display: table-header-group !important;");
    expect(MARKDOWN_PRINT_STYLES).toContain("break-inside: avoid !important;");
    expect(MARKDOWN_PRINT_STYLES).toContain("min-height: 0 !important;");
    expect(MARKDOWN_PRINT_STYLES).not.toMatch(/\.markdown-viewer\s+th,\s*\.markdown-viewer\s+td[\s\S]*word-break:\s*break-word/);
  });

  it("extracts the inner .markdown-viewer markup so wrapper card padding/borders are not printed", () => {
    const viewer = { outerHTML: '<div class="markdown-viewer"><p>Hello</p></div>' } as HTMLElement;
    const wrapper = {
      outerHTML: '<div class="rounded-2xl border p-4"><div class="markdown-viewer"><p>Hello</p></div></div>',
      querySelector: vi.fn((selector: string) => (selector === ".markdown-viewer" ? viewer : null)),
    } as unknown as HTMLElement;

    expect(extractMarkdownExportHtml(wrapper)).toBe(
      '<div class="markdown-viewer"><p>Hello</p></div>',
    );
  });

  it("falls back to hidden iframe printing when window.open is blocked", async () => {
    const appendedFrames: unknown[] = [];
    const printSpy = vi.fn();
    const focusSpy = vi.fn();
    const removeSpy = vi.fn();

    const frameDoc = {
      readyState: "complete",
      images: [],
      open: vi.fn(),
      write: vi.fn(),
      close: vi.fn(),
    };
    const frameWin = {
      addEventListener: vi.fn(),
      focus: focusSpy,
      print: printSpy,
    };
    const fakeIframe = {
      style: {},
      tabIndex: 0,
      contentDocument: frameDoc,
      contentWindow: frameWin,
      setAttribute: vi.fn(),
      remove: removeSpy,
    };

    const originalWindow = globalThis.window;
    const originalDocument = globalThis.document;

    globalThis.window = {
      open: vi.fn(() => null),
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
    } as unknown as Window & typeof globalThis;

    globalThis.document = {
      baseURI: "https://example.com/markdown-to-pdf",
      querySelectorAll: vi.fn(() => []),
      createElement: vi.fn(() => fakeIframe),
      body: {
        appendChild: vi.fn((el) => appendedFrames.push(el)),
      },
    } as unknown as Document;

    try {
      const previewRoot = {
        outerHTML: '<div class="markdown-viewer"><h1>Doc</h1></div>',
        querySelector: vi.fn(() => null),
      } as unknown as HTMLElement;

      await exportMarkdownPreviewToPdf(previewRoot, "# Doc");

      expect(appendedFrames).toHaveLength(1);
      expect(frameDoc.open).toHaveBeenCalledTimes(1);
      expect(frameDoc.write).toHaveBeenCalledTimes(1);
      expect(frameDoc.close).toHaveBeenCalledTimes(1);
      expect(focusSpy).toHaveBeenCalledTimes(1);
      expect(printSpy).toHaveBeenCalledTimes(1);
      expect(removeSpy).not.toHaveBeenCalled();
    } finally {
      globalThis.window = originalWindow;
      globalThis.document = originalDocument;
    }
  });
});
