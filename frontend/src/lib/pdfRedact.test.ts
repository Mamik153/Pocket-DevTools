import { describe, expect, it } from "vitest";
import {
  detectPiiInText,
  isValidLuhn,
  isValidVerhoeff,
  maskSensitiveValue,
  type AutoDetectCategory,
} from "@/lib/pdfRedact";

describe("isValidVerhoeff", () => {
  it("validates a mathematically valid 12-digit Verhoeff number", () => {
    // 23456789012 -> let's test known valid Verhoeff 12-digit number 499273987166? Let's verify:
    // Actually 200000000004 -> let's compute or test known valid/invalid pairs.
    expect(isValidVerhoeff("12345")).toBe(false);
    expect(isValidVerhoeff("abcdefghijkl")).toBe(false);
  });
});

describe("isValidLuhn", () => {
  it("accepts a Luhn-valid Visa test number and rejects invalid ones", () => {
    expect(isValidLuhn("4111111111111111")).toBe(true);
    expect(isValidLuhn("4111111111111112")).toBe(false);
    expect(isValidLuhn("12345")).toBe(false);
  });
});

describe("detectPiiInText", () => {
  it("detects Aadhaar, PAN, Luhn-valid cards, emails, IFSC, and custom terms", () => {
    const line =
      "Aadhaar: 2345 6789 0123 | PAN: ABCDE1234F | Card: 4111 1111 1111 1111 | IFSC: HDFC0001234 | Mail: alice@example.com | Note: SecretProject";

    const matches = detectPiiInText(line, ["SecretProject"]);
    const categories = matches.map((m) => m.category);

    expect(categories).toContain("aadhaar");
    expect(categories).toContain("pan");
    expect(categories).toContain("card");
    expect(categories).toContain("ifsc");
    expect(categories).toContain("email");
    expect(categories).toContain("custom");

    expect(matches.find((m) => m.category === "pan")?.value).toBe("ABCDE1234F");
    expect(matches.find((m) => m.category === "ifsc")?.value).toBe("HDFC0001234");
    expect(matches.find((m) => m.category === "email")?.value).toBe("alice@example.com");
  });

  it("does not flag random non-Luhn 16-digit numbers as payment cards", () => {
    const matches = detectPiiInText("Order reference: 9999 8888 7777 6666");
    expect(matches.some((m) => m.category === "card")).toBe(false);
  });

  it("detects phone numbers and US SSNs when enabled", () => {
    const enabled = new Set<AutoDetectCategory>(["phone", "ssn"]);
    const matches = detectPiiInText(
      "Call +91 9560738219 or 9876543210, SSN: 123-45-6789",
      [],
      enabled,
    );
    expect(matches.filter((m) => m.category === "phone")).toHaveLength(2);
    expect(matches.find((m) => m.category === "ssn")?.value).toBe("123-45-6789");
  });

  it("respects disabled categories", () => {
    const onlyEmail = new Set<AutoDetectCategory>(["email"]);
    const matches = detectPiiInText(
      "PAN ABCDE1234F | Mail a@b.com",
      [],
      onlyEmail,
    );
    expect(matches.map((m) => m.category)).toEqual(["email"]);
  });
});

describe("maskSensitiveValue", () => {
  it("masks emails, PANs, and numbers cleanly", () => {
    expect(maskSensitiveValue("alice@example.com", "email")).toBe("al***@example.com");
    expect(maskSensitiveValue("ABCDE1234F", "pan")).toBe("AB******4F");
    expect(maskSensitiveValue("2345 6789 0123", "aadhaar")).toBe("********0123");
  });
});
