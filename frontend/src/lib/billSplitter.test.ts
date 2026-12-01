import { describe, expect, it } from "vitest";
import {
  calculateEqualSplit,
  calculateItemizedSplit,
  formatBillShareSummary,
  formatCurrencyValue,
} from "./billSplitter";

describe("billSplitter", () => {
  it("computes equal split with percentage tax, pre-tax tip, and no rounding", () => {
    const result = calculateEqualSplit({
      subtotal: 100,
      taxMode: "percent",
      taxValue: 10,
      tipPercent: 20,
      tipOnTax: false,
      peopleCount: 4,
      roundUpMode: "none",
    });

    expect(result.taxAmount).toBeCloseTo(10, 4);
    expect(result.tipAmount).toBeCloseTo(20, 4);
    expect(result.grandTotal).toBeCloseTo(130, 4);
    expect(result.perPersonExact).toBeCloseTo(32.5, 4);
    expect(result.perPersonRounded).toBeCloseTo(32.5, 4);
    expect(result.roundingSurplus).toBeCloseTo(0, 4);
  });

  it("computes post-tax tip and nearest-5 rounding surplus", () => {
    const result = calculateEqualSplit({
      subtotal: 100,
      taxMode: "amount",
      taxValue: 10,
      tipPercent: 10,
      tipOnTax: true,
      peopleCount: 3,
      roundUpMode: "nearest5",
    });

    // tip = 10% of 110 = 11 => total = 121 => exact 40.333 => rounded up to 45 => 135 total => surplus 14
    expect(result.tipAmount).toBeCloseTo(11, 4);
    expect(result.grandTotal).toBeCloseTo(121, 4);
    expect(result.perPersonRounded).toBe(45);
    expect(result.totalCollected).toBe(135);
    expect(result.roundingSurplus).toBeCloseTo(14, 4);
  });

  it("splits shared itemized items and proportionally allocates tax and tip", () => {
    const alice = { id: "a", name: "Alice", color: "#3b82f6" };
    const bob = { id: "b", name: "Bob", color: "#8b5cf6" };

    const result = calculateItemizedSplit({
      people: [alice, bob],
      items: [
        { id: "1", name: "Pizza", price: 20, quantity: 1, assignedTo: ["a", "b"] },
        { id: "2", name: "Pasta", price: 30, quantity: 1, assignedTo: ["a"] },
        { id: "3", name: "Unassigned Soda", price: 10, quantity: 1, assignedTo: [] },
      ],
      taxMode: "percent",
      taxValue: 10,
      tipPercent: 20,
      tipOnTax: false,
    });

    // Subtotal = 60, assigned = 50 (Alice 40, Bob 10 => 80% / 20%)
    expect(result.subtotal).toBe(60);
    expect(result.assignedSubtotal).toBe(50);
    expect(result.unassignedSubtotal).toBe(10);
    expect(result.taxAmount).toBeCloseTo(6, 4);
    expect(result.tipAmount).toBeCloseTo(12, 4);

    const aliceShare = result.shares.find((s) => s.person.id === "a")!;
    const bobShare = result.shares.find((s) => s.person.id === "b")!;

    expect(aliceShare.itemsSubtotal).toBeCloseTo(40, 4);
    expect(aliceShare.taxShare).toBeCloseTo(4.8, 4);
    expect(aliceShare.tipShare).toBeCloseTo(9.6, 4);
    expect(aliceShare.totalOwed).toBeCloseTo(54.4, 4);

    expect(bobShare.itemsSubtotal).toBeCloseTo(10, 4);
    expect(bobShare.totalOwed).toBeCloseTo(13.6, 4);
  });

  it("formats currency and share summary cleanly", () => {
    expect(formatCurrencyValue(1250.5, "USD")).toBe("$1,250.50");
    expect(formatCurrencyValue(1250, "JPY")).toMatch(/^[¥￥]1,250$/);

    const summary = formatBillShareSummary("Team Lunch", "USD", 90, 8, 12, [
      { label: "Alice", amount: 45 },
      { label: "Bob", amount: 45 },
    ]);
    expect(summary).toContain("Team Lunch — Total: $90.00");
    expect(summary).toContain("• Alice: $45.00");
  });
});
