import { trackToolOpened, trackToolUsed } from "@/lib/analytics";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRightLeft,
  ChevronDown,
  ChevronUp,
  Clock3,
  RefreshCw,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { MobileBottomDrawer } from "@/components/ui/mobile-drawer";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  RelativeTime,
  RelativeTimeZone,
  RelativeTimeZoneDate,
  RelativeTimeZoneDisplay,
  RelativeTimeZoneLabel,
} from "@/components/kibo-ui/relative-time";
import { cn } from "@/lib/utils";

const BASE_CURRENCY = "INR";
const REFRESH_INTERVAL_MS = 60 * 60 * 1000;
const FX_CACHE_STORAGE_KEY = "pdt_fx_inr_v1";

function readCachedFxSnapshot(): CurrencySnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(FX_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      rates?: CurrencySnapshot["rates"];
      updatedAtMs?: number;
      cachedAtMs?: number;
    };
    if (!parsed.rates || typeof parsed.cachedAtMs !== "number") return null;
    if (Date.now() - parsed.cachedAtMs > REFRESH_INTERVAL_MS) return null;
    return {
      rates: parsed.rates,
      updatedAt: typeof parsed.updatedAtMs === "number" ? new Date(parsed.updatedAtMs) : null,
    };
  } catch {
    return null;
  }
}

function writeCachedFxSnapshot(snapshot: CurrencySnapshot): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      FX_CACHE_STORAGE_KEY,
      JSON.stringify({
        rates: snapshot.rates,
        updatedAtMs: snapshot.updatedAt?.getTime() ?? null,
        cachedAtMs: Date.now(),
      }),
    );
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

const TARGET_CURRENCIES = [
  { code: "USD", label: "US Dollar" },
  { code: "GBP", label: "British Pound" },
  { code: "EUR", label: "Euro" },
  { code: "AED", label: "UAE Dirham" },
  { code: "JPY", label: "Japanese Yen" },
] as const;

const TIME_ZONES = [
  { label: "India", code: "IST", timeZone: "Asia/Kolkata" },
  { label: "UTC", code: "UTC", timeZone: "UTC" },
  { label: "London", code: "GMT", timeZone: "Europe/London" },
  { label: "New York", code: "ET", timeZone: "America/New_York" },
  { label: "Tokyo", code: "JST", timeZone: "Asia/Tokyo" },
] as const;

type ExchangeRateApiResponse = {
  result?: string;
  rates?: Record<string, number>;
  time_last_update_unix?: number;
};

type CurrencySnapshot = {
  rates: Partial<Record<(typeof TARGET_CURRENCIES)[number]["code"], number>>;
  updatedAt: Date | null;
};

type TargetCurrencyCode = (typeof TARGET_CURRENCIES)[number]["code"];

type BilateralAmountEntry = {
  foreignAmount: string;
  inrAmount: string;
  lastEdited: "foreign" | "inr";
};

type BilateralAmounts = Record<TargetCurrencyCode, BilateralAmountEntry>;

const DECIMAL_INPUT_REGEX = /^\d*\.?\d*$/;

function formatCurrencyRate(value: number) {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function parseAmount(value: string) {
  if (value === "" || value === ".") {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatAmount(value: number, maxFractionDigits: number) {
  return value.toFixed(maxFractionDigits).replace(/\.?0+$/, "");
}

function createInitialBilateralAmounts(): BilateralAmounts {
  return TARGET_CURRENCIES.reduce((accumulator, currency) => {
    accumulator[currency.code] = {
      foreignAmount: "1",
      inrAmount: "",
      lastEdited: "foreign",
    };
    return accumulator;
  }, {} as BilateralAmounts);
}

function formatTimeInZone(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(date);
}

export function FloatingWidgets({ hideShortcuts = false }: { hideShortcuts?: boolean }) {
  const [now, setNow] = useState(() => new Date());
  const [snapshot, setSnapshot] = useState<CurrencySnapshot | null>(() => readCachedFxSnapshot());
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isCurrencyMinimized, setIsCurrencyMinimized] = useState(true);
  const [isClockMinimized, setIsClockMinimized] = useState(true);
  const [mobilePanel, setMobilePanel] = useState<"currency" | "clock" | null>(null);
  const [selectedCurrencyCode, setSelectedCurrencyCode] =
    useState<TargetCurrencyCode>("USD");
  const [currencyAmounts, setCurrencyAmounts] = useState<BilateralAmounts>(() =>
    createInitialBilateralAmounts(),
  );

  const openWidget = (tool: "inr-conversion" | "world-clock") => {
    trackToolOpened(tool);
    trackToolUsed(tool);
  };

  const fetchRates = useCallback(async (initialLoad: boolean) => {
    if (initialLoad) {
      setIsLoading(true);
    } else {
      setIsRefreshing(true);
    }

    try {
      setError(null);
      const response = await fetch(
        `https://open.er-api.com/v6/latest/${BASE_CURRENCY}`,
      );
      if (!response.ok) {
        throw new Error(
          `Exchange rate request failed with status ${response.status}`,
        );
      }

      const data = (await response.json()) as ExchangeRateApiResponse;
      if (data.result !== "success" || !data.rates) {
        throw new Error("Exchange rate API returned an invalid payload");
      }

      const nextRates: CurrencySnapshot["rates"] = {};
      for (const currency of TARGET_CURRENCIES) {
        const rate = data.rates[currency.code];
        if (typeof rate === "number") {
          nextRates[currency.code] = rate;
        }
      }

      const nextSnapshot: CurrencySnapshot = {
        rates: nextRates,
        updatedAt:
          typeof data.time_last_update_unix === "number"
            ? new Date(data.time_last_update_unix * 1000)
            : new Date(),
      };
      setSnapshot(nextSnapshot);
      writeCachedFxSnapshot(nextSnapshot);
    } catch (err) {
      console.error(err);
      setSnapshot(null);
      setError("Failed to fetch exchange rates.");
    } finally {
      if (initialLoad) {
        setIsLoading(false);
      } else {
        setIsRefreshing(false);
      }
    }
  }, []);

  const isCurrencyOpen = !isCurrencyMinimized || mobilePanel === "currency";
  const isClockOpen = !isClockMinimized || mobilePanel === "clock";

  useEffect(() => {
    if (!isCurrencyOpen) {
      return;
    }
    if (!snapshot) {
      void fetchRates(true);
    }
    const refreshTimer = window.setInterval(() => {
      void fetchRates(false);
    }, REFRESH_INTERVAL_MS);

    return () => {
      window.clearInterval(refreshTimer);
    };
  }, [fetchRates, isCurrencyOpen, snapshot]);

  useEffect(() => {
    const isDesktop =
      typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches;
    if (!isClockOpen && !isDesktop) {
      return;
    }

    const clockTimer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);

    return () => {
      window.clearInterval(clockTimer);
    };
  }, [isClockOpen]);

  const updatedAtLabel = useMemo(() => {
    if (!snapshot?.updatedAt) {
      return "--";
    }

    return new Intl.DateTimeFormat("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      month: "short",
      day: "2-digit",
    }).format(snapshot.updatedAt);
  }, [snapshot?.updatedAt]);

  useEffect(() => {
    if (!snapshot?.rates) {
      return;
    }

    setCurrencyAmounts((currentAmounts) => {
      let hasChange = false;
      const nextAmounts: BilateralAmounts = { ...currentAmounts };

      for (const currency of TARGET_CURRENCIES) {
        const ratePerInr = snapshot.rates[currency.code];
        const current = currentAmounts[currency.code];
        if (typeof ratePerInr !== "number" || ratePerInr <= 0) {
          continue;
        }

        if (current.lastEdited === "foreign") {
          const parsedForeignAmount = parseAmount(current.foreignAmount);
          const nextInrAmount =
            parsedForeignAmount === null
              ? ""
              : formatAmount(parsedForeignAmount / ratePerInr, 2);

          if (nextInrAmount !== current.inrAmount) {
            nextAmounts[currency.code] = {
              ...current,
              inrAmount: nextInrAmount,
            };
            hasChange = true;
          }
          continue;
        }

        const parsedInrAmount = parseAmount(current.inrAmount);
        const nextForeignAmount =
          parsedInrAmount === null
            ? ""
            : formatAmount(parsedInrAmount * ratePerInr, 4);

        if (nextForeignAmount !== current.foreignAmount) {
          nextAmounts[currency.code] = {
            ...current,
            foreignAmount: nextForeignAmount,
          };
          hasChange = true;
        }
      }

      return hasChange ? nextAmounts : currentAmounts;
    });
  }, [snapshot?.rates]);

  const handleForeignAmountChange = useCallback(
    (currencyCode: TargetCurrencyCode, nextValue: string) => {
      if (!DECIMAL_INPUT_REGEX.test(nextValue)) {
        return;
      }

      setCurrencyAmounts((currentAmounts) => {
        const current = currentAmounts[currencyCode];
        const nextAmounts: BilateralAmounts = { ...currentAmounts };
        const ratePerInr = snapshot?.rates[currencyCode];
        const parsedForeignAmount = parseAmount(nextValue);
        const nextInrAmount =
          typeof ratePerInr === "number" &&
          ratePerInr > 0 &&
          parsedForeignAmount !== null
            ? formatAmount(parsedForeignAmount / ratePerInr, 2)
            : parsedForeignAmount === null
              ? ""
              : current.inrAmount;

        nextAmounts[currencyCode] = {
          foreignAmount: nextValue,
          inrAmount: nextInrAmount,
          lastEdited: "foreign",
        };

        return nextAmounts;
      });
    },
    [snapshot?.rates],
  );

  const handleInrAmountChange = useCallback(
    (currencyCode: TargetCurrencyCode, nextValue: string) => {
      if (!DECIMAL_INPUT_REGEX.test(nextValue)) {
        return;
      }

      setCurrencyAmounts((currentAmounts) => {
        const current = currentAmounts[currencyCode];
        const nextAmounts: BilateralAmounts = { ...currentAmounts };
        const ratePerInr = snapshot?.rates[currencyCode];
        const parsedInrAmount = parseAmount(nextValue);
        const nextForeignAmount =
          typeof ratePerInr === "number" &&
          ratePerInr > 0 &&
          parsedInrAmount !== null
            ? formatAmount(parsedInrAmount * ratePerInr, 4)
            : parsedInrAmount === null
              ? ""
              : current.foreignAmount;

        nextAmounts[currencyCode] = {
          foreignAmount: nextForeignAmount,
          inrAmount: nextValue,
          lastEdited: "inr",
        };

        return nextAmounts;
      });
    },
    [snapshot?.rates],
  );

  const selectedCurrency =
    TARGET_CURRENCIES.find(
      (currency) => currency.code === selectedCurrencyCode,
    ) ?? TARGET_CURRENCIES[0];
  const selectedEntry = currencyAmounts[selectedCurrency.code];
  const selectedRatePerInr = snapshot?.rates[selectedCurrency.code];
  const selectedInrEquivalent =
    typeof selectedRatePerInr === "number" && selectedRatePerInr > 0
      ? 1 / selectedRatePerInr
      : null;

  const istTimeLabel = useMemo(() => {
    return formatTimeInZone(now, "Asia/Kolkata");
  }, [now]);

  const renderCurrencyContent = (idSuffix = "") => (
    <div className="space-y-3">
      {isLoading && !snapshot ? (
        <div
          role="status"
          aria-busy="true"
          aria-label="Fetching exchange rates"
          className="space-y-2.5 rounded-2xl border border-blue-700/15 bg-background/70 p-3"
        >
          <span className="sr-only">Fetching exchange rates</span>
          <Skeleton className="h-3 w-16 rounded-md" />
          <Skeleton className="h-10 w-full rounded-xl" />
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 pt-1">
            <Skeleton className="h-10 w-full rounded-xl" />
            <Skeleton className="h-3.5 w-3.5 rounded-full" />
            <Skeleton className="h-10 w-full rounded-xl" />
          </div>
          <Skeleton className="h-3 w-40 rounded-md" />
        </div>
      ) : (
        <div className="rounded-2xl border border-blue-700/15 bg-background/70 p-3">
          <div className="space-y-1">
            <label
              htmlFor={`currency-select${idSuffix}`}
              className="text-[11px] font-medium text-muted-foreground"
            >
              Currency
            </label>
            <Select
              value={selectedCurrency.code}
              onValueChange={(value) =>
                setSelectedCurrencyCode(value as TargetCurrencyCode)
              }
            >
              <SelectTrigger
                id={`currency-select${idSuffix}`}
                className="h-10 w-full rounded-xl bg-background/80 px-3"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TARGET_CURRENCIES.map((currency) => (
                  <SelectItem key={currency.code} value={currency.code}>
                    {currency.label} ({currency.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-end gap-2">
            <div className="space-y-1">
              <label
                htmlFor={`${selectedCurrency.code.toLowerCase()}-input${idSuffix}`}
                className="text-[11px] font-medium text-muted-foreground"
              >
                {selectedCurrency.code}
              </label>
              <Input
                id={`${selectedCurrency.code.toLowerCase()}-input${idSuffix}`}
                inputMode="decimal"
                value={selectedEntry.foreignAmount}
                onChange={(event) =>
                  handleForeignAmountChange(
                    selectedCurrency.code,
                    event.target.value,
                  )
                }
                placeholder="1"
                className="h-10 rounded-xl bg-background/80 font-mono text-base md:text-sm"
                disabled={selectedInrEquivalent === null}
              />
            </div>
            <div className="flex h-10 items-center justify-center">
              <ArrowRightLeft
                className="h-3.5 w-3.5 text-muted-foreground"
                aria-hidden="true"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor={`${selectedCurrency.code.toLowerCase()}-inr-input${idSuffix}`}
                className="text-[11px] font-medium text-muted-foreground"
              >
                INR
              </label>
              <Input
                id={`${selectedCurrency.code.toLowerCase()}-inr-input${idSuffix}`}
                inputMode="decimal"
                value={snapshot ? selectedEntry.inrAmount : ""}
                onChange={(event) =>
                  handleInrAmountChange(
                    selectedCurrency.code,
                    event.target.value,
                  )
                }
                placeholder="0"
                className="h-10 rounded-xl bg-background/80 font-mono text-base md:text-sm"
                disabled={selectedInrEquivalent === null}
              />
            </div>
          </div>

          <p className="mt-2.5 text-xs text-muted-foreground">
            Latest Rate: 1 {selectedCurrency.code} ={" "}
            {selectedInrEquivalent !== null
              ? formatCurrencyRate(selectedInrEquivalent)
              : "--"}{" "}
            INR
          </p>
        </div>
      )}

      {!isLoading && error ? (
        <div className="flex items-center justify-between gap-2 text-sm text-destructive">
          <p>{error}</p>
          <button
            data-cuelume-tap=""
            type="button"
            className="shrink-0 rounded-lg border border-border/70 px-2.5 py-1 text-xs font-medium text-foreground hover:bg-secondary/60 disabled:opacity-70"
            onClick={() => void fetchRates(false)}
            disabled={isRefreshing}
          >
            Retry
          </button>
        </div>
      ) : null}

      <div className="flex items-center justify-between pt-0.5">
        {isLoading && !snapshot ? (
          <Skeleton className="h-3 w-28 rounded-md" />
        ) : (
          <p className="text-[11px] text-muted-foreground">
            Updated: {updatedAtLabel}
          </p>
        )}
        <motion.button
          whileTap={{ scale: 0.95 }}
          type="button"
          className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-background/70 px-3 py-1.5 text-xs font-medium hover:bg-secondary/60 disabled:cursor-not-allowed disabled:opacity-70"
          onClick={() => void fetchRates(false)}
          disabled={isRefreshing || isLoading}
        >
          <RefreshCw
            className={cn(
              "h-3 w-3",
              isRefreshing ? "animate-spin" : "",
            )}
          />
          Refresh
        </motion.button>
      </div>

      <a
        href="https://www.exchangerate-api.com"
        target="_blank"
        rel="noreferrer"
        className="block text-right text-[10px] text-muted-foreground underline-offset-2 hover:underline"
      >
        Rates by ExchangeRate-API
      </a>
    </div>
  );

  const renderClockContent = () => (
    <RelativeTime
      time={now}
      className="space-y-2"
      dateFormatOptions={{ month: "short", day: "2-digit" }}
      timeFormatOptions={{
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      }}
    >
      {TIME_ZONES.map((zone) => (
        <RelativeTimeZone
          key={zone.timeZone}
          zone={zone.timeZone}
          className="rounded-xl border border-border/60 bg-background/70 px-3 py-2"
        >
          <div className="flex items-center gap-2">
            <p className="text-sm font-medium">{zone.label}</p>
            <RelativeTimeZoneLabel className="h-5 rounded-sm border border-violet-600/20 bg-violet-100/70 px-1.5 text-[10px] text-violet-900 dark:border-violet-400/25 dark:bg-violet-900/50 dark:text-violet-200">
              {zone.code}
            </RelativeTimeZoneLabel>
          </div>
          <div className="text-right">
            <RelativeTimeZoneDisplay className="pl-0 font-mono text-sm text-foreground" />
            <RelativeTimeZoneDate className="text-[11px] text-muted-foreground" />
          </div>
        </RelativeTimeZone>
      ))}
    </RelativeTime>
  );

  const renderCurrencyCard = (onClose: () => void) => (
    <Card className="pointer-events-auto w-full border-blue-700/20 bg-gradient-to-br from-card via-card to-blue-100/50 shadow-lg shadow-blue-900/10 dark:border-blue-500/25 dark:to-blue-950/55 dark:shadow-black/40">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="text-base">INR Conversion</CardTitle>
            <p className="text-xs text-muted-foreground">
              Latest available rates as INR equivalent
            </p>
          </div>
          <motion.button
            whileTap={{ scale: 0.92 }}
            type="button"
            data-cuelume-toggle=""
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border/70 bg-background/60 hover:bg-secondary/60"
            onClick={onClose}
            aria-label="Minimize currency widget"
          >
            <ChevronUp className="h-3.5 w-3.5" />
          </motion.button>
        </div>
      </CardHeader>
      <CardContent>{renderCurrencyContent()}</CardContent>
    </Card>
  );

  const renderClockCard = (onClose: () => void) => (
    <Card className="pointer-events-auto w-full border-violet-700/20 bg-gradient-to-br from-card via-card to-violet-100/55 shadow-lg shadow-violet-900/10 dark:border-violet-500/25 dark:to-violet-950/55 dark:shadow-black/40">
      <CardHeader className="space-y-0 pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <CardTitle className="text-base">World Clock</CardTitle>
            <Clock3
              className="h-4 w-4 text-accent"
              aria-hidden="true"
            />
          </div>
          <motion.button
            whileTap={{ scale: 0.92 }}
            type="button"
            data-cuelume-toggle=""
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border/70 bg-background/60 hover:bg-secondary/60"
            onClick={onClose}
            aria-label="Minimize world clock widget"
          >
            <ChevronUp className="h-3.5 w-3.5" />
          </motion.button>
        </div>
      </CardHeader>
      <CardContent>{renderClockContent()}</CardContent>
    </Card>
  );

  return (
    <>
      {/* Desktop: top-right stacked floating pills/cards */}
      <aside
        hidden={hideShortcuts && isCurrencyMinimized && isClockMinimized}
        data-cuelume-theme="bubble"
        className="pointer-events-none fixed right-6 top-6 z-30 hidden md:flex w-[min(22rem,calc(100vw-2rem))] flex-col items-end gap-3"
      >
        <AnimatePresence initial={false} mode="wait">
          {isCurrencyMinimized ? (
            <motion.div
              key="currency-pill"
              initial={{ opacity: 0, scale: 0.92, y: -8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: -8 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              onMouseEnter={() => {
                if (!snapshot && !isLoading && !error) {
                  void fetchRates(true);
                }
              }}
              className="pointer-events-auto inline-flex max-w-full items-center gap-3 rounded-full border border-blue-600/25 bg-gradient-to-r from-card via-card to-blue-100/60 px-3 py-2 shadow-lg shadow-blue-900/10 backdrop-blur-sm dark:border-blue-500/30 dark:to-blue-950/60 dark:shadow-black/40"
            >
              <div className="flex items-center gap-1.5 truncate text-xs">
                <span className="font-semibold">FX:</span>
                {isLoading && !snapshot ? (
                  <Skeleton className="h-3.5 w-28 rounded-full" />
                ) : (
                  <span className="font-mono">
                    {error
                      ? "Rates unavailable"
                      : snapshot
                        ? `${selectedEntry.foreignAmount || "0"} ${selectedCurrency.code} = ${selectedEntry.inrAmount || "--"} INR`
                        : "INR Converter"}
                  </span>
                )}
              </div>
              <motion.button
                whileTap={{ scale: 0.92 }}
                type="button"
                data-cuelume-toggle=""
                className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-border/70 bg-background/70 hover:bg-secondary/60"
                onClick={() => {
                  openWidget("inr-conversion");
                  setIsCurrencyMinimized(false);
                }}
                aria-label="Expand currency widget"
              >
                <ChevronDown className="h-3.5 w-3.5" />
              </motion.button>
            </motion.div>
          ) : (
            <motion.div
              key="currency-card"
              initial={{ opacity: 0, scale: 0.96, y: -10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -10 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="w-full"
            >
              {renderCurrencyCard(() => setIsCurrencyMinimized(true))}
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence initial={false} mode="wait">
          {isClockMinimized ? (
            <motion.div
              key="clock-pill"
              initial={{ opacity: 0, scale: 0.92, y: -8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: -8 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="pointer-events-auto inline-flex max-w-full items-center gap-3 rounded-full border border-violet-600/25 bg-gradient-to-r from-card via-card to-violet-100/65 px-3 py-2 shadow-lg shadow-violet-900/10 backdrop-blur-sm dark:border-violet-500/30 dark:to-violet-950/60 dark:shadow-black/40"
            >
              <p className="truncate text-xs">
                <span className="font-semibold">Clock:</span>{" "}
                <span className="font-mono">IST {istTimeLabel}</span>
              </p>
              <motion.button
                whileTap={{ scale: 0.92 }}
                type="button"
                data-cuelume-toggle=""
                className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-border/70 bg-background/70 hover:bg-secondary/60"
                onClick={() => {
                  openWidget("world-clock");
                  setIsClockMinimized(false);
                }}
                aria-label="Expand world clock widget"
              >
                <ChevronDown className="h-3.5 w-3.5" />
              </motion.button>
            </motion.div>
          ) : (
            <motion.div
              key="clock-card"
              initial={{ opacity: 0, scale: 0.96, y: -10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -10 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="w-full"
            >
              {renderClockCard(() => setIsClockMinimized(true))}
            </motion.div>
          )}
        </AnimatePresence>
      </aside>

      {/* Mobile: compact non-overlapping top-right quick utility triggers aligned with Dynamic Island & Back pill */}
      <div
        hidden={hideShortcuts && !mobilePanel}
        data-cuelume-theme="bubble"
        className="fixed right-3.5 sm:right-4 top-[calc(1.1875rem+env(safe-area-inset-top))] sm:top-[calc(1.3125rem+env(safe-area-inset-top))] z-30 flex md:hidden items-center gap-1 rounded-full border border-white/60 dark:border-white/15 bg-card/85 p-1 shadow-glass backdrop-blur-xl"
      >
        <button
          type="button"
          data-cuelume-toggle=""
          onClick={() => {
            if (mobilePanel !== "currency") openWidget("inr-conversion");
            setMobilePanel(mobilePanel === "currency" ? null : "currency");
          }}
          aria-label="Toggle INR conversion widget"
          aria-expanded={mobilePanel === "currency"}
          className={cn(
            "inline-flex h-7 items-center gap-1 rounded-full px-2 text-[11px] font-semibold transition-colors",
            mobilePanel === "currency"
              ? "bg-primary text-primary-foreground"
              : "text-foreground hover:bg-secondary/60",
          )}
        >
          <ArrowRightLeft className="h-3 w-3" aria-hidden="true" />
          <span>FX</span>
        </button>
        <button
          type="button"
          data-cuelume-toggle=""
          onClick={() => {
            if (mobilePanel !== "clock") openWidget("world-clock");
            setMobilePanel(mobilePanel === "clock" ? null : "clock");
          }}
          aria-label="Toggle world clock widget"
          aria-expanded={mobilePanel === "clock"}
          className={cn(
            "inline-flex h-7 items-center gap-1 rounded-full px-2 text-[11px] font-semibold transition-colors",
            mobilePanel === "clock"
              ? "bg-accent text-accent-foreground"
              : "text-foreground hover:bg-secondary/60",
          )}
        >
          <Clock3 className="h-3 w-3" aria-hidden="true" />
        </button>
      </div>

      {/* Mobile iOS AirPods-style Bottom Drawers for FX & Clock */}
      <MobileBottomDrawer
        open={mobilePanel === "currency"}
        onClose={() => setMobilePanel(null)}
        title="INR Conversion"
        subtitle="Latest available exchange rates"
        className="bg-gradient-to-b from-card/98 via-card/95 to-blue-50/90 dark:to-blue-950/90"
      >
        {renderCurrencyContent("-mobile")}
      </MobileBottomDrawer>

      <MobileBottomDrawer
        open={mobilePanel === "clock"}
        onClose={() => setMobilePanel(null)}
        title="World Clock"
        subtitle="Live time across key regions"
        className="bg-gradient-to-b from-card/98 via-card/95 to-violet-50/90 dark:to-violet-950/90"
      >
        {renderClockContent()}
      </MobileBottomDrawer>
    </>
  );
}
