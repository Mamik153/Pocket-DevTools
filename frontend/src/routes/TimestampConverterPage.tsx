import { trackToolUsed } from "@/lib/analytics";
import { useMemo, useState } from "react";
import { CalendarIcon, Check, Clock3, Copy } from "lucide-react";
import { ToolPageLayout } from "@/components/layout/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const nowMs = Date.now();

const pad = (value: number) => value.toString().padStart(2, "0");

const toDateInputValue = (date: Date) => {
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  return `${year}-${month}-${day}`;
};

const toTimeInputValue = (date: Date) => {
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  const seconds = pad(date.getSeconds());
  return `${hours}:${minutes}:${seconds}`;
};

export function TimestampConverterPage() {
  const initialDate = new Date(nowMs);
  const [epochInput, setEpochInput] = useState(nowMs.toString());
  const [timeInput, setTimeInput] = useState(toTimeInputValue(initialDate));
  const [selectedDate, setSelectedDate] = useState<Date>(initialDate);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [epochError, setEpochError] = useState<string | null>(null);
  const [dateError, setDateError] = useState<string | null>(null);
  const [convertedEpoch, setConvertedEpoch] = useState<number | null>(null);
  const [copiedKey, setCopiedKey] = useState<"human" | "epoch" | null>(null);

  const copyText = async (key: "human" | "epoch", value: string) => {
    if (!value) return;
    await navigator.clipboard.writeText(value);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1600);
  };
  const dateInput = useMemo(() => toDateInputValue(selectedDate), [selectedDate]);
  const dateLabel = useMemo(
    () => selectedDate.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" }),
    [selectedDate],
  );

  const humanReadable = useMemo(() => {
    const numericValue = Number(epochInput.trim());
    if (!Number.isFinite(numericValue)) {
      return "";
    }

    const assumedMilliseconds = numericValue < 1_000_000_000_000 ? numericValue * 1000 : numericValue;
    const date = new Date(assumedMilliseconds);
    if (Number.isNaN(date.getTime())) {
      return "";
    }

    return date.toString();
  }, [epochInput]);

  const convertEpochToDate = () => {
    const numericValue = Number(epochInput.trim());
    if (!Number.isFinite(numericValue)) {
      setEpochError("Epoch value must be numeric.");
      return;
    }

    const assumedMilliseconds = numericValue < 1_000_000_000_000 ? numericValue * 1000 : numericValue;
    const date = new Date(assumedMilliseconds);
    if (Number.isNaN(date.getTime())) {
      setEpochError("Epoch value is out of range.");
      return;
    }

    const localDateOnly = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    setTimeInput(toTimeInputValue(date));
    setSelectedDate(localDateOnly);
    setEpochError(null);
    trackToolUsed("timestamp-converter");
  };

  const convertDateToEpoch = () => {
    const dateValue = toDateInputValue(selectedDate);
    const date = new Date(`${dateValue}T${timeInput}`);
    if (Number.isNaN(date.getTime())) {
      setDateError("Date value is invalid.");
      return;
    }

    const ms = date.getTime();
    setEpochInput(ms.toString());
    setConvertedEpoch(ms);
    setDateError(null);
    trackToolUsed("timestamp-converter");
  };

  return (
    <ToolPageLayout
      title="Timestamp Converter"
      description="Convert epoch timestamps and local date-time values in both directions."
    >
      <section className="grid min-w-0 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock3 className="h-4 w-4" /> Epoch to Date
            </CardTitle>
            <CardDescription>Supports seconds or milliseconds input.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="block space-y-2 text-sm">
              <span className="text-muted-foreground">Epoch</span>
              <Input
                value={epochInput}
                onChange={(event) => setEpochInput(event.target.value)}
                className="font-mono"
                aria-label="Epoch input"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <Button onClick={convertEpochToDate}>To Date</Button>
            </div>
            {epochError ? <p className="text-sm text-rose-700 dark:text-rose-400" role="alert">{epochError}</p> : null}
            {humanReadable ? (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-secondary/20 p-2.5">
                <p className="min-w-0 flex-1 break-words font-mono text-xs">{humanReadable}</p>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 shrink-0"
                  aria-label="Copy date string"
                  onClick={() => void copyText("human", humanReadable)}
                >
                  {copiedKey === "human" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </Button>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Date to Epoch</CardTitle>
            <CardDescription>Use shadcn inputs for local date and time selection.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2 text-sm sm:col-span-2">
                <span className="text-muted-foreground">Date</span>
                <Popover open={isDatePickerOpen} onOpenChange={setIsDatePickerOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="w-full justify-between text-left font-normal"
                      aria-label="Open date picker"
                    >
                      <span>{dateLabel}</span>
                      <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={selectedDate}
                      onSelect={(value) => {
                        if (!value) return;
                        setSelectedDate(value);
                        setIsDatePickerOpen(false);
                      }}
                      captionLayout="dropdown"
                      startMonth={new Date(1970, 0)}
                      endMonth={new Date(2100, 11)}
                    />
                  </PopoverContent>
                </Popover>
              </div>
              <label className="block space-y-2 text-sm">
                <span className="text-muted-foreground">Time</span>
                <Input
                  type="time"
                  step={1}
                  value={timeInput}
                  onChange={(event) => setTimeInput(event.target.value)}
                  className="font-mono"
                  aria-label="Time input"
                />
              </label>
              <label className="block space-y-2 text-sm">
                <span className="text-muted-foreground">Selected date</span>
                <Input value={dateInput} readOnly className="font-mono" aria-label="Selected date display" />
              </label>
            </div>
            <Button onClick={convertDateToEpoch}>To Epoch (ms)</Button>
            {dateError ? <p className="text-sm text-rose-700 dark:text-rose-400" role="alert">{dateError}</p> : null}
            {convertedEpoch !== null && !dateError ? (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-secondary/20 p-2.5">
                <p className="min-w-0 flex-1 font-mono text-xs tabular-nums">
                  {convertedEpoch} ms · {Math.floor(convertedEpoch / 1000)} s
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 shrink-0"
                  aria-label="Copy epoch milliseconds"
                  onClick={() => void copyText("epoch", convertedEpoch.toString())}
                >
                  {copiedKey === "epoch" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </Button>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </section>
    </ToolPageLayout>
  );
}
