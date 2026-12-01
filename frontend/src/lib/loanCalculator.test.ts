import { describe, expect, it } from "vitest";
import {
  calculateCompoundInterest,
  calculateLoanEmi,
  scheduleToCsv,
} from "./loanCalculator";

describe("loanCalculator", () => {
  it("calculates standard monthly EMI and total interest accurately", () => {
    // 100,000 at 12% p.a. for 12 months => r = 0.01 => EMI ≈ 8884.88
    const result = calculateLoanEmi({
      principal: 100000,
      annualRatePercent: 12,
      tenureMonths: 12,
    });

    expect(result.monthlyEmi).toBeCloseTo(8884.88, 2);
    expect(result.actualMonths).toBe(12);
    expect(result.monthsSaved).toBe(0);
    expect(result.totalInterest).toBeCloseTo(6618.55, 1);
    expect(result.yearlySchedule).toHaveLength(1);
    expect(result.monthlySchedule[11].endingBalance).toBeCloseTo(0, 2);
  });

  it("handles 0% interest rate without division by zero", () => {
    const result = calculateLoanEmi({
      principal: 12000,
      annualRatePercent: 0,
      tenureMonths: 12,
    });

    expect(result.monthlyEmi).toBeCloseTo(1000, 4);
    expect(result.totalInterest).toBe(0);
    expect(result.interestSharePercent).toBe(0);
  });

  it("reduces tenure and interest when extra monthly prepayment is added", () => {
    const result = calculateLoanEmi({
      principal: 500000,
      annualRatePercent: 9,
      tenureMonths: 120,
      extraMonthlyPrepayment: 2000,
    });

    expect(result.monthsSaved).toBeGreaterThan(20);
    expect(result.interestSaved).toBeGreaterThan(50000);
    expect(result.actualMonths).toBeLessThan(120);
  });

  it("calculates compound interest with annual compounding and no recurring contribution", () => {
    // 1000 at 10% compounded annually for 3 years = 1331
    const result = calculateCompoundInterest({
      initialPrincipal: 1000,
      periodicContribution: 0,
      contributionFrequency: "monthly",
      annualRatePercent: 10,
      years: 3,
      compoundingFrequency: "annual",
    });

    expect(result.futureValue).toBeCloseTo(1331, 2);
    expect(result.totalInterest).toBeCloseTo(331, 2);
    expect(result.growthMultiplier).toBeCloseTo(1.331, 3);
    expect(result.yearlyBreakdown).toHaveLength(3);
  });

  it("calculates compound interest with monthly contributions", () => {
    const result = calculateCompoundInterest({
      initialPrincipal: 10000,
      periodicContribution: 500,
      contributionFrequency: "monthly",
      annualRatePercent: 8,
      years: 10,
      compoundingFrequency: "monthly",
    });

    expect(result.totalContributions).toBe(60000);
    expect(result.totalInvested).toBe(70000);
    expect(result.futureValue).toBeGreaterThan(100000);
  });

  it("exports schedule rows to properly escaped CSV", () => {
    const csv = scheduleToCsv(["Year", "Note"], [[1, 'Paid "on time"']]);
    expect(csv).toBe('Year,Note\n1,"Paid ""on time"""');
  });
});
