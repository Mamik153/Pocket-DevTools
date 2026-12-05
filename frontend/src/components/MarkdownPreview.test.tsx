import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MarkdownPreview } from "./MarkdownPreview";

describe("MarkdownPreview", () => {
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
