import { describe, expect, it } from "vitest";
import { buildCipherFrame } from "@/hooks/useCipherReveal";

describe("buildCipherFrame", () => {
  it("resolves completely at progress 1", () => {
    expect(buildCipherFrame("hello-world", 1)).toEqual({
      resolved: "hello-world",
      cipher: "",
    });
  });

  it("preserves structural characters while scrambling unresolved tail", () => {
    const frame = buildCipherFrame("abcd-1234", 0, /[\s-]/, "XYZ");
    expect(frame.resolved).toBe("");
    expect(frame.cipher).toHaveLength(9);
    expect(frame.cipher[4]).toBe("-");
    expect(frame.cipher.replace(/-/g, "")).toMatch(/^[XYZ]{8}$/);
  });

  it("reveals prefix left-to-right proportionally to progress", () => {
    const frame = buildCipherFrame("abcdefgh", 0.5, /\s/, "0");
    expect(frame.resolved).toBe("abcd");
    expect(frame.cipher).toBe("0000");
  });
});
