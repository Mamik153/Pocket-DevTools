import { describe, expect, it } from "vitest";
import {
  calculateInvoiceTotals,
  calculateReceiptTotals,
  createSampleInvoice,
  createSampleReceipt,
  createSampleResume,
  parseSkillTags,
} from "./documentBuilder";

describe("documentBuilder", () => {
  it("calculates invoice subtotal, discount, tax, shipping, and grand total", () => {
    const invoice = createSampleInvoice();
    invoice.items = [
      { id: "1", description: "Design", quantity: 2, rate: 500 },
      { id: "2", description: "Dev", quantity: 1, rate: 1000 },
    ];
    invoice.discountPercent = 10; // -200 => 1800
    invoice.taxPercent = 10; // +180 => 1980
    invoice.shipping = 20; // +20 => 2000

    const totals = calculateInvoiceTotals(invoice);
    expect(totals.subtotal).toBe(2000);
    expect(totals.discountAmount).toBe(200);
    expect(totals.taxableAmount).toBe(1800);
    expect(totals.taxAmount).toBe(180);
    expect(totals.grandTotal).toBe(2000);
  });

  it("calculates receipt subtotal, tax, tip, and grand total", () => {
    const receipt = createSampleReceipt();
    receipt.items = [
      { id: "1", name: "Coffee", quantity: 2, unitPrice: 5 },
      { id: "2", name: "Cake", quantity: 1, unitPrice: 10 },
    ];
    receipt.taxPercent = 10;
    receipt.tipAmount = 3;

    const totals = calculateReceiptTotals(receipt);
    expect(totals.subtotal).toBe(20);
    expect(totals.taxAmount).toBe(2);
    expect(totals.tipAmount).toBe(3);
    expect(totals.grandTotal).toBe(25);
  });

  it("parses resume skill tags and creates valid sample templates", () => {
    const resume = createSampleResume();
    const tags = parseSkillTags("TypeScript, React\n Tailwind CSS , ");
    expect(tags).toEqual(["TypeScript", "React", "Tailwind CSS"]);
    expect(resume.experiences.length).toBeGreaterThan(0);
    expect(resume.education.length).toBeGreaterThan(0);
  });
});
