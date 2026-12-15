import { trackToolOpened, trackToolUsed } from "@/lib/analytics";
import { useEffect, useMemo, useState } from "react";
import { play } from "cuelume";
import { Check, ChevronRight, Copy, Split } from "lucide-react";
import { ToolPageLayout } from "@/components/layout/ToolPageLayout";
import { JsonEditorWithLineNumbers } from "@/components/json/JsonEditorWithLineNumbers";
import { JsonScaffoldBuilder } from "@/components/json/JsonScaffoldBuilder";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { isMobileViewport, MobileFullScreenDrawer } from "@/components/ui/mobile-drawer";
import { ToolIcon } from "@/components/home/ToolIcon";
import { MobileOptionList, type MobileOptionItem } from "@/components/ui/mobile-option-list";
import { Textarea } from "@/components/ui/textarea";
import { diffJsonValues } from "@/lib/jsonDiff";
import { convertJsonValueToToon } from "@/lib/jsonToToon";
import { beautifyJson, minifyJson, validateJson } from "@/lib/jsonValidation";
import { cn } from "@/lib/utils";
import type { JsonToolkitMode } from "@/types/jsonToolkit";

interface JsonToolkitProps {
  initialMode?: JsonToolkitMode;
}

type JsonPaneTarget = "left" | "right";

const LEFT_SAMPLE = `{
  "name": "Alice",
  "role": "developer",
  "flags": {
    "beta": true,
    "new_ui": false
  }
}`;

const RIGHT_SAMPLE = `{
  "name": "Alice",
  "role": "lead developer",
  "flags": {
    "beta": false,
    "new_ui": true
  }
}`;

const JSON_TOOLS = {
  compare: "json-compare",
  beautify: "json-beautifier",
  toon: "json-to-toon",
  scaffold: "json-scaffold",
} as const;

const JSON_OPTIONS: MobileOptionItem<JsonToolkitMode>[] = [
  {
    id: "compare",
    title: "Compare JSON",
    description: "Diff two JSON payloads side by side and inspect every change",
    badge: "Diff",
    shortTitle: "Compare",
    icon: "compare-json",
  },
  {
    id: "beautify",
    title: "Beautify & Minify",
    description: "Pretty-print, validate syntax line by line, or compact JSON",
    badge: "Format",
    shortTitle: "Beautify",
    icon: "json-beautifier",
  },
  {
    id: "toon",
    title: "JSON to TOON",
    description: "Convert JSON into token-efficient TOON notation for AI prompts",
    badge: "AI",
    shortTitle: "TOON",
    icon: "json-to-toon",
  },
  {
    id: "scaffold",
    title: "Scaffold Builder",
    description: "Insert starter JSON templates and objects into either editor",
    badge: "Builder",
    shortTitle: "Scaffold",
    icon: "scaffold",
  },
];

function sideTitle(side: JsonPaneTarget): string {
  return side === "left" ? "Left" : "Right";
}

function sideInput(
  side: JsonPaneTarget,
  leftInput: string,
  rightInput: string,
): string {
  return side === "left" ? leftInput : rightInput;
}

export function JsonToolkit({ initialMode = "compare" }: JsonToolkitProps) {
  const [mode, setMode] = useState<JsonToolkitMode>(initialMode);
  const [leftInput, setLeftInput] = useState(LEFT_SAMPLE);
  const [rightInput, setRightInput] = useState(RIGHT_SAMPLE);
  const [comparePressed, setComparePressed] = useState(false);
  const [toolMessage, setToolMessage] = useState<string | null>(null);
  const [toonSource, setToonSource] = useState<JsonPaneTarget>("left");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isCompareDrawerOpen, setIsCompareDrawerOpen] = useState(false);
  const [isToonDrawerOpen, setIsToonDrawerOpen] = useState(false);
  const [mobileOpenMode, setMobileOpenMode] = useState<JsonToolkitMode | null>(null);

  const [toonEdited, setToonEdited] = useState(false);
  const leftValidation = useMemo(() => validateJson(leftInput), [leftInput]);
  const rightValidation = useMemo(() => validateJson(rightInput), [rightInput]);

  const leftIssue = leftValidation.ok ? null : leftValidation.issue;
  const rightIssue = rightValidation.ok ? null : rightValidation.issue;

  const differences = useMemo(() => {
    if (!comparePressed || !leftValidation.ok || !rightValidation.ok) {
      return [];
    }

    return diffJsonValues(leftValidation.value, rightValidation.value);
  }, [comparePressed, leftValidation, rightValidation]);

  const toonResult = useMemo(() => {
    const sourceValidation =
      toonSource === "left" ? leftValidation : rightValidation;

    if (!sourceValidation.ok) {
      return "";
    }

    return convertJsonValueToToon(sourceValidation.value);
  }, [toonSource, leftValidation, rightValidation]);

  useEffect(() => {
    if (toonEdited && toonResult) trackToolUsed("json-to-toon");
  }, [toonEdited, toonResult]);

  const handleSetMode = (nextMode: JsonToolkitMode, mobile = false) => {
    if (mobile || nextMode !== mode) trackToolOpened(JSON_TOOLS[nextMode]);
    setToonEdited(false);
    setMode(nextMode);
    setToolMessage(null);
  };

  const handleLoadSample = () => {
    setToonEdited(false);
    setLeftInput(LEFT_SAMPLE);
    setRightInput(RIGHT_SAMPLE);
    setComparePressed(false);
    setToolMessage(null);
  };

  const copyText = async (key: string, text: string) => {
    if (!text) return;
    if (mode === "toon") trackToolUsed("json-to-toon");
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1600);
  };

  const formatSide = (
    target: JsonPaneTarget,
    action: "beautify" | "minify",
  ) => {
    trackToolUsed("json-beautifier");
    const currentInput = sideInput(target, leftInput, rightInput);
    const result =
      action === "beautify"
        ? beautifyJson(currentInput, 2)
        : minifyJson(currentInput);

    if (!result.ok || typeof result.output !== "string") {
      const issue = result.ok ? null : result.issue;
      setToolMessage(
        issue
          ? `${sideTitle(target)} JSON is malformed at line ${issue.line}, column ${issue.column}.`
          : `${sideTitle(target)} JSON is malformed.`,
      );
      return;
    }

    if (target === "left") {
      setLeftInput(result.output);
    } else {
      setRightInput(result.output);
    }

    setToolMessage(
      `${sideTitle(target)} JSON ${action === "beautify" ? "beautified" : "minified"}.`,
    );
  };

  const insertScaffold = (target: JsonPaneTarget, json: string) => {
    trackToolUsed("json-scaffold");
    if (target === "left") {
      setLeftInput(json);
    } else {
      setRightInput(json);
    }

    setToolMessage(`Scaffold inserted into ${sideTitle(target)} JSON.`);
  };

  const renderCopyButton = (key: string, text: string) => (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={!text}
      onClick={() => void copyText(key, text)}
    >
      {copiedKey === key ? (
        <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
      ) : (
        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      {copiedKey === key ? "Copied" : "Copy"}
    </Button>
  );

  const renderEditorCard = (side: JsonPaneTarget) => {
    const isLeft = side === "left";
    const value = isLeft ? leftInput : rightInput;
    const issue = isLeft ? leftIssue : rightIssue;
    const setValue = isLeft ? setLeftInput : setRightInput;
    const title = isLeft ? "Left JSON" : "Right JSON";

    return (
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              {isLeft && <Split className="h-4 w-4" aria-hidden="true" />}
              {title}
            </CardTitle>
            <div className="flex flex-wrap items-center gap-1.5">
              {mode === "beautify" && (
                <>
                  <Button size="sm" onClick={() => formatSide(side, "beautify")}>
                    Beautify
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => formatSide(side, "minify")}
                  >
                    Minify
                  </Button>
                </>
              )}
              {renderCopyButton(side, value)}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <JsonEditorWithLineNumbers
            label={title}
            ariaLabel={title}
            value={value}
            onChange={(next) => {
              setValue(next);
              setToolMessage(null);
            }}
            issue={issue}
            minHeightClassName="min-h-[300px]"
          />
        </CardContent>
      </Card>
    );
  };

  const openMobileMode = (nextMode: JsonToolkitMode) => {
    handleSetMode(nextMode, true);
    setMobileOpenMode(nextMode);
  };

  const closeMobileDrawer = () => {
    setMobileOpenMode(null);
    play("navigate", { direction: "back", emphasis: "subtle" });
  };

  const renderWorkspaceBody = () => (
    <>

        {/* Compare Results surfaced above the editors once run */}
        {mode === "compare" && comparePressed && (
          <Card className="border-primary/20">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Compare Results</CardTitle>
              <CardDescription>
                {!leftValidation.ok || !rightValidation.ok
                  ? "Fix malformed JSON in highlighted red lines before comparing."
                  : differences.length === 0
                    ? "No differences found. JSON documents match."
                    : `${differences.length} difference${differences.length === 1 ? "" : "s"} found`}
              </CardDescription>
            </CardHeader>
            {differences.length > 0 && (
              <CardContent className="grid gap-2 max-h-60 overflow-y-auto sm:grid-cols-2">
                {differences.map((difference) => (
                  <div
                    key={`${difference.path}-${difference.left}-${difference.right}`}
                    className="min-w-0 rounded-md border border-border/70 bg-secondary/20 p-3"
                  >
                    <p className="font-mono text-xs text-muted-foreground break-all">
                      {difference.path}
                    </p>
                    <p className="text-sm break-words [overflow-wrap:anywhere]">
                      <span className="font-semibold">Left:</span>{" "}
                      <code>{difference.left}</code>
                    </p>
                    <p className="text-sm break-words [overflow-wrap:anywhere]">
                      <span className="font-semibold">Right:</span>{" "}
                      <code>{difference.right}</code>
                    </p>
                  </div>
                ))}
              </CardContent>
            )}
          </Card>
        )}

        {/* Mode-specific side-by-side workspace */}
        {mode === "toon" ? (
          <div className="grid min-w-0 gap-4 lg:grid-cols-2 items-start">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-base">
                    {toonSource === "left" ? "Left JSON" : "Right JSON"} (Source)
                  </CardTitle>
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant={toonSource === "left" ? "default" : "outline"}
                      onClick={() => setToonSource("left")}
                    >
                      Left
                    </Button>
                    <Button
                      size="sm"
                      variant={toonSource === "right" ? "default" : "outline"}
                      onClick={() => setToonSource("right")}
                    >
                      Right
                    </Button>
                    {renderCopyButton(
                      "toon-src",
                      toonSource === "left" ? leftInput : rightInput,
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <JsonEditorWithLineNumbers
                  label={toonSource === "left" ? "Left JSON" : "Right JSON"}
                  ariaLabel="TOON source JSON"
                  value={toonSource === "left" ? leftInput : rightInput}
                  onChange={(next) => {
                    setToonEdited(true);
                    if (toonSource === "left") setLeftInput(next);
                    else setRightInput(next);
                    setToolMessage(null);
                  }}
                  issue={toonSource === "left" ? leftIssue : rightIssue}
                  minHeightClassName="min-h-[340px]"
                />
              </CardContent>
            </Card>

            <button
              type="button"
              data-cuelume-tap=""
              onClick={() => setIsToonDrawerOpen(true)}
              className="md:hidden flex min-w-0 max-w-full w-full items-center justify-between gap-3 overflow-hidden rounded-2xl border border-border/70 bg-card/90 p-4 text-left shadow-xs active:scale-[0.99] transition-transform"
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                  TOON Output
                </p>
                <p className="mt-0.5 truncate font-mono text-sm text-foreground">
                  {toonResult || "Fix malformed JSON to view TOON output"}
                </p>
              </div>
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary/80 text-foreground">
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </button>

            <Card className="hidden md:block">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">TOON Output</CardTitle>
                  {renderCopyButton("toon-out", toonResult)}
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <Textarea
                  value={toonResult}
                  readOnly
                  className={cn(
                    "h-[388px] font-mono text-sm",
                    !toonResult ? "opacity-70" : null,
                  )}
                  aria-label="TOON output"
                  placeholder="Provide valid JSON on the left to generate TOON output."
                />
                {(toonSource === "left" ? leftIssue : rightIssue) ? (
                  <p className="text-sm text-rose-700 dark:text-rose-400">
                    Fix malformed JSON in the selected source to generate TOON output.
                  </p>
                ) : null}
              </CardContent>
            </Card>
          </div>
        ) : mode === "scaffold" ? (
          <div className="space-y-4">
            <JsonScaffoldBuilder
              onInsertLeft={(json) => insertScaffold("left", json)}
              onInsertRight={(json) => insertScaffold("right", json)}
            />
            <div className="grid gap-4 lg:grid-cols-2">
              {renderEditorCard("left")}
              {renderEditorCard("right")}
            </div>
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {renderEditorCard("left")}
            {renderEditorCard("right")}
          </div>
        )}
    </>
  );

  const activeMobileMeta = JSON_OPTIONS.find((item) => item.id === mobileOpenMode);

  return (
    <ToolPageLayout
      title="JSON Toolkit"
      description="One-shot JSON utility for compare, beautify/minify, malformed-line debugging, TOON conversion, and scaffolding."
      className=""
      shouldScroll={true}
    >
      {/* Mobile: Options-first menu -> opens dedicated full-screen workspace */}
      <div className="pb-4">
        <MobileOptionList
          heading="Choose JSON Tool"
          options={JSON_OPTIONS}
          onSelect={openMobileMode}
        />
      </div>

      {/* Desktop: Mode Switcher + Side-by-Side Workspace */}
      <section className="hidden md:block space-y-4 pb-4 max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-3 rounded-2xl md:rounded-xl border border-border bg-card px-3.5 py-3 md:px-4">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 py-0.5">
            {JSON_OPTIONS.map((modeOption) => (
              <Button
                key={modeOption.id}
                size="sm"
                variant={mode === modeOption.id ? "default" : "outline"}
                className="shrink-0 rounded-full md:rounded-lg"
                onClick={() => handleSetMode(modeOption.id)}
              >
                <ToolIcon id={modeOption.icon} className="size-5" />
                {modeOption.shortTitle}
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {toolMessage ? (
              <span className="text-xs sm:text-sm text-primary font-medium">{toolMessage}</span>
            ) : null}
            <Button variant="ghost" size="sm" onClick={handleLoadSample}>
              Load Sample Pair
            </Button>
            {mode === "compare" && (
              <Button
                size="sm"
                onClick={() => {
                  trackToolUsed("json-compare");
                  setComparePressed(true);
                  setToolMessage(null);
                  if (isMobileViewport()) setIsCompareDrawerOpen(true);
                }}
              >
                Run Compare
              </Button>
            )}
          </div>
        </div>

        {renderWorkspaceBody()}
      </section>

      <MobileFullScreenDrawer
        open={mobileOpenMode !== null}
        onClose={closeMobileDrawer}
        title={activeMobileMeta?.title ?? "JSON Studio"}
        backLabel="JSON Tools"
        rightAction={
          mobileOpenMode === "compare" ? (
            <Button
              size="sm"
              onClick={() => {
                trackToolUsed("json-compare");
                setComparePressed(true);
                setToolMessage(null);
                setIsCompareDrawerOpen(true);
              }}
              className="h-8 rounded-full px-3 text-xs"
            >
              Run Compare
            </Button>
          ) : (
            <Button
              size="sm"
              variant="outline"
              onClick={handleLoadSample}
              className="h-8 rounded-full px-3 text-xs"
            >
              Sample
            </Button>
          )
        }
      >
        {mobileOpenMode !== null ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card/85 px-3.5 py-2.5">
              {toolMessage ? (
                <span className="text-xs text-primary font-medium">{toolMessage}</span>
              ) : (
                <span className="text-xs text-muted-foreground">
                  {activeMobileMeta?.description}
                </span>
              )}
              <Button variant="ghost" size="sm" onClick={handleLoadSample} className="shrink-0">
                Load Sample Pair
              </Button>
            </div>

            {renderWorkspaceBody()}
          </div>
        ) : null}
      </MobileFullScreenDrawer>

      <MobileFullScreenDrawer
        open={isCompareDrawerOpen}
        onClose={() => setIsCompareDrawerOpen(false)}
        title="Compare Results"
        backLabel="Editors"
      >
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {!leftValidation.ok || !rightValidation.ok
              ? "Fix malformed JSON in highlighted red lines before comparing."
              : differences.length === 0
                ? "No differences found. JSON documents match."
                : `${differences.length} difference${differences.length === 1 ? "" : "s"} found`}
          </p>
          {differences.map((difference) => (
            <div
              key={`${difference.path}-${difference.left}-${difference.right}`}
              className="rounded-2xl border border-border/70 bg-card/90 p-3.5 space-y-1 shadow-2xs"
            >
              <p className="font-mono text-xs text-muted-foreground">
                {difference.path}
              </p>
              <p className="text-xs">
                <span className="font-semibold text-rose-600 dark:text-rose-400">Left:</span>{" "}
                <code className="break-all">{difference.left}</code>
              </p>
              <p className="text-xs">
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">Right:</span>{" "}
                <code className="break-all">{difference.right}</code>
              </p>
            </div>
          ))}
        </div>
      </MobileFullScreenDrawer>

      <MobileFullScreenDrawer
        open={isToonDrawerOpen}
        onClose={() => setIsToonDrawerOpen(false)}
        title="TOON Output"
        backLabel="Source"
        rightAction={renderCopyButton("toon-drawer", toonResult)}
      >
        <div className="space-y-3">
          <Textarea
            value={toonResult}
            readOnly
            className={cn(
              "h-[60dvh] font-mono text-base",
              !toonResult ? "opacity-70" : null,
            )}
            aria-label="TOON drawer output"
            placeholder="Provide valid JSON in the source editor to generate TOON output."
          />
          {(toonSource === "left" ? leftIssue : rightIssue) ? (
            <p className="text-sm text-rose-700 dark:text-rose-400">
              Fix malformed JSON in the selected source to generate TOON output.
            </p>
          ) : null}
        </div>
      </MobileFullScreenDrawer>
    </ToolPageLayout>
  );
}
