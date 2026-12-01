export interface LoanInput {
  principal: number;
  annualRatePercent: number;
  tenureMonths: number;
  extraMonthlyPrepayment?: number;
}

export interface MonthlyAmortizationRow {
  month: number;
  payment: number;
  principalPaid: number;
  interestPaid: number;
  extraPaid: number;
  endingBalance: number;
}

export interface YearlyAmortizationRow {
  year: number;
  principalPaid: number;
  interestPaid: number;
  extraPaid: number;
  endingBalance: number;
  cumulativeInterest: number;
}

export interface LoanResult {
  principal: number;
  monthlyEmi: number;
  baseTotalInterest: number;
  baseTotalPayment: number;
  actualMonths: number;
  monthsSaved: number;
  totalInterest: number;
  interestSaved: number;
  totalPayment: number;
  principalSharePercent: number;
  interestSharePercent: number;
  monthlySchedule: MonthlyAmortizationRow[];
  yearlySchedule: YearlyAmortizationRow[];
}

export function calculateLoanEmi(input: LoanInput): LoanResult {
  const principal = Math.max(0, Number.isFinite(input.principal) ? input.principal : 0);
  const annualRate = Math.max(0, Number.isFinite(input.annualRatePercent) ? input.annualRatePercent : 0);
  const tenureMonths = Math.max(1, Math.min(600, Math.round(input.tenureMonths || 1)));
  const extraPrepayment = Math.max(
    0,
    Number.isFinite(input.extraMonthlyPrepayment ?? 0) ? (input.extraMonthlyPrepayment ?? 0) : 0,
  );

  if (principal === 0) {
    return {
      principal: 0,
      monthlyEmi: 0,
      baseTotalInterest: 0,
      baseTotalPayment: 0,
      actualMonths: 0,
      monthsSaved: 0,
      totalInterest: 0,
      interestSaved: 0,
      totalPayment: 0,
      principalSharePercent: 100,
      interestSharePercent: 0,
      monthlySchedule: [],
      yearlySchedule: [],
    };
  }

  const monthlyRate = annualRate / 12 / 100;
  let monthlyEmi = 0;

  if (monthlyRate === 0) {
    monthlyEmi = principal / tenureMonths;
  } else {
    const factor = Math.pow(1 + monthlyRate, tenureMonths);
    monthlyEmi = (principal * monthlyRate * factor) / (factor - 1);
  }

  const baseTotalPayment = monthlyEmi * tenureMonths;
  const baseTotalInterest = Math.max(0, baseTotalPayment - principal);

  const monthlySchedule: MonthlyAmortizationRow[] = [];
  let balance = principal;
  let totalInterest = 0;
  let totalPayment = 0;

  for (let month = 1; month <= tenureMonths && balance > 0.005; month += 1) {
    const interestPaid = balance * monthlyRate;
    let scheduledPrincipal = monthlyEmi - interestPaid;
    if (scheduledPrincipal > balance) {
      scheduledPrincipal = balance;
    }
    const remainingAfterScheduled = Math.max(0, balance - scheduledPrincipal);
    const extraPaid = Math.min(extraPrepayment, remainingAfterScheduled);
    const endingBalance = Math.max(0, remainingAfterScheduled - extraPaid);
    const actualPayment = scheduledPrincipal + interestPaid + extraPaid;

    balance = endingBalance;
    totalInterest += interestPaid;
    totalPayment += actualPayment;

    monthlySchedule.push({
      month,
      payment: actualPayment,
      principalPaid: scheduledPrincipal,
      interestPaid,
      extraPaid,
      endingBalance,
    });
  }

  const yearlySchedule: YearlyAmortizationRow[] = [];
  let cumulativeInterest = 0;
  for (let idx = 0; idx < monthlySchedule.length; idx += 12) {
    const slice = monthlySchedule.slice(idx, idx + 12);
    const yearNumber = Math.floor(idx / 12) + 1;
    const principalPaid = slice.reduce((sum, row) => sum + row.principalPaid, 0);
    const interestPaid = slice.reduce((sum, row) => sum + row.interestPaid, 0);
    const extraPaid = slice.reduce((sum, row) => sum + row.extraPaid, 0);
    cumulativeInterest += interestPaid;
    yearlySchedule.push({
      year: yearNumber,
      principalPaid,
      interestPaid,
      extraPaid,
      endingBalance: slice[slice.length - 1]?.endingBalance ?? 0,
      cumulativeInterest,
    });
  }

  const actualMonths = monthlySchedule.length;
  const monthsSaved = Math.max(0, tenureMonths - actualMonths);
  const interestSaved = Math.max(0, baseTotalInterest - totalInterest);
  const totalOutflow = principal + totalInterest;
  const principalSharePercent = totalOutflow > 0 ? (principal / totalOutflow) * 100 : 100;
  const interestSharePercent = Math.max(0, 100 - principalSharePercent);

  return {
    principal,
    monthlyEmi,
    baseTotalInterest,
    baseTotalPayment,
    actualMonths,
    monthsSaved,
    totalInterest,
    interestSaved,
    totalPayment,
    principalSharePercent,
    interestSharePercent,
    monthlySchedule,
    yearlySchedule,
  };
}

export type CompoundingFrequency = "daily" | "monthly" | "quarterly" | "semiannual" | "annual";
export type ContributionFrequency = "monthly" | "yearly";

export interface CompoundInterestInput {
  initialPrincipal: number;
  periodicContribution: number;
  contributionFrequency: ContributionFrequency;
  annualRatePercent: number;
  years: number;
  compoundingFrequency: CompoundingFrequency;
}

export interface CompoundYearlyRow {
  year: number;
  contributions: number;
  interestEarned: number;
  totalPrincipalContributed: number;
  totalInterestEarned: number;
  endingBalance: number;
}

export interface CompoundInterestResult {
  futureValue: number;
  initialPrincipal: number;
  totalContributions: number;
  totalInvested: number;
  totalInterest: number;
  effectiveAnnualRatePercent: number;
  growthMultiplier: number;
  yearlyBreakdown: CompoundYearlyRow[];
}

const COMPOUND_PERIODS_PER_YEAR: Record<CompoundingFrequency, number> = {
  daily: 365,
  monthly: 12,
  quarterly: 4,
  semiannual: 2,
  annual: 1,
};

export function calculateCompoundInterest(
  input: CompoundInterestInput,
): CompoundInterestResult {
  const initialPrincipal = Math.max(0, Number.isFinite(input.initialPrincipal) ? input.initialPrincipal : 0);
  const periodicContribution = Math.max(
    0,
    Number.isFinite(input.periodicContribution) ? input.periodicContribution : 0,
  );
  const annualRate = Math.max(0, Number.isFinite(input.annualRatePercent) ? input.annualRatePercent : 0) / 100;
  const years = Math.max(1, Math.min(60, Math.round(input.years || 1)));
  const n = COMPOUND_PERIODS_PER_YEAR[input.compoundingFrequency];

  // Effective monthly compounding factor matching the chosen compounding frequency
  const effectiveAnnualRate = Math.pow(1 + annualRate / n, n) - 1;
  const monthlyEquivalentRate = Math.pow(1 + effectiveAnnualRate, 1 / 12) - 1;

  let balance = initialPrincipal;
  let totalContributions = 0;
  let totalInterestEarned = 0;
  const yearlyBreakdown: CompoundYearlyRow[] = [];

  for (let year = 1; year <= years; year += 1) {
    let yearContrib = 0;
    let yearInterest = 0;

    for (let month = 1; month <= 12; month += 1) {
      let monthContrib = 0;
      if (input.contributionFrequency === "monthly") {
        monthContrib = periodicContribution;
      } else if (month === 1) {
        monthContrib = periodicContribution;
      }

      // End-of-month interest after contribution? Standard SIP/investment calculators either
      // apply contribution at start of period or end. Applying monthly contribution at start of month
      // when yearly/monthly matches standard "deposit at beginning of period" or end.
      // Let's apply interest to existing balance, then add contribution (ordinary annuity),
      // which matches standard bank/EMI/compound calculators cleanly.
      const interest = balance * monthlyEquivalentRate;
      balance += interest + monthContrib;
      yearInterest += interest;
      yearContrib += monthContrib;
    }

    totalContributions += yearContrib;
    totalInterestEarned += yearInterest;

    yearlyBreakdown.push({
      year,
      contributions: yearContrib,
      interestEarned: yearInterest,
      totalPrincipalContributed: initialPrincipal + totalContributions,
      totalInterestEarned,
      endingBalance: balance,
    });
  }

  const totalInvested = initialPrincipal + totalContributions;
  const growthMultiplier = totalInvested > 0 ? balance / totalInvested : 0;

  return {
    futureValue: balance,
    initialPrincipal,
    totalContributions,
    totalInvested,
    totalInterest: totalInterestEarned,
    effectiveAnnualRatePercent: effectiveAnnualRate * 100,
    growthMultiplier,
    yearlyBreakdown,
  };
}

export function scheduleToCsv(
  headers: string[],
  rows: Array<Array<string | number>>,
): string {
  const escapeCell = (cell: string | number) => {
    const str = String(cell);
    if (/[,"\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  return [
    headers.map(escapeCell).join(","),
    ...rows.map((row) => row.map(escapeCell).join(",")),
  ].join("\n");
}
