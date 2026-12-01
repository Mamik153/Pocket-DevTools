import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { play } from "cuelume";
import {
  Calculator,
  ChevronDown,
  ChevronUp,
  Download,
  Landmark,
  PiggyBank,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { ToolPageLayout } from "@/components/layout/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { MobileFullScreenDrawer } from "@/components/ui/mobile-drawer";
import { MobileOptionList, type MobileOptionItem } from "@/components/ui/mobile-option-list";
import { NumberInput } from "@/components/ui/number-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAnimatedNumber } from "@/hooks/useAnimatedNumber";
import { CURRENCIES, formatCurrencyValue, type CurrencyCode } from "@/lib/billSplitter";
import {
  calculateCompoundInterest,
  calculateLoanEmi,
  scheduleToCsv,
  type CompoundingFrequency,
  type ContributionFrequency,
} from "@/lib/loanCalculator";
import { downloadBlob } from "@/lib/pdf";
import { cn } from "@/lib/utils";

type CalcMode = "loan" | "compound";
type TenureUnit = "years" | "months";
type ScheduleView = "yearly" | "monthly";

const MOBILE_CALC_OPTIONS: readonly MobileOptionItem<CalcMode>[] = [
  {
    id: "loan",
    title: "Loan & EMI Calculator",
    description: "Estimate monthly payments, prepayment savings, donut breakdown & amortization schedule.",
    badge: "EMI",
    icon: Landmark,
    tone: "emerald",
  },
  {
    id: "compound",
    title: "Compound Interest & SIP",
    description: "Project long-term investment growth with recurring contributions and interactive charts.",
    badge: "Growth",
    icon: TrendingUp,
    tone: "blue",
  },
];

export function LoanCalculatorPage() {
  const prefersReducedMotion = useReducedMotion();
  const [mode, setMode] = useState<CalcMode>("loan");
  const [mobileOpenMode, setMobileOpenMode] = useState<CalcMode | null>(null);
  const [currency, setCurrency] = useState<CurrencyCode>("USD");

  // Chart animation keys — bump when switching tabs or opening mobile screen
  const [loanChartAnimKey, setLoanChartAnimKey] = useState(1);
  const [compoundChartAnimKey, setCompoundChartAnimKey] = useState(1);

  // Loan / EMI State
  const [principal, setPrincipal] = useState(250000);
  const [loanRate, setLoanRate] = useState(6.75);
  const [tenureValue, setTenureValue] = useState(20);
  const [tenureUnit, setTenureUnit] = useState<TenureUnit>("years");
  const [extraPrepayment, setExtraPrepayment] = useState(0);
  const [scheduleView, setScheduleView] = useState<ScheduleView>("yearly");
  const [showSchedule, setShowSchedule] = useState(true);

  // Compound Interest State
  const [initialDeposit, setInitialDeposit] = useState(10000);
  const [contribution, setContribution] = useState(500);
  const [contributionFreq, setContributionFreq] = useState<ContributionFrequency>("monthly");
  const [compoundRate, setCompoundRate] = useState(9);
  const [compoundYears, setCompoundYears] = useState(15);
  const [compoundingFreq, setCompoundingFreq] = useState<CompoundingFrequency>("monthly");
  const [hoveredYear, setHoveredYear] = useState<number | null>(null);

  const tenureMonths = tenureUnit === "years" ? tenureValue * 12 : tenureValue;

  const loanResult = useMemo(
    () =>
      calculateLoanEmi({
        principal,
        annualRatePercent: loanRate,
        tenureMonths,
        extraMonthlyPrepayment: extraPrepayment,
      }),
    [principal, loanRate, tenureMonths, extraPrepayment],
  );

  const compoundResult = useMemo(
    () =>
      calculateCompoundInterest({
        initialPrincipal: initialDeposit,
        periodicContribution: contribution,
        contributionFrequency: contributionFreq,
        annualRatePercent: compoundRate,
        years: compoundYears,
        compoundingFrequency: compoundingFreq,
      }),
    [initialDeposit, contribution, contributionFreq, compoundRate, compoundYears, compoundingFreq],
  );

  const activeMode = mobileOpenMode ?? mode;

  const animatedEmi = useAnimatedNumber(loanResult.monthlyEmi, {
    durationMs: 360,
    playCue: activeMode === "loan",
    cueThreshold: 1,
  });
  const animatedLoanTotal = useAnimatedNumber(loanResult.totalPayment, { durationMs: 360 });
  const animatedFutureValue = useAnimatedNumber(compoundResult.futureValue, {
    durationMs: 380,
    playCue: activeMode === "compound",
    cueThreshold: 5,
  });

  const switchMode = (next: CalcMode, forMobile = false) => {
    setMode(next);
    if (next === "loan") {
      setLoanChartAnimKey((k) => k + 1);
    } else {
      setCompoundChartAnimKey((k) => k + 1);
    }
    if (forMobile) {
      setMobileOpenMode(next);
    }
  };

  const handleTenureUnitChange = (unit: TenureUnit) => {
    if (unit === tenureUnit) return;
    setTenureUnit(unit);
    setTenureValue((v) =>
      unit === "months" ? Math.max(1, v * 12) : Math.max(1, Math.round(v / 12)),
    );
  };

  const applyLoanPreset = (p: number, r: number, y: number, extra = 0) => {
    setPrincipal(p);
    setLoanRate(r);
    setTenureUnit("years");
    setTenureValue(y);
    setExtraPrepayment(extra);
    setLoanChartAnimKey((k) => k + 1);
    play("select", { theme: "bubble" });
  };

  const applyCompoundPreset = (init: number, contrib: number, rate: number, yrs: number) => {
    setInitialDeposit(init);
    setContribution(contrib);
    setContributionFreq("monthly");
    setCompoundRate(rate);
    setCompoundYears(yrs);
    setHoveredYear(null);
    setCompoundChartAnimKey((k) => k + 1);
    play("select", { theme: "bubble" });
  };

  const exportScheduleCsv = (targetMode: CalcMode) => {
    if (targetMode === "loan") {
      const csv =
        scheduleView === "yearly"
          ? scheduleToCsv(
              ["Year", "Principal Paid", "Interest Paid", "Extra Prepayment", "Ending Balance"],
              loanResult.yearlySchedule.map((row) => [
                row.year,
                row.principalPaid.toFixed(2),
                row.interestPaid.toFixed(2),
                row.extraPaid.toFixed(2),
                row.endingBalance.toFixed(2),
              ]),
            )
          : scheduleToCsv(
              ["Month", "Payment", "Principal", "Interest", "Extra Prepayment", "Ending Balance"],
              loanResult.monthlySchedule.map((row) => [
                row.month,
                row.payment.toFixed(2),
                row.principalPaid.toFixed(2),
                row.interestPaid.toFixed(2),
                row.extraPaid.toFixed(2),
                row.endingBalance.toFixed(2),
              ]),
            );
      downloadBlob(
        new Blob([csv], { type: "text/csv;charset=utf-8" }),
        `loan-${scheduleView}-schedule.csv`,
      );
    } else {
      const csv = scheduleToCsv(
        [
          "Year",
          "Annual Contributions",
          "Annual Interest",
          "Total Invested",
          "Total Interest",
          "Ending Balance",
        ],
        compoundResult.yearlyBreakdown.map((row) => [
          row.year,
          row.contributions.toFixed(2),
          row.interestEarned.toFixed(2),
          row.totalPrincipalContributed.toFixed(2),
          row.totalInterestEarned.toFixed(2),
          row.endingBalance.toFixed(2),
        ]),
      );
      downloadBlob(
        new Blob([csv], { type: "text/csv;charset=utf-8" }),
        "compound-growth-schedule.csv",
      );
    }
    play("success", { emphasis: "subtle" });
  };

  // Donut SVG geometry for Loan principal vs interest
  const donutRadius = 56;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const principalArc = (loanResult.principalSharePercent / 100) * donutCircumference;

  // Compound growth chart active bar
  const maxBalance = Math.max(1, ...compoundResult.yearlyBreakdown.map((r) => r.endingBalance));
  const activeCompoundRow =
    hoveredYear !== null
      ? compoundResult.yearlyBreakdown.find((r) => r.year === hoveredYear)
      : compoundResult.yearlyBreakdown[compoundResult.yearlyBreakdown.length - 1];

  const renderLoanSection = () => (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Loan Inputs */}
        <Card className="border-border/80 bg-card/90 shadow-sm lg:col-span-6">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Calculator className="h-4 w-4 text-primary" /> Loan Parameters
              </CardTitle>
              <div className="flex flex-wrap gap-1.5" data-cuelume-theme="bubble">
                <button
                  type="button"
                  data-cuelume-select=""
                  onClick={() => applyLoanPreset(400000, 6.5, 30, 0)}
                  className="rounded-full border border-border/70 bg-secondary/40 px-2.5 py-1 text-[11px] font-medium hover:bg-secondary"
                >
                  Home
                </button>
                <button
                  type="button"
                  data-cuelume-select=""
                  onClick={() => applyLoanPreset(35000, 7.2, 5, 0)}
                  className="rounded-full border border-border/70 bg-secondary/40 px-2.5 py-1 text-[11px] font-medium hover:bg-secondary"
                >
                  Auto
                </button>
                <button
                  type="button"
                  data-cuelume-select=""
                  onClick={() => applyLoanPreset(15000, 11.5, 3, 0)}
                  className="rounded-full border border-border/70 bg-secondary/40 px-2.5 py-1 text-[11px] font-medium hover:bg-secondary"
                >
                  Personal
                </button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="loan-principal" className="font-medium">
                  Loan Amount
                </label>
                <span className="font-mono font-semibold text-primary">
                  {formatCurrencyValue(principal, currency)}
                </span>
              </div>
              <NumberInput
                id="loan-principal"
                min={0}
                value={principal}
                onValueChange={setPrincipal}
                className="h-11 rounded-xl font-mono text-base md:text-sm"
              />
              <input
                type="range"
                aria-label="Loan principal slider"
                min={1000}
                max={currency === "INR" ? 10000000 : 1500000}
                step={currency === "INR" ? 25000 : 5000}
                value={Math.min(principal, currency === "INR" ? 10000000 : 1500000)}
                onChange={(e) => setPrincipal(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-primary"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="loan-rate" className="font-medium">
                  Annual Interest Rate (%)
                </label>
                <span className="font-mono font-semibold text-primary">{loanRate}%</span>
              </div>
              <NumberInput
                id="loan-rate"
                min={0}
                max={40}
                value={loanRate}
                onValueChange={setLoanRate}
                className="h-11 rounded-xl font-mono text-base md:text-sm"
              />
              <input
                type="range"
                aria-label="Interest rate slider"
                min={0}
                max={24}
                step={0.1}
                value={Math.min(24, loanRate)}
                onChange={(e) => setLoanRate(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-primary"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-sm">
                <label htmlFor="loan-tenure" className="font-medium">
                  Loan Tenure
                </label>
                <Select
                  value={tenureUnit}
                  onValueChange={(v) => handleTenureUnitChange(v as TenureUnit)}
                >
                  <SelectTrigger aria-label="Tenure unit" className="h-9 w-28 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="years">Years</SelectItem>
                    <SelectItem value="months">Months</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <NumberInput
                id="loan-tenure"
                min={1}
                max={tenureUnit === "years" ? 40 : 480}
                allowDecimal={false}
                emptyValue={1}
                value={tenureValue}
                onValueChange={setTenureValue}
                className="h-11 rounded-xl font-mono text-base md:text-sm"
              />
              <input
                type="range"
                aria-label="Loan tenure slider"
                min={1}
                max={tenureUnit === "years" ? 40 : 360}
                step={1}
                value={Math.min(tenureUnit === "years" ? 40 : 360, tenureValue)}
                onChange={(e) => setTenureValue(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-primary"
              />
            </div>

            <div className="space-y-2 rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-3.5">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="extra-prepayment" className="flex items-center gap-1.5 font-medium">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                  Extra Monthly Prepayment
                </label>
                <span className="font-mono text-xs font-bold text-emerald-700">
                  +{formatCurrencyValue(extraPrepayment, currency)}/mo
                </span>
              </div>
              <NumberInput
                id="extra-prepayment"
                min={0}
                value={extraPrepayment}
                onValueChange={setExtraPrepayment}
                className="h-10 rounded-xl bg-background font-mono text-base md:text-sm"
              />
              <p className="text-[11px] text-muted-foreground">
                Optional extra principal paid monthly to pay off your loan earlier.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Loan Summary & Animated Donut Chart */}
        <Card className="border-border/80 bg-card/90 shadow-sm lg:col-span-6">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Monthly EMI &amp; Breakdown</CardTitle>
            <CardDescription>
              Total cost across {loanResult.actualMonths} monthly installments.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/10 via-card to-indigo-500/10 p-5 text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                Monthly Payment (EMI)
              </p>
              <p className="mt-1 text-3xl sm:text-4xl font-bold tracking-tight tabular-nums">
                {formatCurrencyValue(animatedEmi, currency)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                Total Repayment: {formatCurrencyValue(animatedLoanTotal, currency)}
              </p>
            </div>

            {loanResult.monthsSaved > 0 && (
              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 text-xs sm:text-sm text-emerald-900"
              >
                Prepaying saves{" "}
                <span className="font-bold">
                  {formatCurrencyValue(loanResult.interestSaved, currency)}
                </span>{" "}
                in interest and finishes{" "}
                <span className="font-bold">{loanResult.monthsSaved} months</span> early!
              </motion.div>
            )}

            {/* Animated Donut Visualization */}
            <div className="flex flex-col items-center gap-5 rounded-2xl border border-border/70 bg-secondary/20 p-4 sm:flex-row sm:justify-around">
              <div className="relative h-36 w-36 shrink-0">
                <svg key={loanChartAnimKey} viewBox="0 0 140 140" className="h-full w-full -rotate-90">
                  <motion.circle
                    cx="70"
                    cy="70"
                    r={donutRadius}
                    fill="none"
                    stroke="rgb(245 158 11 / 0.85)"
                    strokeWidth="16"
                    initial={prefersReducedMotion ? false : { pathLength: 0, opacity: 0.4 }}
                    animate={{ pathLength: 1, opacity: 1 }}
                    transition={{ duration: prefersReducedMotion ? 0 : 0.65, ease: [0.22, 1, 0.36, 1] }}
                  />
                  <motion.circle
                    cx="70"
                    cy="70"
                    r={donutRadius}
                    fill="none"
                    stroke="rgb(37 99 235)"
                    strokeWidth="16"
                    strokeLinecap="round"
                    initial={
                      prefersReducedMotion
                        ? false
                        : { strokeDasharray: `0 ${donutCircumference}` }
                    }
                    animate={{
                      strokeDasharray: `${principalArc} ${donutCircumference}`,
                    }}
                    transition={{
                      duration: prefersReducedMotion ? 0 : 0.72,
                      delay: prefersReducedMotion ? 0 : 0.08,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[10px] font-semibold uppercase text-muted-foreground">
                    Principal
                  </span>
                  <span className="text-base font-bold tabular-nums">
                    {loanResult.principalSharePercent.toFixed(0)}%
                  </span>
                </div>
              </div>

              <div className="w-full space-y-2.5 sm:max-w-[220px]">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
                    Principal
                  </span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatCurrencyValue(loanResult.principal, currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                    Total Interest
                  </span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatCurrencyValue(loanResult.totalInterest, currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-border pt-2 text-xs font-bold">
                  <span>Total Paid</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrencyValue(loanResult.totalPayment, currency)}
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Amortization Schedule */}
      <Card className="border-border/80 bg-card/90 shadow-sm">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Amortization Schedule</CardTitle>
            <CardDescription>
              Track how every payment chips away at principal vs interest.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={scheduleView}
              onValueChange={(v) => setScheduleView(v as ScheduleView)}
            >
              <SelectTrigger aria-label="Schedule grouping" className="h-9 w-28 rounded-xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="yearly">Yearly</SelectItem>
                <SelectItem value="monthly">Monthly</SelectItem>
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => exportScheduleCsv("loan")}
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowSchedule((s) => !s)}
            >
              {showSchedule ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              {showSchedule ? "Hide" : "Show"}
            </Button>
          </div>
        </CardHeader>
        {showSchedule && (
          <CardContent>
            <div className="max-h-96 overflow-auto rounded-xl border border-border/70">
              <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-secondary/90 text-muted-foreground backdrop-blur-sm">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold">
                      {scheduleView === "yearly" ? "Year" : "Month"}
                    </th>
                    <th className="px-3 py-2.5 text-right font-semibold">Principal</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Interest</th>
                    {extraPrepayment > 0 && (
                      <th className="px-3 py-2.5 text-right font-semibold">Extra</th>
                    )}
                    <th className="px-3 py-2.5 text-right font-semibold">Remaining Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50 font-mono tabular-nums">
                  {scheduleView === "yearly"
                    ? loanResult.yearlySchedule.map((row) => (
                        <tr key={row.year} className="hover:bg-secondary/25">
                          <td className="px-3 py-2 font-sans font-semibold">Year {row.year}</td>
                          <td className="px-3 py-2 text-right text-blue-600">
                            {formatCurrencyValue(row.principalPaid, currency)}
                          </td>
                          <td className="px-3 py-2 text-right text-amber-600">
                            {formatCurrencyValue(row.interestPaid, currency)}
                          </td>
                          {extraPrepayment > 0 && (
                            <td className="px-3 py-2 text-right text-emerald-600">
                              {formatCurrencyValue(row.extraPaid, currency)}
                            </td>
                          )}
                          <td className="px-3 py-2 text-right font-semibold">
                            {formatCurrencyValue(row.endingBalance, currency)}
                          </td>
                        </tr>
                      ))
                    : loanResult.monthlySchedule.map((row) => (
                        <tr key={row.month} className="hover:bg-secondary/25">
                          <td className="px-3 py-2 font-sans font-medium">Month {row.month}</td>
                          <td className="px-3 py-2 text-right text-blue-600">
                            {formatCurrencyValue(row.principalPaid, currency)}
                          </td>
                          <td className="px-3 py-2 text-right text-amber-600">
                            {formatCurrencyValue(row.interestPaid, currency)}
                          </td>
                          {extraPrepayment > 0 && (
                            <td className="px-3 py-2 text-right text-emerald-600">
                              {formatCurrencyValue(row.extraPaid, currency)}
                            </td>
                          )}
                          <td className="px-3 py-2 text-right font-semibold">
                            {formatCurrencyValue(row.endingBalance, currency)}
                          </td>
                        </tr>
                      ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        )}
      </Card>
    </div>
  );

  const renderCompoundSection = () => (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Compound Inputs */}
        <Card className="border-border/80 bg-card/90 shadow-sm lg:col-span-5">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <PiggyBank className="h-4 w-4 text-primary" /> Investment Plan
              </CardTitle>
              <div className="flex gap-1.5" data-cuelume-theme="bubble">
                <button
                  type="button"
                  data-cuelume-select=""
                  onClick={() => applyCompoundPreset(10000, 500, 9, 15)}
                  className="rounded-full border border-border/70 bg-secondary/40 px-2.5 py-1 text-[11px] font-medium hover:bg-secondary"
                >
                  Index Fund
                </button>
                <button
                  type="button"
                  data-cuelume-select=""
                  onClick={() => applyCompoundPreset(25000, 1000, 11, 20)}
                  className="rounded-full border border-border/70 bg-secondary/40 px-2.5 py-1 text-[11px] font-medium hover:bg-secondary"
                >
                  Wealth 20Y
                </button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="compound-initial" className="text-sm font-medium">
                Initial Deposit ({CURRENCIES[currency].symbol})
              </label>
              <NumberInput
                id="compound-initial"
                min={0}
                value={initialDeposit}
                onValueChange={setInitialDeposit}
                className="h-11 rounded-xl font-mono text-base md:text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="compound-contrib" className="text-sm font-medium">
                  Regular Contribution
                </label>
                <Select
                  value={contributionFreq}
                  onValueChange={(v) => setContributionFreq(v as ContributionFrequency)}
                >
                  <SelectTrigger aria-label="Contribution frequency" className="h-9 w-28 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="yearly">Yearly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <NumberInput
                id="compound-contrib"
                min={0}
                value={contribution}
                onValueChange={setContribution}
                className="h-11 rounded-xl font-mono text-base md:text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="compound-rate" className="font-medium">
                  Expected Annual Return (%)
                </label>
                <span className="font-mono font-semibold text-primary">{compoundRate}%</span>
              </div>
              <input
                id="compound-rate"
                type="range"
                min={0}
                max={25}
                step={0.5}
                value={compoundRate}
                onChange={(e) => setCompoundRate(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-primary"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="compound-years" className="font-medium">
                  Time Horizon
                </label>
                <span className="font-mono font-semibold text-primary">{compoundYears} years</span>
              </div>
              <input
                id="compound-years"
                type="range"
                min={1}
                max={45}
                step={1}
                value={compoundYears}
                onChange={(e) => {
                  setCompoundYears(Number(e.target.value));
                  setHoveredYear(null);
                }}
                className="h-2 w-full cursor-pointer accent-primary"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium">Compounding Frequency</label>
              <Select
                value={compoundingFreq}
                onValueChange={(v) => setCompoundingFreq(v as CompoundingFrequency)}
              >
                <SelectTrigger aria-label="Compounding frequency" className="h-10 rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Daily (365/yr)</SelectItem>
                  <SelectItem value="monthly">Monthly (12/yr)</SelectItem>
                  <SelectItem value="quarterly">Quarterly (4/yr)</SelectItem>
                  <SelectItem value="semiannual">Semi-Annually (2/yr)</SelectItem>
                  <SelectItem value="annual">Annually (1/yr)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Growth Chart & Summary with Staggered Bar Rise Animation */}
        <Card className="border-border/80 bg-card/90 shadow-sm lg:col-span-7">
          <CardHeader className="flex-row items-center justify-between gap-2 pb-3">
            <div>
              <CardTitle className="text-base">Projected Future Value</CardTitle>
              <CardDescription>
                Tap or hover any year bar to inspect your compounding curve.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => exportScheduleCsv("compound")}
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </Button>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-primary/20 bg-primary/10 p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                  Future Balance
                </p>
                <p className="mt-1 text-xl font-bold tabular-nums">
                  {formatCurrencyValue(animatedFutureValue, currency)}
                </p>
              </div>
              <div className="rounded-2xl border border-border/70 bg-secondary/25 p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Total Invested
                </p>
                <p className="mt-1 text-xl font-bold tabular-nums">
                  {formatCurrencyValue(compoundResult.totalInvested, currency)}
                </p>
              </div>
              <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                  Interest Earned
                </p>
                <p className="mt-1 text-xl font-bold text-emerald-700 tabular-nums">
                  {formatCurrencyValue(compoundResult.totalInterest, currency)}
                </p>
              </div>
            </div>

            {/* Interactive Stagger-Animated Stacked Bar Chart */}
            <div className="space-y-3 rounded-2xl border border-border/70 bg-secondary/15 p-4">
              {activeCompoundRow && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-card px-3 py-2 text-xs">
                  <span className="font-bold text-foreground">
                    Year {activeCompoundRow.year}
                  </span>
                  <div className="flex flex-wrap gap-3 font-mono tabular-nums">
                    <span className="text-blue-600">
                      Invested:{" "}
                      {formatCurrencyValue(activeCompoundRow.totalPrincipalContributed, currency)}
                    </span>
                    <span className="text-emerald-600">
                      Interest:{" "}
                      {formatCurrencyValue(activeCompoundRow.totalInterestEarned, currency)}
                    </span>
                    <span className="font-bold text-foreground">
                      Total: {formatCurrencyValue(activeCompoundRow.endingBalance, currency)}
                    </span>
                  </div>
                </div>
              )}

              <div
                key={compoundChartAnimKey}
                className="flex h-48 items-end gap-1 pt-2 overflow-hidden"
              >
                {compoundResult.yearlyBreakdown.map((row, idx) => {
                  const principalH = (row.totalPrincipalContributed / maxBalance) * 100;
                  const interestH = (row.totalInterestEarned / maxBalance) * 100;
                  const isSelected = activeCompoundRow?.year === row.year;
                  const staggerDelay = prefersReducedMotion
                    ? 0
                    : Math.min(idx * 0.028, 0.55);

                  return (
                    <motion.button
                      key={row.year}
                      type="button"
                      aria-label={`Year ${row.year}: ${formatCurrencyValue(row.endingBalance, currency)}`}
                      onMouseEnter={() => setHoveredYear(row.year)}
                      onClick={() => {
                        setHoveredYear(row.year);
                        play("select", { emphasis: "subtle", volume: 0.3 });
                      }}
                      initial={prefersReducedMotion ? false : { scaleY: 0, opacity: 0.35 }}
                      animate={{ scaleY: 1, opacity: hoveredYear !== null && !isSelected ? 0.58 : 1 }}
                      whileTap={prefersReducedMotion ? undefined : { scaleY: 0.96 }}
                      transition={{
                        scaleY: {
                          duration: prefersReducedMotion ? 0 : 0.48,
                          delay: staggerDelay,
                          ease: [0.22, 1, 0.36, 1],
                        },
                        opacity: {
                          duration: prefersReducedMotion ? 0 : 0.25,
                          delay: staggerDelay * 0.6,
                        },
                      }}
                      style={{ transformOrigin: "bottom" }}
                      className="group flex h-full flex-1 flex-col justify-end rounded-t-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <div
                        className="w-full rounded-t-sm bg-emerald-500 transition-[height] duration-300"
                        style={{ height: `${Math.max(1, interestH)}%` }}
                      />
                      <div
                        className="w-full bg-blue-600 transition-[height] duration-300"
                        style={{ height: `${Math.max(1, principalH)}%` }}
                      />
                    </motion.button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>Year 1</span>
                <div className="flex items-center gap-4">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-blue-600" />
                    Principal + Deposits
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                    Compound Interest
                  </span>
                </div>
                <span>Year {compoundYears}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );

  return (
    <ToolPageLayout
      title="Loan, EMI & Compound Interest"
      description="Estimate monthly loan payments, prepayment savings, and long-term compound growth interactively."
      shouldScroll
      className="max-w-6xl mx-auto w-full"
    >
      <div className="space-y-5">
        {/* Mobile: Options-First List -> Opens Selected Calculator in Full Screen */}
        <div className="md:hidden space-y-4">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-border/75 bg-card/90 px-3.5 py-2.5">
            <span className="text-xs font-semibold text-muted-foreground">Display Currency</span>
            <Select value={currency} onValueChange={(v) => setCurrency(v as CurrencyCode)}>
              <SelectTrigger aria-label="Currency mobile" className="h-9 w-36 rounded-xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.values(CURRENCIES).map((c) => (
                  <SelectItem key={c.code} value={c.code}>
                    {c.code} ({c.symbol})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <MobileOptionList
            heading="Choose a Calculator"
            options={MOBILE_CALC_OPTIONS}
            onSelect={(id) => switchMode(id, true)}
          />
        </div>

        {/* Desktop: Animated Mode Tabs + Currency Picker */}
        <div className="hidden md:flex flex-row items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Calculator mode"
            className="inline-grid grid-cols-2 rounded-2xl border border-border/80 bg-card/85 p-1 shadow-xs"
            data-cuelume-theme="bubble"
          >
            {(
              [
                { id: "loan", label: "Loan & EMI", icon: Landmark },
                { id: "compound", label: "Compound Interest", icon: TrendingUp },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-cuelume-select=""
                  onClick={() => switchMode(tab.id)}
                  className={cn(
                    "relative inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors",
                    active ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="loan-calc-mode-pill"
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 380, damping: 30 }
                      }
                      className="absolute inset-0 rounded-xl bg-primary shadow-xs"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1.5">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>

          <Select value={currency} onValueChange={(v) => setCurrency(v as CurrencyCode)}>
            <SelectTrigger aria-label="Currency" className="h-10 w-48 rounded-xl bg-card/85">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.values(CURRENCIES).map((c) => (
                <SelectItem key={c.code} value={c.code}>
                  {c.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Desktop Content */}
        <div className="hidden md:block">
          {mode === "loan" ? renderLoanSection() : renderCompoundSection()}
        </div>
      </div>

      {/* Mobile Full-Screen Section Drawer */}
      <MobileFullScreenDrawer
        open={mobileOpenMode !== null}
        onClose={() => {
          setMobileOpenMode(null);
          play("navigate", { direction: "back", emphasis: "subtle" });
        }}
        title={mobileOpenMode === "loan" ? "Loan & EMI" : "Compound Interest"}
        backLabel="Calculators"
        rightAction={
          <Select value={currency} onValueChange={(v) => setCurrency(v as CurrencyCode)}>
            <SelectTrigger aria-label="Currency drawer" className="h-8 w-24 rounded-full text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.values(CURRENCIES).map((c) => (
                <SelectItem key={c.code} value={c.code}>
                  {c.code}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      >
        {mobileOpenMode === "loan" ? renderLoanSection() : renderCompoundSection()}
      </MobileFullScreenDrawer>
    </ToolPageLayout>
  );
}
