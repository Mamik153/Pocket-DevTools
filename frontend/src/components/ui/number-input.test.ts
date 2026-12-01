import { describe, expect, it } from "vitest";
import { clampNumericValue } from "./number-input";

describe("clampNumericValue", () => {
  it("clamps numbers to optional min and max bounds", () => {
    expect(clampNumericValue(5, 1, 10)).toBe(5);
    expect(clampNumericValue(0, 1, 10)).toBe(1);
    expect(clampNumericValue(25, 1, 10)).toBe(10);
    expect(clampNumericValue(Number.NaN, 1, 10)).toBe(1);
  });
});
