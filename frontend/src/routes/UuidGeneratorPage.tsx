import { trackToolUsed } from "@/lib/analytics";
import { useMemo, useState } from "react";
import { Check, ChevronRight, Copy, Fingerprint, RefreshCw } from "lucide-react";
import { ToolPageLayout } from "@/components/layout/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isMobileViewport, MobileFullScreenDrawer, useMobileDrawerState } from "@/components/ui/mobile-drawer";
import { useCipherReveal } from "@/hooks/useCipherReveal";

const MAX_UUID_COUNT = 50;
const UUID_PRESERVE_PATTERN = /[\s-]/;

const fallbackUuid = () => {
  const template = "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx";
  return template.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    const value = char === "x" ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
};

const createUuid = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return fallbackUuid();
};

function UuidDrawerList({
  uuids,
  runId,
  copiedRowIdx,
  onCopyRow,
}: {
  uuids: string[];
  runId: number;
  copiedRowIdx: number | null;
  onCopyRow: (idx: number) => void;
}) {
  const { inDrawer, settled } = useMobileDrawerState();
  const { frames, isScrambling } = useCipherReveal(uuids, {
    triggerKey: runId,
    preservePattern: UUID_PRESERVE_PATTERN,
    durationMs: 560,
    ready: inDrawer ? settled : true,
  });

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 px-1">
        <p className="text-xs text-muted-foreground">
          Tap any UUID row to copy it to your clipboard.
        </p>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
            isScrambling
              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
              : "bg-secondary text-muted-foreground"
          }`}
        >
          {isScrambling ? "DECRYPTING" : `${uuids.length} READY`}
        </span>
      </div>
      <ul className="space-y-2">
        {frames.map((row, idx) => {
          const isRowCopied = copiedRowIdx === idx;
          return (
            <li key={idx}>
              <button
                type="button"
                onClick={() => onCopyRow(idx)}
                className="flex min-w-0 w-full items-center justify-between gap-3 rounded-2xl border border-border/70 bg-card/90 px-3.5 py-3 text-left font-mono text-xs shadow-2xs active:scale-[0.985] transition-transform"
              >
                <span className="min-w-0 flex-1 break-all tabular-nums">
                  <span className="text-foreground">{row.resolved}</span>
                  {row.cipher ? (
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{row.cipher}</span>
                  ) : null}
                </span>
                <span className="shrink-0 text-muted-foreground">
                  {isRowCopied ? (
                    <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function UuidGeneratorPage() {
  const [countInput, setCountInput] = useState("5");
  const [uuids, setUuids] = useState<string[]>(() => Array.from({ length: 5 }, () => createUuid()));
  const [copied, setCopied] = useState(false);
  const [copiedRowIdx, setCopiedRowIdx] = useState<number | null>(null);
  const [spinCount, setSpinCount] = useState(0);
  const [runId, setRunId] = useState(1);
  const [isResultDrawerOpen, setIsResultDrawerOpen] = useState(false);

  const { frames, isScrambling } = useCipherReveal(uuids, {
    triggerKey: runId,
    preservePattern: UUID_PRESERVE_PATTERN,
    durationMs: 480,
  });

  const parsedCount = useMemo(() => {
    const numericValue = Number.parseInt(countInput, 10);
    if (Number.isNaN(numericValue)) return 1;
    return Math.min(Math.max(numericValue, 1), MAX_UUID_COUNT);
  }, [countInput]);

  const generate = () => {
    trackToolUsed("uuid-generator");
    setUuids(Array.from({ length: parsedCount }, () => createUuid()));
    setCopied(false);
    setCopiedRowIdx(null);
    setSpinCount((c) => c + 1);
    setRunId((id) => id + 1);
    if (isMobileViewport()) setIsResultDrawerOpen(true);
  };

  const generateSingle = () => {
    trackToolUsed("uuid-generator");
    setCountInput("1");
    setUuids([createUuid()]);
    setCopied(false);
    setCopiedRowIdx(null);
    setSpinCount((c) => c + 1);
    setRunId((id) => id + 1);
    if (isMobileViewport()) setIsResultDrawerOpen(true);
  };

  const copyAll = async () => {
    await navigator.clipboard.writeText(uuids.join("\n"));
    trackToolUsed("uuid-generator");
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const copyRow = async (idx: number) => {
    const value = uuids[idx];
    if (!value) return;
    await navigator.clipboard.writeText(value);
    trackToolUsed("uuid-generator");
    setCopiedRowIdx(idx);
    window.setTimeout(() => setCopiedRowIdx((cur) => (cur === idx ? null : cur)), 1400);
  };

  return (
    <ToolPageLayout
      title="UUID Generator"
      description="Generate one or many RFC4122-style UUIDs for IDs, seeds, and test data."
    >
      <section className="grid min-w-0 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Fingerprint className="h-4 w-4" /> Generate
            </CardTitle>
            <CardDescription>Choose how many UUIDs to create per run (1-50).</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="block space-y-2 text-sm">
              <span className="text-muted-foreground">Count</span>
              <input
                type="number"
                data-cuelume-type=""
                data-cuelume-theme="bubble"
                min={1}
                max={MAX_UUID_COUNT}
                value={countInput}
                onChange={(event) => setCountInput(event.target.value)}
                className="h-10 w-full rounded-md border border-input bg-background/50 px-3 text-base sm:text-sm"
                aria-label="UUID count"
              />
            </label>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              <Button onClick={generate} className="col-span-2 sm:col-span-1">
                <RefreshCw
                  className="h-4 w-4 transition-transform duration-300 motion-reduce:transition-none"
                  style={{ transform: `rotate(${spinCount * 180}deg)` }}
                  aria-hidden="true"
                />
                Generate UUIDs
              </Button>
              <Button variant="secondary" onClick={generateSingle}>
                Single UUID
              </Button>
              <Button variant="outline" onClick={() => void copyAll()}>
                {copied ? (
                  <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400 animate-pop-in" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Mobile: Quick card trigger to view generated UUIDs in full-screen drawer */}
        <button
          type="button"
          data-cuelume-tap=""
          onClick={() => setIsResultDrawerOpen(true)}
          className="md:hidden flex min-w-0 max-w-full w-full items-center justify-between gap-3 overflow-hidden rounded-2xl border border-border/70 bg-card/90 p-4 text-left shadow-xs active:scale-[0.99] transition-transform"
        >
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              {uuids.length} UUID{uuids.length === 1 ? "" : "s"} Ready
            </p>
            <p className="mt-0.5 truncate font-mono text-sm text-foreground">
              {uuids[0]}
            </p>
          </div>
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary/80 text-foreground">
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </button>

        <Card className="hidden md:block">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Output</CardTitle>
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium transition-colors ${
                  isScrambling
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : "bg-secondary text-muted-foreground"
                }`}
              >
                {isScrambling ? "DECRYPTING…" : `${uuids.length} READY`}
              </span>
            </div>
            <CardDescription>One UUID per line. Click any row to copy it.</CardDescription>
          </CardHeader>
          <CardContent>
            <div
              role="region"
              aria-label="UUID output"
              className="min-h-[280px] max-h-[380px] overflow-y-auto rounded-2xl border border-input bg-background/60 p-3 font-mono text-sm leading-relaxed shadow-xs"
            >
              <ul className="space-y-1">
                {frames.map((row, idx) => {
                  const isRowCopied = copiedRowIdx === idx;
                  return (
                    <li
                      key={idx}
                      className="group flex items-center justify-between gap-2 rounded-lg px-2 py-1 transition-colors hover:bg-secondary/50"
                    >
                      <span className="select-all truncate tabular-nums">
                        <span className="text-foreground">{row.resolved}</span>
                        {row.cipher && (
                          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{row.cipher}</span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => void copyRow(idx)}
                        aria-label={`Copy UUID ${idx + 1}`}
                        className="shrink-0 rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
                      >
                        {isRowCopied ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </CardContent>
        </Card>
      </section>

      <MobileFullScreenDrawer
        open={isResultDrawerOpen}
        onClose={() => setIsResultDrawerOpen(false)}
        title={`${uuids.length} UUID${uuids.length === 1 ? "" : "s"}`}
        backLabel="Settings"
        rightAction={
          <Button size="sm" variant="outline" onClick={() => void copyAll()} className="h-8 rounded-full px-3 text-xs">
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copied ? "Copied" : "Copy All"}
          </Button>
        }
        footer={
          <Button onClick={generate} className="w-full rounded-full">
            <RefreshCw
              className="h-4 w-4 transition-transform duration-300"
              style={{ transform: `rotate(${spinCount * 180}deg)` }}
              aria-hidden="true"
            />
            Regenerate {parsedCount} UUID{parsedCount === 1 ? "" : "s"}
          </Button>
        }
      >
        <UuidDrawerList
          uuids={uuids}
          runId={runId}
          copiedRowIdx={copiedRowIdx}
          onCopyRow={(idx) => void copyRow(idx)}
        />
      </MobileFullScreenDrawer>
    </ToolPageLayout>
  );
}
