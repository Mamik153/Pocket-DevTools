/// <reference types="node" />
import { existsSync } from "node:fs";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PROMPT_PRESETS } from "@/lib/promptImprover";
import { PromptImproverPage } from "@/routes/PromptImproverPage";
import { Textarea } from "./textarea";

vi.mock("@/components/layout/ToolPageLayout", () => ({
  ToolPageLayout: ({ children }: { children: ReactNode }) => children,
}));

describe("Prompt Improver choices", () => {
  it("shows all presets in one scrollable group, with the initial preset pressed", () => {
    const html = renderToStaticMarkup(<PromptImproverPage />);
    expect(html).toContain('role="group" aria-label="Presets"');
    expect(html).toContain("overflow-x-auto");
    const cards = html.match(/<button [^>]*aria-pressed="[^"]+"[^>]*>.*?<\/button>/gs) ?? [];
    expect(cards).toHaveLength(PROMPT_PRESETS.length);
    PROMPT_PRESETS.forEach((preset, index) => {
      expect(cards[index]).toContain(`aria-pressed="${index === 0}"`);
      expect(cards[index]).toContain(preset.label);
      expect(cards[index]).toContain(preset.description);
      for (const icon of preset.icons) {
        expect(cards[index]).toContain(`src="/icons/brands/${icon}.svg"`);
      }
    });
  });

  it("uses a distinct group of locally available icons for every preset", () => {
    const groups = new Set<string>();
    for (const { icons } of PROMPT_PRESETS) {
      expect(new Set(icons).size).toBeGreaterThan(1);
      groups.add([...icons].sort().join(","));
      for (const icon of icons) {
        expect(existsSync(`public/icons/brands/${icon}.svg`)).toBe(true);
      }
    }
    expect(groups.size).toBe(PROMPT_PRESETS.length);
  });
});

it("keeps textarea height fixed while allowing individual editors to choose a height", () => {
  const html = renderToStaticMarkup(<Textarea className="h-56" />);
  expect(html).toContain("h-56");
  expect(html).not.toContain("h-30");
  expect(html).toContain("resize-none");
  expect(html).toContain("overflow-y-auto");
});
