import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createParser, Renderer } from "@openuidev/react-lang";
import { commandOpenUILibrary } from "@/components/poc/openuiLibrary";
import {
  ALL_QUICK_ACTIONS,
  buildCodePreviewOpenUI,
  buildDisambiguationOpenUI,
  buildModalPromptOpenUI,
  buildNoticeOpenUI,
  buildResultOpenUI,
  buildWelcomeOpenUI,
  editDistance,
  openuiStr,
  resolveCommandIntent,
  type AttachedFileSummary,
} from "./commandRouter";

const pdfFile: AttachedFileSummary = {
  id: "pdf-1",
  name: "statement.pdf",
  size: 20480,
  kind: "pdf",
};

const docxFile: AttachedFileSummary = {
  id: "docx-1",
  name: "notes.docx",
  size: 14000,
  kind: "docx",
};

describe("commandRouter (zero-LLM deterministic routing)", () => {
  it("routes explicit markdown-to-pdf requests and extracts inline markdown", () => {
    const simple = resolveCommandIntent("convert this to pdf and print markdown");
    expect(simple.intent).toBe("markdown-to-pdf");
    expect(simple.confidence).toBe("high");

    const inline = resolveCommandIntent("# Quarterly Report\n\n- Revenue up\n\nprint to pdf");
    expect(inline.intent).toBe("markdown-to-pdf");
    expect(inline.extractedParams.markdown).toContain("# Quarterly Report");
  });

  it("routes PDF password removal with attached PDF", () => {
    const result = resolveCommandIntent("remove the password", [pdfFile]);
    expect(result.intent).toBe("pdf-unlock");
    expect(result.confidence).toBe("high");
  });

  it("handles typos deterministically via bounded editDistance", () => {
    expect(editDistance("pasword", "password")).toBe(1);

    const unlockTypo = resolveCommandIntent("remve pasword from pdf", [pdfFile]);
    expect(unlockTypo.intent).toBe("pdf-unlock");
    expect(unlockTypo.matchedVia).toBe("fuzzy");

    const mdTypo = resolveCommandIntent("mardown to pdf");
    expect(mdTypo.intent).toBe("markdown-to-pdf");
  });

  it("distinguishes unlocking a PDF from encrypting a PDF or generating a password", () => {
    expect(resolveCommandIntent("protect pdf with password", [pdfFile]).intent).toBe(
      "pdf-encrypt",
    );
    expect(resolveCommandIntent("generate a strong random password").intent).toBe(
      "password-gen",
    );
    expect(resolveCommandIntent("unlock pdf", [pdfFile]).intent).toBe("pdf-unlock");
  });

  it("infers workflows from unambiguous attachments and disambiguates PDF drops", () => {
    expect(resolveCommandIntent("", [docxFile]).intent).toBe("docx-to-markdown");
    expect(
      resolveCommandIntent("", [
        pdfFile,
        { id: "pdf-2", name: "two.pdf", size: 1024, kind: "pdf" },
      ]).intent,
    ).toBe("pdf-merge");

    const singlePdfDrop = resolveCommandIntent("", [pdfFile]);
    expect(singlePdfDrop.intent).toBe("ambiguous");
    expect(singlePdfDrop.suggestions.some((s) => s.intent === "pdf-unlock")).toBe(true);
    expect(singlePdfDrop.suggestions.some((s) => s.intent === "pdf-compress")).toBe(true);
  });

  it("extracts compression modes and direct JSON payloads", () => {
    const compress = resolveCommandIntent("compress pdf lossless", [pdfFile]);
    expect(compress.intent).toBe("pdf-compress");
    expect(compress.extractedParams.compressionMode).toBe("lossless");

    const rawJson = resolveCommandIntent('{"ok":true,"count":3}');
    expect(rawJson.intent).toBe("json-format");
    expect(rawJson.extractedParams.jsonText).toBe('{"ok":true,"count":3}');
  });

  it("respects explicit quick-action chip overrides", () => {
    const res = resolveCommandIntent("ignored text", [], "uuid-gen");
    expect(res.intent).toBe("uuid-gen");
    expect(res.matchedVia).toBe("chip");
  });
});

describe("OpenUI Lang generation & parser validation", () => {
  const parser = createParser(
    commandOpenUILibrary.toJSONSchema(),
    commandOpenUILibrary.root,
  );

  it("parses welcome OpenUI Lang with zero errors", () => {
    const parsed = parser.parse(buildWelcomeOpenUI());
    expect(parsed.root?.typeName).toBe("Stack");
    expect(parsed.meta.errors).toEqual([]);
    expect(parsed.meta.unresolved).toEqual([]);
  });

  it("parses disambiguation OpenUI Lang with zero errors", () => {
    const parsed = parser.parse(
      buildDisambiguationOpenUI(
        "Pick an action",
        'Attached: "report.pdf"',
        ALL_QUICK_ACTIONS.slice(0, 4),
      ),
    );
    expect(parsed.root?.typeName).toBe("Stack");
    expect(parsed.meta.errors).toEqual([]);
  });

  it("parses modal prompt, notice, result, and code preview cards cleanly", () => {
    const programs = [
      buildModalPromptOpenUI({
        tone: "warning",
        title: "Password needed",
        message: 'Enter password for "locked.pdf"',
        buttonLabel: "Enter Password",
        modalKind: "pdf-password",
        artifactId: "file-1",
      }),
      buildNoticeOpenUI({
        tone: "error",
        title: "Could not read PDF",
        message: "Line 1\nLine 2 with \"quotes\"",
      }),
      buildResultOpenUI({
        title: "unlocked-report.pdf",
        subtitle: "12.4 KB • Unlocked",
        badge: "Unlocked",
        summary: "Password removed locally.",
        primaryLabel: "Download unlocked PDF",
        primaryActionExpr: `@DownloadArtifact(${openuiStr("art-1")})`,
        secondaryLabel: "Convert to PDF",
        secondaryActionExpr: `@ChainMarkdownToPdf(${openuiStr("art-1")})`,
      }),
      buildCodePreviewOpenUI({
        title: "notes.docx → Markdown",
        language: "markdown",
        code: '# Heading\n\n"Quoted" & `code`',
        copyLabel: "Copy Markdown",
        followUpLabel: "Convert to PDF",
        followUpActionExpr: `@ChainMarkdownToPdf(${openuiStr("art-2")})`,
      }),
    ];

    for (const source of programs) {
      const parsed = parser.parse(source);
      expect(parsed.root).not.toBeNull();
      expect(parsed.meta.errors).toEqual([]);
      expect(parsed.meta.unresolved).toEqual([]);
    }
  });

  it("renders OpenUI Lang responses to HTML via <Renderer /> without an LLM", () => {
    const welcomeHtml = renderToStaticMarkup(
      <Renderer response={buildWelcomeOpenUI()} library={commandOpenUILibrary} />,
    );
    expect(welcomeHtml).toContain("What do you want to do today?");
    expect(welcomeHtml).toContain("Markdown to PDF");
    expect(welcomeHtml).toContain("Remove PDF Password");

    const resultHtml = renderToStaticMarkup(
      <Renderer
        response={buildResultOpenUI({
          title: "unlocked-secret.pdf",
          subtitle: "42.0 KB",
          badge: "Unlocked",
          summary: "Password removed locally.",
          primaryLabel: "Download unlocked PDF",
          primaryActionExpr: `@DownloadArtifact(${openuiStr("art-99")})`,
        })}
        library={commandOpenUILibrary}
      />,
    );
    expect(resultHtml).toContain("unlocked-secret.pdf");
    expect(resultHtml).toContain("Download unlocked PDF");
  });
});
