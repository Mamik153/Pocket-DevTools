import { describe, expect, it } from "vitest";
import {
  buildUpiQrPayload,
  buildVCardQrPayload,
  buildWifiQrPayload,
  computeEan13CheckDigit,
  computeReedSolomonEc,
  computeUpcACheckDigit,
  generateBarcode,
  generateQrMatrix,
  getContrastRatio,
  renderBarcodeSvgString,
  renderQrSvgString,
} from "./qrAndBarcode";

describe("qrAndBarcode", () => {
  it("computes ISO/IEC 18004 Reed-Solomon error correction codewords", () => {
    // Standard ISO/IEC 18004 V1-M data for "HELLO WORLD" (first 16 bytes -> 10 EC bytes)
    const data = new Uint8Array([32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17]);
    const ec = computeReedSolomonEc(data, 10);
    expect(Array.from(ec)).toEqual([196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
  });

  it("generates valid QR matrices with finder patterns and expected dimensions", () => {
    const v1 = generateQrMatrix("https://pocketdevtools.app", "M");
    expect(v1.version).toBeGreaterThanOrEqual(2);
    expect(v1.size).toBe(17 + 4 * v1.version);

    // Top-left finder corners must be dark
    expect(v1.modules[0][0]).toBe(true);
    expect(v1.modules[0][6]).toBe(true);
    expect(v1.modules[6][0]).toBe(true);
    expect(v1.modules[3][3]).toBe(true);
    // Separator around top-left finder must be light
    expect(v1.modules[7][0]).toBe(false);
    expect(v1.modules[0][7]).toBe(false);

    // Higher EC level / longer text scales version automatically
    const longMatrix = generateQrMatrix("A".repeat(250), "H");
    expect(longMatrix.version).toBeGreaterThanOrEqual(10);
    // Dark module must always be present at (4 * version + 9, 8)
    expect(longMatrix.modules[4 * longMatrix.version + 9][8]).toBe(true);
    // Timing patterns at row 6 and col 6 between finders
    expect(longMatrix.modules[6][8]).toBe(true);
    expect(longMatrix.modules[6][9]).toBe(false);
  });

  it("builds properly escaped Wi-Fi, vCard, and UPI QR payloads", () => {
    expect(
      buildWifiQrPayload({
        ssid: "My;Home:Net",
        password: 'pass"word\\1',
        encryption: "WPA",
        hidden: true,
      }),
    ).toBe('WIFI:T:WPA;S:My\\;Home\\:Net;P:pass\\"word\\\\1;H:true;;');

    const vcard = buildVCardQrPayload({
      fullName: "Ada Lovelace",
      email: "ada@analytical.org",
      phone: "+44123456789",
    });
    expect(vcard).toContain("BEGIN:VCARD");
    expect(vcard).toContain("FN:Ada Lovelace");
    expect(vcard).toContain("END:VCARD");

    const upi = buildUpiQrPayload({
      vpa: "merchant@upi",
      payeeName: "Coffee Shop",
      amount: "150",
    });
    expect(upi).toContain("upi://pay?");
    expect(upi).toContain("pa=merchant%40upi");
  });

  it("renders valid SVG strings for QR codes and checks contrast", () => {
    const matrix = generateQrMatrix("https://example.com", "M");
    const svg = renderQrSvgString({
      matrix,
      fgColor: "#0f172a",
      bgColor: "#ffffff",
      dotStyle: "rounded",
      eyeStyle: "circle",
    });
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain("#0f172a");
    expect(getContrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(getContrastRatio("#fef08a", "#ffffff")).toBeLessThan(2);
  });

  it("generates Code 128, EAN-13, UPC-A, and Code 39 barcodes with valid check digits", () => {
    const c128 = generateBarcode("CODE128", "POCKET-2026");
    expect(c128.bits.startsWith("11010010000")).toBe(true); // Start B
    expect(c128.bits.endsWith("1100011101011")).toBe(true); // Stop

    expect(computeEan13CheckDigit("400638133393")).toBe(1);
    const ean = generateBarcode("EAN13", "400638133393");
    expect(ean.displayText).toBe("4006381333931");
    expect(ean.bits).toHaveLength(95);

    expect(computeUpcACheckDigit("03600029145")).toBe(2);
    const upc = generateBarcode("UPCA", "03600029145");
    expect(upc.displayText).toBe("036000291452");
    expect(upc.bits).toHaveLength(95);

    const c39 = generateBarcode("CODE39", "DEV-42");
    expect(c39.displayText).toBe("DEV-42");
    expect(c39.bits.length).toBeGreaterThan(50);

    const svg = renderBarcodeSvgString({
      barcode: ean,
      fgColor: "#111827",
      bgColor: "#ffffff",
    });
    expect(svg).toContain("<svg");
    expect(svg).toContain("4006381333931");
  });

  it("throws descriptive validation errors for malformed barcode inputs", () => {
    expect(() => generateBarcode("EAN13", "123")).toThrow(/12 digits/);
    expect(() => generateBarcode("EAN13", "4006381333939")).toThrow(/Expected 1/);
    expect(() => generateBarcode("CODE39", "abc*def")).toThrow(/Code 39/);
  });
});
