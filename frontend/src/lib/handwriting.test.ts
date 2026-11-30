import { describe, expect, it } from "vitest";
import {
  isMathOrSymbolChar,
  mulberry32,
  PAGE_DIMENSIONS_PT,
  resolveFontSpec,
  DEFAULT_HANDWRITING_OPTIONS,
  wrapTextToPages,
} from "@/lib/handwriting";

describe("mulberry32", () => {
  it("produces deterministic sequences per seed", () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    const c = mulberry32(99);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(a()).not.toBe(c());
  });
});

describe("isMathOrSymbolChar", () => {
  it("detects integral, superscripts, Greek, and math operators", () => {
    expect(isMathOrSymbolChar("∫")).toBe(true);
    expect(isMathOrSymbolChar("²")).toBe(true);
    expect(isMathOrSymbolChar("π")).toBe(true);
    expect(isMathOrSymbolChar("a")).toBe(false);
    expect(isMathOrSymbolChar("5")).toBe(false);
  });
});

describe("wrapTextToPages", () => {
  const fixedWidth = (s: string) => s.length * 10;

  it("wraps paragraphs to max width and splits into pages", () => {
    const text = "alpha beta gamma delta epsilon\n\nsecond paragraph words here";
    const pages = wrapTextToPages(text, fixedWidth, 120, 3);
    expect(pages.length).toBeGreaterThan(1);
    expect(pages.flat().join(" ")).toContain("alpha");
    expect(pages.flat().join(" ")).toContain("second");
  });

  it("splits ultra-long unbroken tokens safely", () => {
    const pages = wrapTextToPages("ABCDEFGHIJKLMNOP", fixedWidth, 50, 10);
    expect(pages[0].length).toBeGreaterThan(1);
    expect(pages[0].join("")).toBe("ABCDEFGHIJKLMNOP");
  });
});

describe("resolveFontSpec and PAGE_DIMENSIONS_PT", () => {
  it("resolves built-in and custom font specs", () => {
    expect(resolveFontSpec(DEFAULT_HANDWRITING_OPTIONS).family).toContain("Handwriting Everyday");
    expect(
      resolveFontSpec({ ...DEFAULT_HANDWRITING_OPTIONS, style: "joined-up" }).joined,
    ).toBe(true);
    expect(
      resolveFontSpec({
        ...DEFAULT_HANDWRITING_OPTIONS,
        style: "custom",
        customFontFamily: "MyHand",
      }).family,
    ).toContain("MyHand");
  });

  it("defines standard A4, Letter, and Legal dimensions in points", () => {
    expect(Math.round(PAGE_DIMENSIONS_PT.a4.width)).toBe(595);
    expect(PAGE_DIMENSIONS_PT.letter).toEqual({ label: "Letter", width: 612, height: 792 });
  });
});
