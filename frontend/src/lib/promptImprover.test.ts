import { describe, expect, it } from "vitest";
import {
  AGENTIC_OUTPUT_WARNING,
  buildImprovedPrompt,
  PROMPT_PRESETS,
  sanitizeCredentials,
  stripHiddenCotAndMetaTechniques,
  strengthenSignalWords,
  type PromptBuildInput,
} from "./promptImprover";

const makeInput = (
  overrides: Partial<PromptBuildInput> = {},
): PromptBuildInput => ({
  ...PROMPT_PRESETS[0].values,
  memoryContext: "",
  persona: "",
  audience: "",
  tone: "",
  length: "",
  outputFormat: "",
  constraints: "",
  contextInput: "",
  examples: "",
  fileScope: "",
  targetSymbol: "",
  startingState: "",
  targetState: "",
  forbiddenActions: "",
  isImageEdit: false,
  visualStyle: "",
  aspectRatio: "",
  negativePrompt: "",
  comfyCheckpoint: "SDXL",
  groundingRequired: false,
  auditableReasoning: false,
  sessionStrategy: "none",
  targetTool: "general",
  taskIntent: "auto",
  rawPrompt: "Summarize the API migration plan for backend engineers.",
  ...overrides,
});

describe("promptImprover", () => {
  it("scrubs API keys, tokens, and database connection credentials", () => {
    const raw =
      "Use sk-proj-abc1234567890XYZ123 and postgres://admin:supersecret@db.internal:5432/prod with Bearer eyJhbGciOiJIUzI1NiJ9abcdef";
    const { sanitized, removedCount } = sanitizeCredentials(raw);

    expect(removedCount).toBe(3);
    expect(sanitized).not.toContain("sk-proj-abc1234567890XYZ123");
    expect(sanitized).not.toContain("supersecret");
    expect(sanitized).not.toContain("eyJhbGciOiJIUzI1NiJ9abcdef");
    expect(sanitized).toContain("[API_KEY]");
    expect(sanitized).toContain("[DB_USER]:[DB_PASSWORD]@");
    expect(sanitized).toContain("Bearer [AUTH_TOKEN]");
  });

  it("strips hidden chain-of-thought and fabrication-prone meta-techniques", () => {
    const { cleaned, strippedHiddenCot, strippedMetaTechniques } =
      stripHiddenCotAndMetaTechniques(
        "Compare Redis vs Postgres. Think step by step, show your chain of thought, and use Tree of Thought.",
      );

    expect(strippedHiddenCot).toBe(true);
    expect(strippedMetaTechniques).toEqual(["Tree of Thought"]);
    expect(cleaned.toLowerCase()).not.toContain("step by step");
    expect(cleaned.toLowerCase()).not.toContain("chain of thought");
    expect(cleaned.toLowerCase()).not.toContain("tree of thought");
  });

  it("upgrades soft constraint wording to strong signal words", () => {
    expect(strengthenSignalWords("please avoid adding dependencies")).toEqual({
      text: "NEVER adding dependencies",
      upgraded: true,
    });
    expect(strengthenSignalWords("should not edit config files")).toEqual({
      text: "MUST NOT edit config files",
      upgraded: true,
    });
    expect(strengthenSignalWords("try to keep functions small")).toEqual({
      text: "MUST keep functions small",
      upgraded: true,
    });
  });

  it("routes Claude prompts to XML tags with context before task", () => {
    const result = buildImprovedPrompt(
      makeInput({
        targetTool: "claude",
        taskIntent: "writing",
        rawPrompt: "Draft release notes for v2.0.",
        contextInput: "v2.0 adds streaming exports and faster indexing.",
        examples: "<example><input>v1</input><output>Release</output></example>",
      }),
    );

    expect(result.prompt).toContain("<context>");
    expect(result.prompt).toContain("<task>");
    expect(result.prompt).toContain("<constraints>");
    expect(result.prompt).toContain("<output_format>");
    expect(result.prompt.indexOf("<context>")).toBeLessThan(
      result.prompt.indexOf("<task>"),
    );
    expect(result.isAgentic).toBe(false);
  });

  it("formats Claude Code with Template M sections, Carry-Forward memory first, and agentic warning", () => {
    const result = buildImprovedPrompt(PROMPT_PRESETS[0].values);

    expect(result.isAgentic).toBe(true);
    expect(result.agenticWarning).toBe(AGENTIC_OUTPUT_WARNING);
    expect(result.prompt).toContain("## Context (Carry Forward)");
    expect(result.prompt).toContain("## Objective");
    expect(result.prompt).toContain("## Target State");
    expect(result.prompt).toContain("## Scope");
    expect(result.prompt).toContain("## Acceptance Criteria");
    expect(result.prompt).toContain("## Action Boundaries");
    expect(result.prompt).toContain("## Session Strategy");
    expect(result.prompt.indexOf("## Context (Carry Forward)")).toBeLessThan(
      result.prompt.indexOf("## Objective"),
    );
  });

  it("formats Cursor / Windsurf as a File-Scope prompt", () => {
    const result = buildImprovedPrompt(PROMPT_PRESETS[1].values);

    expect(result.prompt).toContain("File: src/utils/exportReport.ts");
    expect(result.prompt).toContain("Function/Component: formatCsvCell()");
    expect(result.prompt).toContain("Current Behavior:");
    expect(result.prompt).toContain("Desired Change:");
    expect(result.prompt).toContain("Done When:");
    expect(result.isAgentic).toBe(true);
  });

  it("keeps reasoning-native models (o3 / DeepSeek-R1) ultra-lean without persona or CoT", () => {
    const result = buildImprovedPrompt(
      makeInput({
        targetTool: "reasoning",
        taskIntent: "analysis",
        persona: "Staff distributed systems architect",
        rawPrompt:
          "Compare PostgreSQL LISTEN/NOTIFY vs Redis Streams. Think step by step.",
      }),
    );

    expect(result.prompt).not.toContain("Staff distributed systems architect");
    expect(result.prompt.toLowerCase()).not.toContain("think step by step");
    expect(result.prompt).toContain("Goal:");
    expect(result.prompt).toContain("1. Conclusion");
    expect(result.prompt).toContain("4. Verification checks performed");
  });

  it("formats Gemini with source context first and citation grounding", () => {
    const result = buildImprovedPrompt(
      makeInput({
        targetTool: "gemini",
        contextInput: "Quarterly latency report: p99 dropped from 420ms to 190ms.",
        rawPrompt: "Summarize key latency wins for engineering leadership.",
      }),
    );

    expect(result.prompt).toContain("Source Context:");
    expect(result.prompt).toContain("[uncertain]");
    expect(result.prompt).toContain("Base your response ONLY on the provided Source Context");
    expect(result.prompt.indexOf("Source Context:")).toBeLessThan(
      result.prompt.indexOf("Task:"),
    );
  });

  it("formats Midjourney as comma-separated descriptors with flags and --no", () => {
    const result = buildImprovedPrompt(PROMPT_PRESETS[4].values);

    expect(result.prompt).toContain("--ar 16:9");
    expect(result.prompt).toContain("--v 6 --style raw");
    expect(result.prompt).toContain("--no");
    expect(result.prompt).not.toContain("### Role");
    expect(result.prompt).not.toContain("You are a");
  });

  it("switches visual tools to delta-only Reference Image Editing mode when isImageEdit is true", () => {
    const result = buildImprovedPrompt(
      makeInput({
        targetTool: "dalle",
        isImageEdit: true,
        rawPrompt: "Rotate head angle to face straight forward",
        startingState: "face, hair, clothing, studio lighting",
      }),
    );

    expect(result.prompt).toContain("What to keep exactly the same:");
    expect(result.prompt).toContain("What to change: Rotate head angle to face straight forward");
    expect(result.setupNote).toContain("Attach your reference image");
  });

  it("splits ComfyUI prompts into separate Positive and Negative blocks with sampler setup note", () => {
    const result = buildImprovedPrompt(
      makeInput({
        targetTool: "comfyui-sd",
        comfyCheckpoint: "SD 1.5",
        rawPrompt: "Cyberpunk alleyway in heavy rain",
      }),
    );

    expect(result.prompt).toContain("POSITIVE PROMPT:");
    expect(result.prompt).toContain("NEGATIVE PROMPT:");
    expect(result.prompt).toContain("(masterpiece:1.2)");
    expect(result.setupNote).toContain("SD 1.5");
  });

  it("never leaks internal framework names into generated prompt output", () => {
    const forbiddenLabels = [
      "CO-STAR",
      "RISEN",
      "CRISPE",
      "PAC2026",
      "Template M",
      "Template N",
      "Template G",
    ];

    for (const preset of PROMPT_PRESETS) {
      const res = buildImprovedPrompt(preset.values);
      for (const label of forbiddenLabels) {
        expect(res.prompt).not.toContain(label);
      }
    }
  });

  it("diagnoses and scrubs bad prompts in Fix / Decompile mode", () => {
    const result = buildImprovedPrompt(PROMPT_PRESETS[5].values);

    expect(result.prompt).not.toContain("sk-proj-example1234567890abcdef");
    expect(result.prompt.toLowerCase()).not.toContain("chain of thought");
    expect(result.setupNote).toContain("Credentials removed.");
    expect(result.decompileAnalysis).toBeDefined();
    expect(result.decompileAnalysis?.changesMade.length).toBeGreaterThan(0);
    expect(
      result.diagnostics.some((d) => d.id === "credential-safety"),
    ).toBe(true);
    expect(result.diagnostics.some((d) => d.id === "hidden-cot")).toBe(true);
    expect(result.diagnostics.some((d) => d.id === "vague-verb")).toBe(true);
  });
});
