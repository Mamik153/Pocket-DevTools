import { describe, expect, it } from "vitest";
import {
  dpiToScale,
  formatBytes,
  isPdfBytes,
  moveItem,
  pickSmaller,
  pxToPoints,
} from "@/lib/pdf";

const bytesOf = (text: string) => new TextEncoder().encode(text);

describe("isPdfBytes", () => {
  it("accepts a real PDF header", () => {
    expect(isPdfBytes(bytesOf("%PDF-1.7\nrest of file"))).toBe(true);
  });

  it("rejects a renamed text file", () => {
    expect(isPdfBytes(bytesOf("Dear team, please find attached"))).toBe(false);
  });

  it("rejects an empty file", () => {
    expect(isPdfBytes(new Uint8Array(0))).toBe(false);
  });

  it("rejects a file shorter than the header", () => {
    expect(isPdfBytes(bytesOf("%PDF"))).toBe(false);
  });
});

describe("moveItem", () => {
  const list = ["a", "b", "c", "d"];

  it("moves an item down", () => {
    expect(moveItem(list, 0, 2)).toEqual(["b", "c", "a", "d"]);
  });

  it("moves an item up", () => {
    expect(moveItem(list, 3, 1)).toEqual(["a", "d", "b", "c"]);
  });

  it("returns an equal list when the indices match", () => {
    expect(moveItem(list, 2, 2)).toEqual(list);
  });

  it("clamps a target above the last index", () => {
    expect(moveItem(list, 0, 99)).toEqual(["b", "c", "d", "a"]);
  });

  it("clamps a negative target", () => {
    expect(moveItem(list, 3, -5)).toEqual(["d", "a", "b", "c"]);
  });

  it("does not mutate the input", () => {
    const original = [...list];
    moveItem(list, 0, 3);
    expect(list).toEqual(original);
  });
});

describe("dpiToScale", () => {
  it("maps 72 DPI to 1x because a PDF unit is 1/72 inch", () => {
    expect(dpiToScale(72)).toBe(1);
  });

  it("maps 144 DPI to 2x", () => {
    expect(dpiToScale(144)).toBe(2);
  });

  it("maps 150 DPI to the expected fraction", () => {
    expect(dpiToScale(150)).toBeCloseTo(2.0833, 4);
  });
});

describe("formatBytes", () => {
  it("formats bytes", () => {
    expect(formatBytes(512)).toBe("512 B");
  });

  it("formats kilobytes", () => {
    expect(formatBytes(2048)).toBe("2.0 KB");
  });

  it("formats megabytes", () => {
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
  });

  it("formats zero", () => {
    expect(formatBytes(0)).toBe("0 B");
  });
});

describe("pickSmaller", () => {
  it("keeps the candidate when it is smaller", () => {
    const original = new Uint8Array(100);
    const candidate = new Uint8Array(60);
    const result = pickSmaller(original, candidate);
    expect(result.bytes).toBe(candidate);
    expect(result.saved).toBe(40);
  });

  it("keeps the original when the candidate is larger", () => {
    const original = new Uint8Array(878);
    const candidate = new Uint8Array(884);
    const result = pickSmaller(original, candidate);
    expect(result.bytes).toBe(original);
    expect(result.saved).toBe(0);
  });

  it("keeps the original when the sizes are equal", () => {
    const original = new Uint8Array(100);
    const result = pickSmaller(original, new Uint8Array(100));
    expect(result.bytes).toBe(original);
    expect(result.saved).toBe(0);
  });
});

import { PDFDocument, PDFName } from "@cantoo/pdf-lib";
import {
  compressLossless,
  decryptPdf,
  encryptPdf,
  fillPdfForm,
  inspectPdf,
  inspectPdfFormFields,
  mergePdfPages,
  mergePdfs,
  parseHexColor,
  parsePageRange,
  readPdfMetadata,
  signPdf,
  updatePdfMetadata,
  watermarkPdf,
} from "@/lib/pdf";

/**
 * Build a PDF in memory. Pages get distinct widths so ordering is assertable.
 * `security` uses pdf-lib's own encrypt(), which removes the need for fixtures.
 */
const makePdf = async (
  sizes: Array<[number, number]>,
  security?: {
    ownerPassword?: string;
    userPassword?: string;
    permissions?: { copying?: boolean; printing?: boolean };
  },
) => {
  const doc = await PDFDocument.create();
  sizes.forEach(([width, height]) => doc.addPage([width, height]));
  if (security) doc.encrypt(security);
  return doc.save();
};

const widthsOf = async (bytes: Uint8Array) => {
  const doc = await PDFDocument.load(bytes);
  return doc.getPages().map((page) => Math.round(page.getWidth()));
};

describe("inspectPdf", () => {
  it("reports page count for a plain PDF", async () => {
    const bytes = await makePdf([[100, 100], [100, 100]]);
    expect(await inspectPdf(bytes)).toEqual({ pageCount: 2, isEncrypted: false });
  });

  it("reports a permission-restricted PDF as encrypted", async () => {
    const bytes = await makePdf([[100, 100]], {
      ownerPassword: "owner-secret",
      permissions: { copying: false },
    });
    expect((await inspectPdf(bytes)).isEncrypted).toBe(true);
  });
});

describe("mergePdfs", () => {
  it("concatenates in the order given", async () => {
    const first = await makePdf([[100, 100]]);
    const second = await makePdf([[200, 200], [300, 300]]);
    const merged = await mergePdfs([second, first]);
    expect(await widthsOf(merged)).toEqual([200, 300, 100]);
  });

  it("reports progress once per input file", async () => {
    const a = await makePdf([[100, 100]]);
    const b = await makePdf([[200, 200]]);
    const calls: Array<[number, number]> = [];
    await mergePdfs([a, b], (done, total) => calls.push([done, total]));
    expect(calls).toEqual([[1, 2], [2, 2]]);
  });
});

describe("mergePdfPages", () => {
  it("assembles interleaved and reordered pages across multiple PDFs", async () => {
    const first = await makePdf([[100, 100], [150, 150]]);
    const second = await makePdf([[200, 200], [300, 300]]);
    const merged = await mergePdfPages([
      { bytes: second, pageIndex: 1 },
      { bytes: first, pageIndex: 0 },
      { bytes: second, pageIndex: 0 },
      { bytes: first, pageIndex: 1 },
    ]);
    expect(await widthsOf(merged)).toEqual([300, 100, 200, 150]);
  });
});

describe("decryptPdf", () => {
  it("unlocks a permission-restricted PDF with an empty password", async () => {
    const bytes = await makePdf([[111, 222], [333, 444]], {
      ownerPassword: "owner-secret",
      permissions: { copying: false, printing: false },
    });
    const result = await decryptPdf(bytes, "");
    // A plain load throws EncryptedPDFError if any encryption survived.
    expect(await widthsOf(result.bytes)).toEqual([111, 333]);
    expect(result.rebuilt).toBe(false);
  });

  it("removes a user password", async () => {
    const bytes = await makePdf([[500, 600]], {
      userPassword: "hunter2",
      ownerPassword: "owner-secret",
    });
    const result = await decryptPdf(bytes, "hunter2");
    expect(await widthsOf(result.bytes)).toEqual([500]);
  });

  it("rejects a wrong password", async () => {
    const bytes = await makePdf([[100, 100]], { userPassword: "hunter2" });
    await expect(decryptPdf(bytes, "wrong")).rejects.toThrow();
  });

  it("rejects an empty password on a user-password PDF", async () => {
    const bytes = await makePdf([[100, 100]], { userPassword: "hunter2" });
    await expect(decryptPdf(bytes, "")).rejects.toThrow();
  });
});

describe("compressLossless", () => {
  it("never returns a file larger than the input", async () => {
    const bytes = await makePdf([[100, 100]]);
    const result = await compressLossless(bytes);
    expect(result.bytes.length).toBeLessThanOrEqual(bytes.length);
    if (result.saved === 0) expect(result.bytes).toBe(bytes);
  });

  it("keeps the page content intact", async () => {
    const bytes = await makePdf([[111, 222], [333, 444]]);
    const result = await compressLossless(bytes);
    expect(await widthsOf(result.bytes)).toEqual([111, 333]);
  });
});

describe("pxToPoints", () => {
  it("converts 96 DPI pixels to 72 DPI points", () => {
    expect(pxToPoints(96)).toBe(72);
  });

  it("keeps a 1920x1080 image a sane page size", () => {
    expect(pxToPoints(1920)).toBe(1440);
    expect(pxToPoints(1080)).toBe(810);
  });

  it("handles zero", () => {
    expect(pxToPoints(0)).toBe(0);
  });
});

describe("encryptPdf", () => {
  it("protects a PDF with a user password and round-trips through decryptPdf", async () => {
    const plain = await makePdf([[400, 600]]);
    const locked = await encryptPdf(plain, {
      userPassword: "secret-user",
      ownerPassword: "secret-owner",
      permissions: {
        printing: "lowResolution",
        copying: false,
        modifying: false,
        annotating: false,
        fillingForms: false,
        contentAccessibility: true,
        documentAssembly: false,
      },
    });
    expect((await inspectPdf(locked)).isEncrypted).toBe(true);
    await expect(PDFDocument.load(locked)).rejects.toThrow();
    const unlocked = await decryptPdf(locked, "secret-user");
    expect(await widthsOf(unlocked.bytes)).toEqual([400]);
  });

  it("rejects encrypting when both passwords are empty", async () => {
    const plain = await makePdf([[100, 100]]);
    await expect(
      encryptPdf(plain, {
        permissions: {
          printing: "none",
          copying: false,
          modifying: false,
          annotating: false,
          fillingForms: false,
          contentAccessibility: false,
          documentAssembly: false,
        },
      }),
    ).rejects.toThrow();
  });
});

describe("metadata read & update", () => {
  it("reads, edits, clears fields, and strips XMP catalog stream", async () => {
    const doc = await PDFDocument.create();
    doc.addPage([200, 200]);
    doc.setTitle("Original Title");
    doc.setAuthor("Alice");
    const xmpStream = doc.context.flateStream("<x:xmpmeta/>");
    doc.catalog.set(PDFName.of("Metadata"), doc.context.register(xmpStream));
    const input = await doc.save();

    const initial = await readPdfMetadata(input);
    expect(initial.title).toBe("Original Title");
    expect(initial.author).toBe("Alice");
    expect(initial.hasXmpMetadata).toBe(true);

    const updated = await updatePdfMetadata(
      input,
      {
        title: "Updated Title",
        author: "",
        subject: "Quarterly Report",
        keywords: "q4, finance",
        creator: "Pocket DevTools",
        producer: "Custom Producer",
        creationDate: "2026-01-15T10:30",
        modificationDate: "",
      },
      { stripXmp: true },
    );

    const after = await readPdfMetadata(updated);
    expect(after.title).toBe("Updated Title");
    expect(after.author).toBe("");
    expect(after.subject).toBe("Quarterly Report");
    expect(after.keywords).toContain("q4");
    expect(after.hasXmpMetadata).toBe(false);
  });
});

describe("watermarkPdf and helpers", () => {
  it("parses hex colors and page ranges accurately", () => {
    expect(parseHexColor("#ff0000")).toEqual({ r: 1, g: 0, b: 0 });
    expect(parseHexColor("#0f0")).toEqual({ r: 0, g: 1, b: 0 });
    expect(parsePageRange("1-3, 5, 3", 6)).toEqual([1, 2, 3, 5]);
    expect(parsePageRange("", 3)).toEqual([1, 2, 3]);
  });

  it("watermarks selected pages without altering page count", async () => {
    const plain = await makePdf([[595, 842], [595, 842]]);
    const out = await watermarkPdf(plain, {
      text: "CONFIDENTIAL",
      pattern: "tiled",
      colorHex: "#dc2626",
      fontSize: 36,
      opacity: 0.3,
      rotationDeg: -45,
      fontFamily: "sans",
      bold: true,
      pageNumbers: [1],
    });
    expect(await widthsOf(out)).toEqual([595, 595]);
    expect(out.length).toBeGreaterThan(plain.length);
  });

  it("rejects empty watermark text", async () => {
    const plain = await makePdf([[200, 200]]);
    await expect(
      watermarkPdf(plain, {
        text: "   ",
        pattern: "center",
        colorHex: "#000000",
        fontSize: 24,
        opacity: 0.5,
        rotationDeg: 0,
        fontFamily: "sans",
        bold: false,
      }),
    ).rejects.toThrow();
  });
});

describe("signPdf", () => {
  const PNG_1X1_BASE64 =
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  const samplePng = Uint8Array.from(atob(PNG_1X1_BASE64), (c) => c.charCodeAt(0));

  it("embeds a PNG signature onto a PDF page", async () => {
    const plain = await makePdf([[595, 842]]);
    const signed = await signPdf(plain, [
      {
        pageNumber: 1,
        xPct: 0.5,
        yPct: 0.7,
        widthPct: 0.25,
        heightPct: 0.08,
        pngBytes: samplePng,
      },
    ]);
    expect(await widthsOf(signed)).toEqual([595]);
    expect(signed.length).toBeGreaterThan(plain.length);
  });

  it("throws if no placements are given", async () => {
    const plain = await makePdf([[595, 842]]);
    await expect(signPdf(plain, [])).rejects.toThrow();
  });
});

describe("inspectPdfFormFields and fillPdfForm", () => {
  const makeFillablePdf = async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([500, 700]);
    const form = doc.getForm();

    const nameField = form.createTextField("fullName");
    nameField.setText("");
    nameField.addToPage(page, { x: 50, y: 600, width: 200, height: 24 });

    const agreeBox = form.createCheckBox("agreeTerms");
    agreeBox.addToPage(page, { x: 50, y: 550, width: 18, height: 18 });

    const roleDropdown = form.createDropdown("role");
    roleDropdown.addOptions(["Developer", "Designer", "PM"]);
    roleDropdown.addToPage(page, { x: 50, y: 500, width: 160, height: 24 });

    return doc.save();
  };

  it("inspects form fields and widget bounding boxes", async () => {
    const pdf = await makeFillablePdf();
    const fields = await inspectPdfFormFields(pdf);
    expect(fields.map((f) => [f.name, f.type])).toEqual([
      ["fullName", "text"],
      ["agreeTerms", "checkbox"],
      ["role", "dropdown"],
    ]);
    expect(fields[0].widgets[0].pageNumber).toBe(1);
    expect(fields[0].widgets[0].widthPct).toBeCloseTo(200 / 500, 2);
  });

  it("fills and keeps editable when flatten is false", async () => {
    const pdf = await makeFillablePdf();
    const filled = await fillPdfForm(
      pdf,
      { fullName: "Ada Lovelace", agreeTerms: true, role: "Developer" },
      { flatten: false },
    );
    const fields = await inspectPdfFormFields(filled);
    expect(fields.find((f) => f.name === "fullName")?.value).toBe("Ada Lovelace");
    expect(fields.find((f) => f.name === "agreeTerms")?.value).toBe(true);
    expect(fields.find((f) => f.name === "role")?.value).toBe("Developer");
  });

  it("fills and locks (flattens) answers into static content when flatten is true", async () => {
    const pdf = await makeFillablePdf();
    const locked = await fillPdfForm(
      pdf,
      { fullName: "Grace Hopper", agreeTerms: true, role: "PM" },
      { flatten: true },
    );
    const reloaded = await PDFDocument.load(locked);
    expect(reloaded.getForm().getFields()).toHaveLength(0);
    expect(locked.length).toBeGreaterThan(pdf.length * 0.5);
  });
});
