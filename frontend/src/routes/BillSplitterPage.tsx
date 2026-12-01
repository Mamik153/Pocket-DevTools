import { useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { play } from "cuelume";
import {
  Check,
  Copy,
  Minus,
  Plus,
  Receipt,
  RotateCcw,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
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
import { Switch } from "@/components/ui/switch";
import { useAnimatedNumber } from "@/hooks/useAnimatedNumber";
import {
  calculateEqualSplit,
  calculateItemizedSplit,
  CURRENCIES,
  formatBillShareSummary,
  formatCurrencyValue,
  type BillLineItem,
  type BillPerson,
  type CurrencyCode,
  type RoundUpMode,
  type TaxMode,
} from "@/lib/billSplitter";
import { cn } from "@/lib/utils";

type SplitMode = "equal" | "itemized";

const TIP_PRESETS = [0, 10, 15, 18, 20, 25] as const;
const PERSON_COLORS = [
  "bg-blue-500",
  "bg-violet-500",
  "bg-emerald-500",
  "bg-amber-500",
  "bg-rose-500",
  "bg-cyan-500",
  "bg-indigo-500",
  "bg-pink-500",
];

const INITIAL_PEOPLE: BillPerson[] = [
  { id: "p-1", name: "Alice", color: PERSON_COLORS[0] },
  { id: "p-2", name: "Bob", color: PERSON_COLORS[1] },
  { id: "p-3", name: "Sam", color: PERSON_COLORS[2] },
];

const INITIAL_ITEMS: BillLineItem[] = [
  { id: "i-1", name: "Wood-fired Pizza", price: 24, quantity: 1, assignedTo: ["p-1", "p-2", "p-3"] },
  { id: "i-2", name: "Truffle Pasta", price: 22, quantity: 1, assignedTo: ["p-1"] },
  { id: "i-3", name: "Salmon Bowl", price: 26, quantity: 1, assignedTo: ["p-2"] },
  { id: "i-4", name: "Yuzu Ramen", price: 19, quantity: 1, assignedTo: ["p-3"] },
];

const MOBILE_SPLIT_OPTIONS: readonly MobileOptionItem<SplitMode>[] = [
  {
    id: "equal",
    title: "Quick Equal Split",
    description: "Divide a total bill evenly with tax, tip presets, and optional round-up.",
    badge: "Fast",
    icon: Users,
    tone: "emerald",
  },
  {
    id: "itemized",
    title: "By Item (Receipt Split)",
    description: "Assign dishes to specific people or split shared appetizers proportionally.",
    badge: "Detailed",
    icon: Receipt,
    tone: "blue",
  },
];

export function BillSplitterPage() {
  const prefersReducedMotion = useReducedMotion();
  const [mode, setMode] = useState<SplitMode>("equal");
  const [mobileOpenMode, setMobileOpenMode] = useState<SplitMode | null>(null);
  const [currency, setCurrency] = useState<CurrencyCode>("USD");
  const [billTitle, setBillTitle] = useState("Dinner Split");

  // Shared tax & tip controls
  const [taxMode, setTaxMode] = useState<TaxMode>("percent");
  const [taxInput, setTaxInput] = useState("8.5");
  const [tipPercent, setTipPercent] = useState(18);
  const [tipOnTax, setTipOnTax] = useState(false);

  // Equal split controls
  const [subtotalInput, setSubtotalInput] = useState("120");
  const [peopleCount, setPeopleCount] = useState(4);
  const [roundUpMode, setRoundUpMode] = useState<RoundUpMode>("none");

  // Itemized split controls
  const [people, setPeople] = useState<BillPerson[]>(INITIAL_PEOPLE);
  const [newPersonName, setNewPersonName] = useState("");
  const [items, setItems] = useState<BillLineItem[]>(INITIAL_ITEMS);

  const [copied, setCopied] = useState(false);

  const parsedSubtotal = Number.parseFloat(subtotalInput) || 0;
  const parsedTax = Number.parseFloat(taxInput) || 0;
  const effectiveMode = mobileOpenMode ?? mode;

  const equalResult = useMemo(
    () =>
      calculateEqualSplit({
        subtotal: parsedSubtotal,
        taxMode,
        taxValue: parsedTax,
        tipPercent,
        tipOnTax,
        peopleCount,
        roundUpMode,
      }),
    [parsedSubtotal, taxMode, parsedTax, tipPercent, tipOnTax, peopleCount, roundUpMode],
  );

  const itemizedResult = useMemo(
    () =>
      calculateItemizedSplit({
        people,
        items,
        taxMode,
        taxValue: parsedTax,
        tipPercent,
        tipOnTax,
      }),
    [people, items, taxMode, parsedTax, tipPercent, tipOnTax],
  );

  const activeGrandTotal =
    effectiveMode === "equal" ? equalResult.grandTotal : itemizedResult.grandTotal;
  const activeTax = effectiveMode === "equal" ? equalResult.taxAmount : itemizedResult.taxAmount;
  const activeTip = effectiveMode === "equal" ? equalResult.tipAmount : itemizedResult.tipAmount;
  const activeSubtotal =
    effectiveMode === "equal" ? equalResult.subtotal : itemizedResult.subtotal;

  const animatedHeadline = useAnimatedNumber(
    effectiveMode === "equal" ? equalResult.perPersonRounded : itemizedResult.grandTotal,
    { durationMs: 320, playCue: true, cueThreshold: 0.5 },
  );
  const animatedGrandTotal = useAnimatedNumber(activeGrandTotal, { durationMs: 320 });

  const subtotalPct = activeGrandTotal > 0 ? (activeSubtotal / activeGrandTotal) * 100 : 100;
  const taxPct = activeGrandTotal > 0 ? (activeTax / activeGrandTotal) * 100 : 0;
  const tipSharePct = activeGrandTotal > 0 ? (activeTip / activeGrandTotal) * 100 : 0;

  const addPerson = () => {
    const trimmed = newPersonName.trim();
    if (!trimmed) return;
    const id = `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const color = PERSON_COLORS[people.length % PERSON_COLORS.length];
    setPeople((prev) => [...prev, { id, name: trimmed, color }]);
    setNewPersonName("");
    play("tap", { theme: "bubble" });
  };

  const removePerson = (id: string) => {
    if (people.length <= 1) return;
    setPeople((prev) => prev.filter((p) => p.id !== id));
    setItems((prev) =>
      prev.map((item) => ({
        ...item,
        assignedTo: item.assignedTo.filter((pid) => pid !== id),
      })),
    );
    play("close", { emphasis: "subtle" });
  };

  const addItem = () => {
    const id = `i-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setItems((prev) => [
      ...prev,
      {
        id,
        name: `Item ${prev.length + 1}`,
        price: 15,
        quantity: 1,
        assignedTo: people.map((p) => p.id),
      },
    ]);
    play("tap", { theme: "bubble" });
  };

  const updateItem = (id: string, patch: Partial<BillLineItem>) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const toggleItemAssignee = (itemId: string, personId: string) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        const exists = item.assignedTo.includes(personId);
        return {
          ...item,
          assignedTo: exists
            ? item.assignedTo.filter((id) => id !== personId)
            : [...item.assignedTo, personId],
        };
      }),
    );
    play("select", { theme: "bubble", emphasis: "subtle" });
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
    play("close", { emphasis: "subtle" });
  };

  const copySummary = async () => {
    const entries =
      effectiveMode === "equal"
        ? Array.from({ length: peopleCount }, (_, idx) => ({
            label: `Person ${idx + 1}`,
            amount: equalResult.perPersonRounded,
          }))
        : itemizedResult.shares.map((s) => ({
            label: s.person.name,
            amount: s.totalOwed,
          }));

    const text = formatBillShareSummary(
      billTitle,
      currency,
      activeGrandTotal,
      activeTax,
      activeTip,
      entries,
    );

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      play("success", { emphasis: "subtle" });
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      play("error");
    }
  };

  const resetForm = () => {
    if (effectiveMode === "equal") {
      setSubtotalInput("120");
      setTaxMode("percent");
      setTaxInput("8.5");
      setTipPercent(18);
      setPeopleCount(4);
      setRoundUpMode("none");
    } else {
      setPeople(INITIAL_PEOPLE);
      setItems(INITIAL_ITEMS);
    }
    play("close", { emphasis: "subtle" });
  };

  const renderSummaryPanel = (targetMode: SplitMode) => (
    <div className="space-y-4">
      <div className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/10 via-card to-violet-500/10 p-5 text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">
          {targetMode === "equal" ? "Each Person Pays" : "Grand Total"}
        </p>
        <p className="mt-1 text-3xl sm:text-4xl font-bold tracking-tight text-foreground tabular-nums">
          {formatCurrencyValue(animatedHeadline, currency)}
        </p>
        <p className="mt-1 text-xs text-muted-foreground tabular-nums">
          {targetMode === "equal"
            ? `Total bill ${formatCurrencyValue(animatedGrandTotal, currency)} split ${peopleCount} ways`
            : `${people.length} people • ${items.length} items`}
        </p>
      </div>

      {/* Visual Cost Breakdown Bar */}
      <div className="space-y-2">
        <div className="flex h-3 w-full overflow-hidden rounded-full bg-secondary">
          <div
            className="h-full bg-blue-500 transition-[width] duration-300"
            style={{ width: `${subtotalPct}%` }}
            title="Subtotal"
          />
          <div
            className="h-full bg-amber-500 transition-[width] duration-300"
            style={{ width: `${taxPct}%` }}
            title="Tax"
          />
          <div
            className="h-full bg-emerald-500 transition-[width] duration-300"
            style={{ width: `${tipSharePct}%` }}
            title="Tip"
          />
        </div>
        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          <div className="rounded-xl border border-border/60 bg-background/70 p-2">
            <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
              <span className="h-2 w-2 rounded-full bg-blue-500" />
              Subtotal
            </span>
            <p className="mt-0.5 font-semibold tabular-nums">
              {formatCurrencyValue(activeSubtotal, currency)}
            </p>
          </div>
          <div className="rounded-xl border border-border/60 bg-background/70 p-2">
            <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              Tax
            </span>
            <p className="mt-0.5 font-semibold tabular-nums">
              {formatCurrencyValue(activeTax, currency)}
            </p>
          </div>
          <div className="rounded-xl border border-border/60 bg-background/70 p-2">
            <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Tip
            </span>
            <p className="mt-0.5 font-semibold tabular-nums">
              {formatCurrencyValue(activeTip, currency)}
            </p>
          </div>
        </div>
      </div>

      {targetMode === "equal" && equalResult.roundingSurplus > 0.01 && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-800">
          Rounding up collects{" "}
          <span className="font-bold">
            {formatCurrencyValue(equalResult.roundingSurplus, currency)}
          </span>{" "}
          extra into the tip pool.
        </div>
      )}

      {targetMode === "itemized" && (
        <div className="space-y-2">
          {itemizedResult.unassignedSubtotal > 0.01 && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800">
              Unassigned items total{" "}
              <span className="font-semibold">
                {formatCurrencyValue(itemizedResult.unassignedSubtotal, currency)}
              </span>
              . Tap person chips on each item to assign.
            </div>
          )}

          <div className="space-y-2">
            {itemizedResult.shares.map((share) => (
              <div
                key={share.person.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-background/80 px-3.5 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white",
                      share.person.color,
                    )}
                  >
                    {share.person.name.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{share.person.name}</p>
                    <p className="text-[11px] text-muted-foreground tabular-nums">
                      Items {formatCurrencyValue(share.itemsSubtotal, currency)} + Tax/Tip{" "}
                      {formatCurrencyValue(share.taxShare + share.tipShare, currency)}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-sm font-bold text-foreground tabular-nums">
                  {formatCurrencyValue(share.totalOwed, currency)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2 pt-1">
        <Button
          type="button"
          variant="gradient"
          className="flex-1 rounded-xl"
          onClick={() => void copySummary()}
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? "Copied Split!" : "Copy Breakdown"}
        </Button>
        <Button type="button" variant="outline" className="rounded-xl" onClick={resetForm}>
          <RotateCcw className="h-4 w-4" />
          Reset
        </Button>
      </div>
    </div>
  );

  const renderInputs = (targetMode: SplitMode) => (
    <div className="space-y-4">
      {targetMode === "equal" ? (
        <Card className="border-border/80 bg-card/90 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Bill &amp; Group Size</CardTitle>
            <CardDescription>
              Enter the pre-tax bill amount and tap the group size.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={`bill-subtotal-${targetMode}`} className="text-sm font-medium">
                  Bill Subtotal ({CURRENCIES[currency].symbol})
                </label>
                <div className="flex gap-1.5">
                  {[48, 120, 260].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      data-cuelume-select=""
                      onClick={() => setSubtotalInput(String(preset))}
                      className="rounded-full border border-border/70 bg-secondary/40 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground hover:text-foreground"
                    >
                      {CURRENCIES[currency].symbol}
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
              <Input
                id={`bill-subtotal-${targetMode}`}
                inputMode="decimal"
                value={subtotalInput}
                onChange={(e) => {
                  if (/^\d*\.?\d*$/.test(e.target.value)) setSubtotalInput(e.target.value);
                }}
                placeholder="0.00"
                className="h-12 rounded-xl font-mono text-lg font-semibold"
              />
            </div>

            {/* People Count Stepper */}
            <div className="space-y-2.5" data-cuelume-theme="bubble">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Split Between</span>
                <span className="text-xs font-semibold text-primary">
                  {peopleCount} {peopleCount === 1 ? "person" : "people"}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Decrease people count"
                  className="h-11 w-11 rounded-full"
                  onClick={() => setPeopleCount((c) => Math.max(1, c - 1))}
                  disabled={peopleCount <= 1}
                >
                  <Minus className="h-4 w-4" />
                </Button>

                <div className="flex min-h-11 flex-1 flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-border/70 bg-secondary/20 px-3 py-2">
                  {Array.from({ length: Math.min(peopleCount, 12) }, (_, idx) => (
                    <motion.span
                      key={idx}
                      initial={prefersReducedMotion ? false : { scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: "spring", stiffness: 420, damping: 22 }}
                      className={cn(
                        "inline-flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold text-white shadow-2xs",
                        PERSON_COLORS[idx % PERSON_COLORS.length],
                      )}
                    >
                      {idx + 1}
                    </motion.span>
                  ))}
                  {peopleCount > 12 && (
                    <span className="text-xs font-semibold text-muted-foreground">
                      +{peopleCount - 12} more
                    </span>
                  )}
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Increase people count"
                  className="h-11 w-11 rounded-full"
                  onClick={() => setPeopleCount((c) => Math.min(50, c + 1))}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Round Up via shadcn Select */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Round Up Per Person</label>
              <Select
                value={roundUpMode}
                onValueChange={(v) => setRoundUpMode(v as RoundUpMode)}
              >
                <SelectTrigger aria-label="Round up mode" className="h-10 rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Exact amount (no rounding)</SelectItem>
                  <SelectItem value="nearest1">
                    Round up to nearest {CURRENCIES[currency].symbol}1
                  </SelectItem>
                  <SelectItem value="nearest5">
                    Round up to nearest {CURRENCIES[currency].symbol}5
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {/* People Roster */}
          <Card className="border-border/80 bg-card/90 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="h-4 w-4 text-primary" /> People in Group
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <Input
                  value={newPersonName}
                  onChange={(e) => setNewPersonName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addPerson();
                    }
                  }}
                  placeholder="Add person (e.g. Priya)"
                  className="h-10 rounded-xl text-base md:text-sm"
                />
                <Button type="button" onClick={addPerson} className="shrink-0 rounded-xl">
                  <UserPlus className="h-4 w-4" />
                  Add
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {people.map((person) => (
                  <span
                    key={person.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-secondary/40 py-1 pl-1.5 pr-2.5 text-xs font-semibold"
                  >
                    <span
                      className={cn(
                        "grid h-5 w-5 place-items-center rounded-full text-[10px] text-white",
                        person.color,
                      )}
                    >
                      {person.name.slice(0, 1).toUpperCase()}
                    </span>
                    {person.name}
                    {people.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Remove ${person.name}`}
                        onClick={() => removePerson(person.id)}
                        className="ml-0.5 text-muted-foreground hover:text-rose-600"
                      >
                        ×
                      </button>
                    )}
                  </span>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Receipt Items */}
          <Card className="border-border/80 bg-card/90 shadow-sm">
            <CardHeader className="flex-row items-center justify-between gap-2 pb-3">
              <div>
                <CardTitle className="text-base">Receipt Line Items</CardTitle>
                <CardDescription>Tap people on each dish to split shared items.</CardDescription>
              </div>
              <Button type="button" size="sm" onClick={addItem} className="rounded-full">
                <Plus className="h-4 w-4" />
                Add Item
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              <AnimatePresence initial={false}>
                {items.map((item) => (
                  <motion.div
                    key={item.id}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, height: 0 }}
                    className="space-y-2.5 rounded-2xl border border-border/70 bg-secondary/20 p-3.5"
                  >
                    <div className="grid gap-2 sm:grid-cols-[1fr_76px_100px_auto] sm:items-center">
                      <Input
                        value={item.name}
                        onChange={(e) => updateItem(item.id, { name: e.target.value })}
                        aria-label="Item name"
                        placeholder="Dish or item"
                        className="h-10 rounded-xl bg-background text-base md:text-sm"
                      />
                      <NumberInput
                        min={1}
                        allowDecimal={false}
                        emptyValue={1}
                        value={item.quantity}
                        onValueChange={(val) => updateItem(item.id, { quantity: val })}
                        aria-label="Quantity"
                        className="h-10 rounded-xl bg-background font-mono text-base md:text-sm"
                      />
                      <NumberInput
                        min={0}
                        value={item.price}
                        onValueChange={(val) => updateItem(item.id, { price: val })}
                        aria-label="Unit price"
                        className="h-10 rounded-xl bg-background font-mono text-base md:text-sm"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Remove ${item.name}`}
                        onClick={() => removeItem(item.id)}
                        className="justify-self-end text-muted-foreground hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        data-cuelume-select=""
                        onClick={() =>
                          updateItem(item.id, {
                            assignedTo:
                              item.assignedTo.length === people.length
                                ? []
                                : people.map((p) => p.id),
                          })
                        }
                        className="rounded-full border border-border bg-background px-2.5 py-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground"
                      >
                        {item.assignedTo.length === people.length ? "None" : "All"}
                      </button>
                      {people.map((person) => {
                        const selected = item.assignedTo.includes(person.id);
                        return (
                          <button
                            key={person.id}
                            type="button"
                            onClick={() => toggleItemAssignee(item.id, person.id)}
                            className={cn(
                              "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all",
                              selected
                                ? "border-primary bg-primary text-primary-foreground shadow-2xs"
                                : "border-border bg-background/80 text-muted-foreground hover:text-foreground",
                            )}
                          >
                            {person.name}
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Shared Tax & Tip Card */}
      <Card className="border-border/80 bg-card/90 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-primary" /> Tax &amp; Tip
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2.5" data-cuelume-theme="bubble">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">Tip Percentage</span>
              <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-xs font-bold text-emerald-700">
                {tipPercent}% ({formatCurrencyValue(activeTip, currency)})
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
              {TIP_PRESETS.map((pct) => (
                <button
                  key={pct}
                  type="button"
                  data-cuelume-select=""
                  onClick={() => setTipPercent(pct)}
                  className={cn(
                    "h-10 rounded-xl border text-xs font-semibold transition-colors",
                    tipPercent === pct
                      ? "border-primary bg-primary text-primary-foreground shadow-xs"
                      : "border-border bg-secondary/40 text-foreground hover:bg-secondary",
                  )}
                >
                  {pct}%
                </button>
              ))}
            </div>
            <input
              type="range"
              aria-label="Custom tip percentage"
              min={0}
              max={35}
              step={1}
              value={tipPercent}
              onChange={(e) => setTipPercent(Number(e.target.value))}
              className="h-2 w-full cursor-pointer accent-primary"
            />
          </div>

          {/* Tax Mode via shadcn Select + Amount */}
          <div className="grid gap-3 sm:grid-cols-2 sm:items-end">
            <div className="space-y-1.5">
              <label htmlFor={`tax-value-${targetMode}`} className="text-sm font-medium">
                Tax ({taxMode === "percent" ? "%" : CURRENCIES[currency].symbol})
              </label>
              <Input
                id={`tax-value-${targetMode}`}
                inputMode="decimal"
                value={taxInput}
                onChange={(e) => {
                  if (/^\d*\.?\d*$/.test(e.target.value)) setTaxInput(e.target.value);
                }}
                className="h-10 rounded-xl font-mono text-base md:text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Tax Input Type</label>
              <Select value={taxMode} onValueChange={(v) => setTaxMode(v as TaxMode)}>
                <SelectTrigger aria-label="Tax input type" className="h-10 rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="percent">Percentage (%)</SelectItem>
                  <SelectItem value="amount">Fixed ({CURRENCIES[currency].symbol})</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-border/70 bg-secondary/20 px-3.5 py-2.5">
            <div>
              <label
                htmlFor={`tip-on-tax-${targetMode}`}
                className="block cursor-pointer text-xs font-semibold"
              >
                Calculate tip after tax
              </label>
              <p className="text-[11px] text-muted-foreground">
                Off = tip calculated on pre-tax subtotal
              </p>
            </div>
            <Switch
              id={`tip-on-tax-${targetMode}`}
              checked={tipOnTax}
              onCheckedChange={setTipOnTax}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );

  return (
    <ToolPageLayout
      title="Split-Bill & Tip Calculator"
      description="Divide group expenses, taxes, and tips cleanly—either equally or item by item."
      shouldScroll
      className="max-w-6xl mx-auto w-full"
    >
      <div className="space-y-5">
        {/* Mobile: Options-First View -> Opens Section in New Screen */}
        <div className="md:hidden space-y-4">
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <Input
              value={billTitle}
              onChange={(e) => setBillTitle(e.target.value)}
              aria-label="Bill label mobile"
              placeholder="Dinner Split"
              className="h-10 rounded-xl bg-card/90 text-base"
            />
            <Select value={currency} onValueChange={(v) => setCurrency(v as CurrencyCode)}>
              <SelectTrigger aria-label="Currency mobile" className="h-10 w-28 rounded-xl bg-card/90">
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
            heading="Choose Split Method"
            options={MOBILE_SPLIT_OPTIONS}
            onSelect={(id) => {
              setMode(id);
              setMobileOpenMode(id);
            }}
          />
        </div>

        {/* Desktop: Top Mode & Currency Bar */}
        <div className="hidden md:flex flex-row items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Split mode"
            className="inline-grid grid-cols-2 rounded-2xl border border-border/80 bg-card/85 p-1 shadow-xs"
            data-cuelume-theme="bubble"
          >
            {(
              [
                { id: "equal", label: "Quick Equal Split", icon: Users },
                { id: "itemized", label: "By Item (Receipt)", icon: Receipt },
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
                  onClick={() => setMode(tab.id)}
                  className={cn(
                    "relative inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors",
                    active ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="bill-split-mode-pill"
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

          <div className="flex items-center gap-2">
            <Input
              value={billTitle}
              onChange={(e) => setBillTitle(e.target.value)}
              aria-label="Bill label"
              placeholder="Dinner Split"
              className="h-10 w-44 rounded-xl bg-card/85 text-sm"
            />
            <Select value={currency} onValueChange={(v) => setCurrency(v as CurrencyCode)}>
              <SelectTrigger aria-label="Currency" className="h-10 w-36 shrink-0 rounded-xl bg-card/85">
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
        </div>

        {/* Desktop Split Grid */}
        <div className="hidden md:grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7 min-w-0">{renderInputs(mode)}</div>
          <div className="lg:col-span-5">
            <Card className="sticky top-6 border-border/80 bg-card/90 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">{billTitle.trim() || "Split Summary"}</CardTitle>
                <CardDescription>Live breakdown updates as you adjust any figure.</CardDescription>
              </CardHeader>
              <CardContent>{renderSummaryPanel(mode)}</CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Mobile Full-Screen Section Drawer */}
      <MobileFullScreenDrawer
        open={mobileOpenMode !== null}
        onClose={() => {
          setMobileOpenMode(null);
          play("navigate", { direction: "back", emphasis: "subtle" });
        }}
        title={mobileOpenMode === "equal" ? "Quick Equal Split" : "By Item Split"}
        backLabel="Split Bill"
        rightAction={
          <Button
            size="sm"
            variant="outline"
            onClick={() => void copySummary()}
            className="h-8 rounded-full px-3 text-xs"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Copy"}
          </Button>
        }
      >
        {mobileOpenMode ? (
          <div className="space-y-4">
            <Card className="border-primary/25 bg-card/95 shadow-sm">
              <CardContent className="p-4">{renderSummaryPanel(mobileOpenMode)}</CardContent>
            </Card>
            {renderInputs(mobileOpenMode)}
          </div>
        ) : null}
      </MobileFullScreenDrawer>
    </ToolPageLayout>
  );
}
