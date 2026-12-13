import { describe, expect, it } from "vitest";
import {
  formatUrlForSpeech,
  prepareMarkdownForTts,
  sanitizeInlineMarkdown,
  sanitizeMarkdownForSpeech,
} from "./markdownTts";

describe("markdownTts", () => {
  describe("spoken positions in Preview", () => {
    it("maps repeated text and heading punctuation to the original lines and utterance offsets", () => {
      const markdown = [
        "---", "title: hidden", "---", "", "[link]: https://example.com", "",
        "# Start", "", "**Same.**", "", "Same.", "", "> Quote.",
      ].join("\r\n");
      const { chunks } = prepareMarkdownForTts(markdown);
      expect(chunks[0].text).toBe("Start. Same. Same. Quote.");
      expect(chunks[0].sources).toEqual([
        { line: 7, charIndex: 0 },
        { line: 9, charIndex: 7 },
        { line: 11, charIndex: 13 },
        { line: 13, charIndex: 19 },
      ]);
    });

    it("retains list items, table rows, and nested Markdown across chunk boundaries", () => {
      const markdown = [
        "- First", "- Second", "", "| Name |", "| --- |", "| Lucy |", "| Ana |", "",
        "```md", "# Example", "", "Paragraph.", "```",
      ].join("\n");
      const { chunks } = prepareMarkdownForTts(markdown, { maxChunkChars: 900 });
      expect(chunks.flatMap((chunk) => chunk.sources.map(({ line }) => line)))
        .toEqual([1, 2, 4, 6, 7, 9, 10, 12]);
      expect(chunks.every((chunk) => chunk.sources.length <= 4)).toBe(true);
      expect(chunks.every((chunk) => chunk.sources[0].charIndex === 0)).toBe(true);
    });

    it("advances through a single tall block across utterances", () => {
      const { chunks } = prepareMarkdownForTts("a".repeat(150), { maxChunkChars: 60 });
      expect(chunks.map(({ sources }) => sources[0])).toEqual([
        { line: 1, charIndex: 0, startFraction: 0, endFraction: 0.4 },
        { line: 1, charIndex: 0, startFraction: 0.4, endFraction: 0.8 },
        { line: 1, charIndex: 0, startFraction: 0.8, endFraction: 1 },
      ]);
    });
  });

  describe("headings and document structure", () => {
    it("strips ATX and Setext heading markers without speaking # or ===", () => {
      const md = [
        "# Main Title",
        "## Subtitle with **bold** and `code` ###",
        "### Section Three {#custom-id}",
        "",
        "Setext One",
        "==========",
        "",
        "Setext Two",
        "----------",
      ].join("\n");

      const prepared = prepareMarkdownForTts(md);
      const texts = prepared.chunks.map((c) => c.text);

      expect(texts).toEqual([
        "Main Title",
        "Subtitle with bold and code",
        "Section Three",
        "Setext One",
        "Setext Two",
      ]);
      expect(prepared.speechText).not.toContain("#");
      expect(prepared.speechText).not.toContain("===");
      expect(prepared.speechText).not.toContain("---");
    });

    it("strips YAML and TOML frontmatter and thematic breaks", () => {
      const yamlMd = [
        "---",
        "title: Quarterly Report",
        "author: Alice",
        "---",
        "",
        "# Intro",
        "",
        "Hello world.",
        "",
        "---",
        "",
        "***",
        "",
        "___",
        "",
        "After rules.",
      ].join("\n");

      const speech = sanitizeMarkdownForSpeech(yamlMd);
      expect(speech).toBe("Intro. Hello world. After rules.");

      const tomlMd = [
        "+++",
        'title = "Spec"',
        "draft = false",
        "+++",
        "",
        "Body text.",
      ].join("\n");
      expect(sanitizeMarkdownForSpeech(tomlMd)).toBe("Body text.");
    });

    it("returns empty chunks for whitespace, comments, HRs, or empty images", () => {
      const md = "<!-- hidden -->\n\n---\n\n![](logo.png)\n";
      const prepared = prepareMarkdownForTts(md);
      expect(prepared.chunks).toEqual([]);
      expect(prepared.speechText).toBe("");
      expect(prepared.estimatedSeconds).toBe(0);
    });
  });

  describe("links and images (no spelling out URLs)", () => {
    it("speaks only link text for inline links and strips URLs and titles", () => {
      const md =
        'Read the [official guide](https://docs.example.com/v2/getting-started?utm_source=app "Guide Title") now.';
      const speech = sanitizeMarkdownForSpeech(md);
      expect(speech).toBe("Read the official guide now.");
      expect(speech).not.toContain("https");
      expect(speech).not.toContain("example.com");
      expect(speech).not.toContain("utm_source");
    });

    it("handles parentheses inside URLs and nested brackets in link labels", () => {
      const md =
        "See [Markdown [Spec]](https://en.wikipedia.org/wiki/Markdown_(markup)) for history.";
      expect(sanitizeMarkdownForSpeech(md)).toBe("See Markdown [Spec] for history.");
    });

    it("resolves full, collapsed, and shortcut reference links and removes reference definitions", () => {
      const md = [
        "Check [API Reference][api], [Changelog][], and [Home].",
        "Also keep array[0] and [TODO] intact.",
        "",
        '[api]: https://api.example.com/v1/docs "API"',
        "[changelog]: <https://example.com/releases>",
        "[home]: https://example.com",
      ].join("\n");

      const speech = sanitizeMarkdownForSpeech(md);
      expect(speech).toBe(
        "Check API Reference, Changelog, and Home. Also keep array[0] and [TODO] intact.",
      );
      expect(speech).not.toContain("https");
    });

    it("shortens bare URLs, angle-bracket autolinks, and URL-only link labels to hostname", () => {
      const md = [
        "Visit https://www.docs.github.com/en/get-started/writing-on-github?foo=bar#top.",
        "Also <https://news.ycombinator.com/item?id=12345> and (https://example.com/path).",
        "Click [https://vercel.com/docs/deployments](https://vercel.com/docs/deployments).",
        "Email <mailto:support@pocketdevtools.dev> or <team@example.org>.",
      ].join(" ");

      const speech = sanitizeMarkdownForSpeech(md);
      expect(speech).toBe(
        "Visit docs.github.com. Also news.ycombinator.com and (example.com). Click vercel.com. Email support@pocketdevtools.dev or team@example.org.",
      );
      expect(speech).not.toContain("https://");
      expect(speech).not.toContain("item?id=");
    });

    it("handles images and nested badge links cleanly", () => {
      const md = [
        "![Architecture diagram](https://cdn.example.com/diagrams/arch.png)",
        "![](https://cdn.example.com/spacer.gif)",
        "[![Build Passing](https://img.shields.io/badge/build-passing-green)](https://ci.example.com/runs/42)",
      ].join("\n\n");

      const speech = sanitizeMarkdownForSpeech(md);
      expect(speech).toBe("Architecture diagram Build Passing");
      expect(speech).not.toContain("shields.io");
      expect(speech).not.toContain("arch.png");
    });

    it("formats URLs robustly with formatUrlForSpeech", () => {
      expect(formatUrlForSpeech("https://www.example.com/a/b?c=1")).toBe("example.com");
      expect(formatUrlForSpeech("http://localhost:8000/api")).toBe("localhost");
      expect(formatUrlForSpeech("mailto:dev@example.com?subject=hi")).toBe("dev@example.com");
    });
  });

  describe("styles, inline formatting, escapes, and math", () => {
    it("strips bold, italic, strikethrough, highlight, and nested combinations", () => {
      const md = [
        "**Bold**, __also bold__, *italic*, _also italic_,",
        "***both***, ___both under___, **_mixed_**,",
        "~~deprecated~~, ==highlighted==,",
        "**bold with *nested italic* inside**,",
        "and **hello *world***.",
      ].join(" ");

      expect(sanitizeMarkdownForSpeech(md)).toBe(
        "Bold, also bold, italic, also italic, both, both under, mixed, deprecated, highlighted, bold with nested italic inside, and hello world.",
      );
    });

    it("preserves intraword underscores in identifiers and arithmetic asterisks", () => {
      const md = "Set max_retry_count to 2 * 3 * 4 and check user_profile_id.";
      expect(sanitizeMarkdownForSpeech(md)).toBe(
        "Set max_retry_count to 2 * 3 * 4 and check user_profile_id.",
      );
    });

    it("respects backslash escapes", () => {
      const md = String.raw`Literal \*asterisks\*, \#hash, \`backtick\`, and \[brackets\].`;
      expect(sanitizeInlineMarkdown(md)).toBe(
        "Literal *asterisks*, #hash, `backtick`, and [brackets].",
      );
    });

    it("handles HTML tags and entities while preserving comparison operators", () => {
      const md =
        "Use <kbd>Cmd</kbd> + <kbd>P</kbd> when x < 5 and y > 2 &amp; check A&mdash;B &nbsp; &ldquo;ok&rdquo;&#39;s <!-- comment -->.";
      expect(sanitizeMarkdownForSpeech(md)).toBe(
        'Use Cmd + P when x < 5 and y > 2 & check A — B “ok”\'s.',
      );
    });

    it("separates inline HTML block tags like details/summary, paragraphs, and HTML tables cleanly", () => {
      const md =
        "<details><summary>FAQ</summary><p>Answer one.</p><p>Answer two?</p></details>\n\n<table><tr><th>Name</th><th>Role</th></tr><tr><td>Alice</td><td>Admin</td></tr></table>";
      const speech = sanitizeMarkdownForSpeech(md);
      expect(speech).toBe("FAQ. Answer one. Answer two? Name Role. Alice Admin.");
    });

    it("preserves non-heading hashes like Issue #42 and C# while stripping ATX heading hashes", () => {
      const md = "# Release Notes\n\nFixed Issue #42 in C# parser.";
      expect(sanitizeMarkdownForSpeech(md)).toBe("Release Notes. Fixed Issue #42 in C# parser.");
    });

    it("sanitizes the default Markdown to PDF document cleanly without raw markdown tokens", () => {
      const defaultMd = [
        "# Markdown to PDF",
        "",
        "Write markdown on the left, watch it render on the right, then export a print-ready PDF.",
        "",
        "## Why it works",
        "",
        "- Exports with the same fonts you see on screen",
        "- Tables keep visible borders and repeat their header on every page",
        "- Long code lines wrap instead of getting clipped at the page edge",
        "",
        "## Supported blocks",
        "",
        "| Block | Renders | Exports |",
        "| --- | --- | --- |",
        "| Headings | Yes | Yes |",
        "| Tables | Yes | Yes |",
        "| Code fences | Yes | Yes |",
        "| Mermaid diagrams | Yes | Yes |",
        "",
        "> Blockquotes stay together across page breaks.",
        "",
        "```ts",
        'const veryLongLine = "Hello";',
        "console.log(veryLongLine);",
        "```",
      ].join("\n");

      const prepared = prepareMarkdownForTts(defaultMd);
      expect(prepared.sections.map((s) => s.title)).toEqual([
        "Markdown to PDF",
        "Why it works",
        "Supported blocks",
      ]);
      expect(prepared.speechText).not.toContain("#");
      expect(prepared.speechText).not.toContain("```");
      expect(prepared.speechText).not.toContain("|");
      expect(prepared.speechText).not.toContain("---");
      expect(prepared.speechText).not.toContain(">");
      expect(prepared.speechText).toContain("Table with 3 columns: Block, Renders, Exports.");
      expect(prepared.speechText).toContain("Row 4. Block: Mermaid diagrams, Renders: Yes, Exports: Yes.");
      expect(prepared.speechText).toContain("TypeScript code:");
    });

    it("handles LaTeX math while preserving currency amounts", () => {
      const md = "Price is $50 to $100. Formula $x + y$ and block:\n\n$$\n\\frac{a}{b} \\times c\n$$";
      const speech = sanitizeMarkdownForSpeech(md);
      expect(speech).toContain("$50 to $100.");
      expect(speech).toContain("x + y");
      expect(speech).toContain("a over b times c.");
      expect(speech).not.toContain("$$");
    });
  });

  describe("tables", () => {
    it("converts GFM tables into header-associated spoken rows without pipes or dashes", () => {
      const md = [
        "| Block | Renders | Exports |",
        "| :--- | :---: | ---: |",
        "| Headings | Yes | Yes |",
        "| Tables | Yes | Yes |",
      ].join("\n");

      const prepared = prepareMarkdownForTts(md);
      expect(prepared.speechText).toBe(
        "Table with 3 columns: Block, Renders, Exports. Row 1. Block: Headings, Renders: Yes, Exports: Yes. Row 2. Block: Tables, Renders: Yes, Exports: Yes.",
      );
      expect(prepared.speechText).not.toContain("|");
      expect(prepared.speechText).not.toContain("---");
    });

    it("handles tables without outer pipes, empty cells, escaped pipes, and inline markdown in cells", () => {
      const md = [
        "Feature | Link | Code | Notes",
        "--- | --- | --- | ---",
        "**Fast** ~~slow~~ | [Docs](https://docs.example.com/a) | `a | b` |",
        "Escaped | https://example.com/path | c \\| d | Ready",
      ].join("\n");

      const speech = sanitizeMarkdownForSpeech(md);
      expect(speech).toContain("Table with 4 columns: Feature, Link, Code, Notes.");
      expect(speech).toContain("Row 1. Feature: Fast slow, Link: Docs, Code: a | b.");
      expect(speech).toContain("Row 2. Feature: Escaped, Link: example.com, Code: c | d, Notes: Ready.");
      expect(speech).not.toContain("**");
      expect(speech).not.toContain("~~");
      expect(speech).not.toContain("https://");
    });

    it("handles single-column tables and chunks large tables below maxChunkChars", () => {
      const rows = Array.from({ length: 18 }, (_, idx) => `| Item ${idx + 1} | Description for item ${idx + 1} |`);
      const md = ["| Item | Description |", "| --- | --- |", ...rows].join("\n");

      const prepared = prepareMarkdownForTts(md, { maxChunkChars: 140 });
      expect(prepared.chunks.length).toBeGreaterThan(5);
      for (const chunk of prepared.chunks) {
        expect(chunk.kind).toBe("table");
        expect(chunk.text.length).toBeLessThanOrEqual(140);
      }
      expect(prepared.speechText).toContain("Row 18. Item: Item 18, Description: Description for item 18.");
    });
  });

  describe("code blocks, inline code, and diagrams", () => {
    it("strips inline code backticks including multi-backtick spans and bolded code", () => {
      const md = "Run ``use `npm` safely`` and check **`my_config`** right now.";
      expect(sanitizeMarkdownForSpeech(md)).toBe("Run use `npm` safely and check my_config right now.");
    });

    it("sanitizes fenced code blocks without leaking backticks or tilde fences", () => {
      const md = [
        "```ts",
        "// ====================",
        "// Print message",
        'const msg = "Hello";',
        "function greet() {",
        "  console.log(msg);",
        "}",
        "```",
        "",
        "~~~python",
        "# Print sum",
        "total = 1 + 2",
        "~~~",
      ].join("\n");

      const speech = sanitizeMarkdownForSpeech(md);
      expect(speech).not.toContain("```");
      expect(speech).not.toContain("~~~");
      expect(speech).not.toContain("====");
      expect(speech).toContain("TypeScript code:");
      expect(speech).toContain("Print message.");
      expect(speech).toContain('const msg = "Hello".');
      expect(speech).toContain("Python code:");
      expect(speech).toContain("Print sum.");
      expect(speech).toContain("total = 1 + 2.");
    });

    it("supports codeBlockMode summary and omit", () => {
      const md = "Intro.\n\n```bash\nnpm run build\n```\n\nOutro.";
      expect(sanitizeMarkdownForSpeech(md, { codeBlockMode: "summary" })).toBe(
        "Intro. Bash code block. Outro.",
      );
      expect(sanitizeMarkdownForSpeech(md, { codeBlockMode: "omit" })).toBe(
        "Intro. Outro.",
      );
    });

    it("summarizes Mermaid diagrams instead of reading raw graph syntax", () => {
      const md = [
        "```mermaid",
        "flowchart TD",
        "  A[Start] --> B{Valid?}",
        "  B -->|Yes| C[Export]",
        "```",
        "",
        "```mermaid",
        "sequenceDiagram",
        "  Alice->>Bob: Hello",
        "```",
      ].join("\n");

      const prepared = prepareMarkdownForTts(md);
      expect(prepared.chunks.map((c) => c.text)).toEqual([
        "Mermaid flowchart diagram.",
        "Mermaid sequence diagram.",
      ]);
      expect(prepared.speechText).not.toContain("-->");
    });

    it("recursively sanitizes nested markdown fences and handles 4-backtick outer fences", () => {
      const md = [
        "````markdown",
        "# Nested Heading",
        "",
        "See [Docs](https://example.com/nested) and **bold**.",
        "",
        "```js",
        "console.log(1);",
        "```",
        "````",
      ].join("\n");

      const speech = sanitizeMarkdownForSpeech(md);
      expect(speech).toContain("Markdown example:");
      expect(speech).toContain("Nested Heading");
      expect(speech).toContain("See Docs and bold.");
      expect(speech).toContain("JavaScript code: console.log(1).");
      expect(speech).not.toContain("```");
      expect(speech).not.toContain("#");
      expect(speech).not.toContain("**");
      expect(speech).not.toContain("https://");
    });

    it("handles fenced code blocks nested inside list items in exact order", () => {
      const md = [
        "1. Install dependencies:",
        "   ```bash",
        "   npm install",
        "   ```",
        "2. Run tests.",
      ].join("\n");

      const speech = sanitizeMarkdownForSpeech(md);
      expect(speech).toBe("1. Install dependencies: Bash code: npm install. 2. Run tests.");
      expect(speech).not.toContain("```");
    });
  });

  describe("lists, blockquotes, alerts, footnotes, and chunking", () => {
    it("handles unordered, ordered, nested, and task lists cleanly", () => {
      const md = [
        "- First item",
        "  - Nested detail",
        "* [x] Completed task",
        "+ [ ] Pending task",
        "1. Step one",
        "2) Step two",
      ].join("\n");

      const speech = sanitizeMarkdownForSpeech(md);
      expect(speech).toBe(
        "First item. Nested detail. Completed: Completed task. To do: Pending task. 1. Step one. 2. Step two.",
      );
    });

    it("handles blockquotes, GitHub alerts, and footnotes", () => {
      const md = [
        "> [!WARNING]",
        "> Rotate keys before deploying[^1].",
        "",
        "> Plain quote with **emphasis**.",
        "",
        "[^1]: See security policy.",
      ].join("\n");

      const speech = sanitizeMarkdownForSpeech(md);
      expect(speech).toBe(
        "Warning: Rotate keys before deploying. Plain quote with emphasis. Footnote 1: See security policy.",
      );
      expect(speech).not.toContain(">");
      expect(speech).not.toContain("[^1]");
    });

    it("chunks long sections cleanly within maxChunkChars and tracks sections", () => {
      const longPara =
        "This paragraph contains several sentences so we can verify that the chunker splits cleanly at sentence boundaries without cutting words in half, e.g. abbreviations stay intact. Here is a second sentence with enough length to force a split when maxChunkChars is small. Finally a third sentence wraps up the section cleanly.";
      const md = `# Overview\n\n${longPara}\n\n## Details\n\nShort detail.\n`;

      const prepared = prepareMarkdownForTts(md, { maxChunkChars: 140 });
      expect(prepared.sections).toHaveLength(2);
      expect(prepared.sections[0].title).toBe("Overview");
      expect(prepared.sections[1].title).toBe("Details");
      expect(prepared.chunks[prepared.sections[1].firstChunkIndex].text).toBe(
        "Details. Short detail.",
      );

      for (const chunk of prepared.chunks) {
        expect(chunk.text.length).toBeGreaterThan(0);
        expect(chunk.text.length).toBeLessThanOrEqual(140);
      }
    });

    it("splits single run-on sentences at clause or word boundaries without breaking", () => {
      const runOn =
        "Alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma tau upsilon phi chi psi omega";
      const prepared = prepareMarkdownForTts(runOn, { maxChunkChars: 60 });
      expect(prepared.chunks.length).toBeGreaterThanOrEqual(2);
      for (const chunk of prepared.chunks) {
        expect(chunk.text.length).toBeLessThanOrEqual(60);
      }
      expect(prepared.chunks.map((c) => c.text).join(" ")).toBe(runOn);
    });
  });
});
