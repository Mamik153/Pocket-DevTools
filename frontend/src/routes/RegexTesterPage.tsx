import { trackToolUsed } from "@/lib/analytics";
import { useEffect, useMemo, useState } from "react";
import { ChevronRight, ScanSearch } from "lucide-react";
import { ToolPageLayout } from "@/components/layout/ToolPageLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MobileFullScreenDrawer } from "@/components/ui/mobile-drawer";
import { Textarea } from "@/components/ui/textarea";

const SAMPLE_TEXT = `Fix bugs fast.
Find TODO notes.
Refactor old modules.`;

export function RegexTesterPage() {
  const [pattern, setPattern] = useState("\\b[A-Z][a-z]+\\b");
  const [flags, setFlags] = useState("g");
  const [text, setText] = useState(SAMPLE_TEXT);
  const [isMatchesDrawerOpen, setIsMatchesDrawerOpen] = useState(false);

  const [edited, setEdited] = useState(false);
  const result = useMemo(() => {
    try {
      const regex = new RegExp(pattern, flags);
      const entries: Array<{ value: string; index: number }> = [];

      if (regex.global) {
        let match: RegExpExecArray | null = regex.exec(text);
        while (match) {
          entries.push({ value: match[0], index: match.index ?? 0 });

          if (match[0] === "") {
            regex.lastIndex += 1;
          }

          match = regex.exec(text);
        }
      } else {
        const match = regex.exec(text);
        if (match) {
          entries.push({ value: match[0], index: match.index ?? 0 });
        }
      }

      return {
        error: null,
        matches: entries
      };
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : "Invalid regular expression.",
        matches: [] as Array<{ value: string; index: number }>
      };
    }
  }, [flags, pattern, text]);

  useEffect(() => {
    if (edited && !result.error) trackToolUsed("regex-tester");
  }, [edited, result.error]);

  return (
    <ToolPageLayout
      title="Regex Tester"
      description="Try regular expressions against sample text and inspect exact match positions."
    >
      <section className="grid min-w-0 gap-4 lg:grid-cols-12" onChangeCapture={() => setEdited(true)}>
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ScanSearch className="h-4 w-4" /> Test Input
            </CardTitle>
            <CardDescription>Set pattern/flags and live-test against your text.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-2 text-sm">
                <span className="text-muted-foreground">Pattern</span>
                <input
                  data-cuelume-type=""
                  data-cuelume-theme="bubble"
                  value={pattern}
                  onChange={(event) => setPattern(event.target.value)}
                  className="h-10 w-full rounded-md border border-input bg-background/50 px-3 font-mono text-base md:text-sm"
                  aria-label="Regex pattern"
                />
              </label>
              <label className="space-y-2 text-sm">
                <span className="text-muted-foreground">Flags (gimsyu)</span>
                <input
                  data-cuelume-type=""
                  data-cuelume-theme="bubble"
                  value={flags}
                  onChange={(event) => setFlags(event.target.value)}
                  className="h-10 w-full rounded-md border border-input bg-background/50 px-3 font-mono text-base md:text-sm"
                  aria-label="Regex flags"
                />
              </label>
            </div>

            <Textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              className="h-[200px] md:h-[260px] font-mono text-base md:text-sm"
              aria-label="Regex test text"
            />
          </CardContent>
        </Card>

        {/* Mobile: Quick card trigger to inspect matches in full-screen drawer */}
        <button
          type="button"
          data-cuelume-tap=""
          onClick={() => setIsMatchesDrawerOpen(true)}
          className="md:hidden flex min-w-0 max-w-full w-full items-center justify-between gap-3 overflow-hidden rounded-2xl border border-border/70 bg-card/90 p-4 text-left shadow-xs active:scale-[0.99] transition-transform"
        >
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              {result.error ? "Regex Error" : `${result.matches.length} Match${result.matches.length === 1 ? "" : "es"}`}
            </p>
            <p className="mt-0.5 truncate font-mono text-sm text-foreground">
              {result.error
                ? result.error
                : result.matches.length > 0
                  ? result.matches.slice(0, 3).map((m) => m.value).join(", ")
                  : "No matches found"}
            </p>
          </div>
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary/80 text-foreground">
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </button>

        <Card className="hidden md:block lg:col-span-5">
          <CardHeader>
            <CardTitle>Matches</CardTitle>
            <CardDescription>
              {result.error ? "Regex error detected." : `${result.matches.length} match(es) found.`}
            </CardDescription>
          </CardHeader>
          <CardContent className="max-h-[420px] space-y-2 overflow-y-auto">
            {result.error ? <p className="text-sm text-rose-700 dark:text-rose-400">{result.error}</p> : null}
            {!result.error && result.matches.length === 0 ? (
              <p className="text-sm text-muted-foreground">No matches.</p>
            ) : null}
            {result.matches.map((match, index) => (
              <div key={`${match.value}-${match.index}-${index}`} className="rounded-md border border-border/70 bg-secondary/20 p-2">
                <p className="font-mono text-xs text-muted-foreground">Index {match.index}</p>
                <p className="font-mono text-sm">{match.value}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>

      <MobileFullScreenDrawer
        open={isMatchesDrawerOpen}
        onClose={() => setIsMatchesDrawerOpen(false)}
        title={result.error ? "Regex Error" : `${result.matches.length} Matches`}
        backLabel="Pattern"
      >
        <div className="space-y-2.5">
          {result.error ? (
            <p className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              {result.error}
            </p>
          ) : result.matches.length === 0 ? (
            <p className="rounded-2xl border border-border/70 bg-card/90 p-4 text-sm text-muted-foreground">
              No matches found for this pattern.
            </p>
          ) : (
            result.matches.map((match, index) => (
              <div
                key={`${match.value}-${match.index}-${index}`}
                className="flex items-center justify-between gap-3 rounded-2xl border border-border/70 bg-card/90 px-4 py-3 shadow-2xs"
              >
                <p className="min-w-0 flex-1 truncate font-mono text-sm text-foreground">
                  {match.value || "(empty match)"}
                </p>
                <span className="shrink-0 rounded-full bg-secondary px-2.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                  @{match.index}
                </span>
              </div>
            ))
          )}
        </div>
      </MobileFullScreenDrawer>
    </ToolPageLayout>
  );
}
