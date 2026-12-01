export type CurrencyCode = "USD" | "INR" | "EUR" | "GBP" | "JPY" | "AUD" | "CAD";

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  label: string;
  decimals: number;
  locale: string;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  USD: { code: "USD", symbol: "$", label: "US Dollar ($)", decimals: 2, locale: "en-US" },
  INR: { code: "INR", symbol: "₹", label: "Indian Rupee (₹)", decimals: 2, locale: "en-IN" },
  EUR: { code: "EUR", symbol: "€", label: "Euro (€)", decimals: 2, locale: "en-IE" },
  GBP: { code: "GBP", symbol: "£", label: "British Pound (£)", decimals: 2, locale: "en-GB" },
  JPY: { code: "JPY", symbol: "¥", label: "Japanese Yen (¥)", decimals: 0, locale: "ja-JP" },
  AUD: { code: "AUD", symbol: "A$", label: "Australian Dollar (A$)", decimals: 2, locale: "en-AU" },
  CAD: { code: "CAD", symbol: "C$", label: "Canadian Dollar (C$)", decimals: 2, locale: "en-CA" },
};

export function formatCurrencyValue(amount: number, currency: CurrencyCode): string {
  const cfg = CURRENCIES[currency];
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat(cfg.locale, {
    style: "currency",
    currency: cfg.code,
    minimumFractionDigits: cfg.decimals,
    maximumFractionDigits: cfg.decimals,
  }).format(safe);
}

export type TaxMode = "percent" | "amount";
export type RoundUpMode = "none" | "nearest1" | "nearest5";

export interface EqualSplitInput {
  subtotal: number;
  taxMode: TaxMode;
  taxValue: number;
  tipPercent: number;
  tipOnTax: boolean;
  peopleCount: number;
  roundUpMode: RoundUpMode;
}

export interface EqualSplitResult {
  subtotal: number;
  taxAmount: number;
  tipAmount: number;
  grandTotal: number;
  perPersonExact: number;
  perPersonRounded: number;
  totalCollected: number;
  roundingSurplus: number;
  tipEffectivePercent: number;
}

export function calculateEqualSplit(input: EqualSplitInput): EqualSplitResult {
  const subtotal = Math.max(0, Number.isFinite(input.subtotal) ? input.subtotal : 0);
  const taxValue = Math.max(0, Number.isFinite(input.taxValue) ? input.taxValue : 0);
  const tipPercent = Math.max(0, Number.isFinite(input.tipPercent) ? input.tipPercent : 0);
  const peopleCount = Math.max(1, Math.floor(input.peopleCount || 1));

  const taxAmount =
    input.taxMode === "percent" ? (subtotal * taxValue) / 100 : taxValue;
  const tipBase = input.tipOnTax ? subtotal + taxAmount : subtotal;
  const tipAmount = (tipBase * tipPercent) / 100;
  const grandTotal = subtotal + taxAmount + tipAmount;
  const perPersonExact = grandTotal / peopleCount;

  let perPersonRounded = perPersonExact;
  if (input.roundUpMode === "nearest1") {
    perPersonRounded = Math.ceil(perPersonExact);
  } else if (input.roundUpMode === "nearest5") {
    perPersonRounded = Math.ceil(perPersonExact / 5) * 5;
  } else {
    perPersonRounded = Math.round(perPersonExact * 100) / 100;
  }

  const totalCollected = perPersonRounded * peopleCount;
  const roundingSurplus = Math.max(0, totalCollected - grandTotal);
  const tipEffectivePercent = subtotal > 0 ? (tipAmount / subtotal) * 100 : 0;

  return {
    subtotal,
    taxAmount,
    tipAmount,
    grandTotal,
    perPersonExact,
    perPersonRounded,
    totalCollected,
    roundingSurplus,
    tipEffectivePercent,
  };
}

export interface BillPerson {
  id: string;
  name: string;
  color: string;
}

export interface BillLineItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  assignedTo: string[];
}

export interface ItemizedSplitInput {
  people: BillPerson[];
  items: BillLineItem[];
  taxMode: TaxMode;
  taxValue: number;
  tipPercent: number;
  tipOnTax: boolean;
}

export interface PersonShareBreakdown {
  person: BillPerson;
  itemsSubtotal: number;
  taxShare: number;
  tipShare: number;
  totalOwed: number;
  itemCount: number;
}

export interface ItemizedSplitResult {
  subtotal: number;
  assignedSubtotal: number;
  unassignedSubtotal: number;
  taxAmount: number;
  tipAmount: number;
  grandTotal: number;
  shares: PersonShareBreakdown[];
}

export function calculateItemizedSplit(input: ItemizedSplitInput): ItemizedSplitResult {
  const validIds = new Set(input.people.map((person) => person.id));
  const perPersonSubtotal = new Map<string, number>();
  const perPersonItems = new Map<string, number>();
  input.people.forEach((person) => {
    perPersonSubtotal.set(person.id, 0);
    perPersonItems.set(person.id, 0);
  });

  let subtotal = 0;
  let assignedSubtotal = 0;
  let unassignedSubtotal = 0;

  for (const item of input.items) {
    const price = Math.max(0, Number.isFinite(item.price) ? item.price : 0);
    const qty = Math.max(0, Number.isFinite(item.quantity) ? item.quantity : 0);
    const lineTotal = price * qty;
    subtotal += lineTotal;

    const assignees = item.assignedTo.filter((id) => validIds.has(id));
    if (assignees.length === 0) {
      unassignedSubtotal += lineTotal;
      continue;
    }

    assignedSubtotal += lineTotal;
    const splitAmount = lineTotal / assignees.length;
    for (const id of assignees) {
      perPersonSubtotal.set(id, (perPersonSubtotal.get(id) ?? 0) + splitAmount);
      perPersonItems.set(id, (perPersonItems.get(id) ?? 0) + 1);
    }
  }

  const taxValue = Math.max(0, Number.isFinite(input.taxValue) ? input.taxValue : 0);
  const tipPercent = Math.max(0, Number.isFinite(input.tipPercent) ? input.tipPercent : 0);
  const taxAmount =
    input.taxMode === "percent" ? (subtotal * taxValue) / 100 : taxValue;
  const tipBase = input.tipOnTax ? subtotal + taxAmount : subtotal;
  const tipAmount = (tipBase * tipPercent) / 100;
  const grandTotal = subtotal + taxAmount + tipAmount;

  const distributionBase = assignedSubtotal > 0 ? assignedSubtotal : 0;

  const shares: PersonShareBreakdown[] = input.people.map((person) => {
    const itemsSubtotal = perPersonSubtotal.get(person.id) ?? 0;
    const ratio = distributionBase > 0 ? itemsSubtotal / distributionBase : 0;
    const taxShare = taxAmount * ratio;
    const tipShare = tipAmount * ratio;
    return {
      person,
      itemsSubtotal,
      taxShare,
      tipShare,
      totalOwed: itemsSubtotal + taxShare + tipShare,
      itemCount: perPersonItems.get(person.id) ?? 0,
    };
  });

  return {
    subtotal,
    assignedSubtotal,
    unassignedSubtotal,
    taxAmount,
    tipAmount,
    grandTotal,
    shares,
  };
}

export function formatBillShareSummary(
  title: string,
  currency: CurrencyCode,
  total: number,
  tax: number,
  tip: number,
  entries: Array<{ label: string; amount: number }>,
): string {
  const lines = [
    `${title.trim() || "Bill Split"} — Total: ${formatCurrencyValue(total, currency)}`,
    `Tax: ${formatCurrencyValue(tax, currency)} | Tip: ${formatCurrencyValue(tip, currency)}`,
    "",
    ...entries.map((entry) => `• ${entry.label}: ${formatCurrencyValue(entry.amount, currency)}`),
  ];
  return lines.join("\n");
}
