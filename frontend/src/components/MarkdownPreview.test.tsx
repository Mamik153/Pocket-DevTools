import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MarkdownPreview } from "./MarkdownPreview";

describe("MarkdownPreview", () => {
  it("marks spoken blocks with original line numbers, including nested Markdown", () => {
    const markdown = [
      "# Start", "", "Same.", "", "Same.", "", "> Quote.", "", "- Item", "",
      "| Name |", "| --- |", "| Lucy |", "", "```md", "## Example", "```",
    ].join("\n");
    const html = renderToStaticMarkup(<MarkdownPreview markdown={markdown} />);
    expect(Array.from(html.matchAll(/data-tts-line="(\d+)"/g), (match) => Number(match[1])))
      .toEqual([1, 3, 5, 7, 9, 11, 13, 15, 16]);
    expect(html).not.toContain("data-tts-active");
  });

  it("wraps GFM tables in a scrollable container without forcing anywhere word-breaks on the viewer root", () => {
    const markdown = [
      "| Priority | Feature | Description |",
      "| --- | --- | --- |",
      "| 1 | Expanded compatibility reports | Detailed comparison flow |",
    ].join("\n");

    const html = renderToStaticMarkup(<MarkdownPreview markdown={markdown} />);

    expect(html).toContain('class="markdown-viewer ');
    expect(html).not.toContain("[overflow-wrap:anywhere]");
    expect(html).toContain('class="markdown-table-wrap my-5 max-w-full overflow-x-auto"');
    expect(html).toContain("<thead>");
    expect(html).toContain("<tbody>");
    expect(html).toContain("Priority");
  });

  it("keeps labeled code boxes intact", () => {
    const html = renderToStaticMarkup(
      <MarkdownPreview markdown={"```ts\nconst x = 1;\n```"} />,
    );

    expect(html).toContain("code-block");
    expect(html).toContain("code-block-label");
    expect(html).toContain(">ts<");
  });
});
