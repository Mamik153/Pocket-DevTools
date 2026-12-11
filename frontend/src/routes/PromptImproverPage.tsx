import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  Info,
  RotateCcw,
  ScanSearch,
  ShieldAlert,
  Sparkles,
  Wrench,
} from "lucide-react";
import { ToolPageLayout } from "@/components/layout/ToolPageLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  isMobileViewport,
  MobileFullScreenDrawer,
} from "@/components/ui/mobile-drawer";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  buildImprovedPrompt,
  getTargetToolOption,
  PROMPT_PRESETS,
  SESSION_STRATEGY_OPTIONS,
  TARGET_TOOL_OPTIONS,
  TASK_INTENT_OPTIONS,
  TONE_OPTIONS,
  type ComfyCheckpoint,
  type PromptBuildInput,
  type PromptTaskIntent,
  type SessionStrategyOption,
  type TargetToolId,
} from "@/lib/promptImprover";
import { cn } from "@/lib/utils";

const TOOL_GROUPS = [
  "Coding & IDE Agents",
  "General & Reasoning LLMs",
  "Research & Browser Agents",
  "Image, Video, Voice & Automation",
] as const;

const DEFAULT_INPUT: PromptBuildInput = PROMPT_PRESETS[0].values;

const resolveToneState = (toneValue: string) => {
  if (!toneValue) return { select: "", custom: "" };
  const isPreset = TONE_OPTIONS.some(
    (opt) => opt.value !== "custom" && opt.value === toneValue,
  );
  return isPreset
    ? { select: toneValue, custom: "" }
    : { select: "custom", custom: toneValue };
};

export function PromptImproverPage() {
  const [form, setForm] = useState<PromptBuildInput>(DEFAULT_INPUT);
  const [activePresetId, setActivePresetId] = useState<string | null>(
    PROMPT_PRESETS[0].id,
  );
  const initialTone = resolveToneState(DEFAULT_INPUT.tone);
  const [toneSelectValue, setToneSelectValue] = useState(initialTone.select);
  const [customToneInput, setCustomToneInput] = useState(initialTone.custom);

  const [showAdvancedContext, setShowAdvancedContext] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isOutputDrawerOpen, setIsOutputDrawerOpen] = useState(false);

  const selectedTool = useMemo(
    () => getTargetToolOption(form.targetTool),
    [form.targetTool],
  );

  const effectiveInput: PromptBuildInput = useMemo(
    () => ({
      ...form,
      tone:
        toneSelectValue === "custom" ? customToneInput : toneSelectValue,
    }),
    [customToneInput, form, toneSelectValue],
  );

  const result = useMemo(() => {
    if (!effectiveInput.rawPrompt.trim()) return null;
    return buildImprovedPrompt(effectiveInput);
  }, [effectiveInput]);

  const outputText = result?.prompt ?? "";

  const updateField = <K extends keyof PromptBuildInput>(
    key: K,
    value: PromptBuildInput[K],
  ) => {
    setActivePresetId(null);
    if (key === "rawPrompt" && typeof value === "string" && value.trim()) {
      setError(null);
    }
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const onApplyPreset = (presetId: string) => {
    const preset = PROMPT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setForm(preset.values);
    const toneState = resolveToneState(preset.values.tone);
    setToneSelectValue(toneState.select);
    setCustomToneInput(toneState.custom);
    setActivePresetId(preset.id);
    setError(null);
  };

  const onClearAll = () => {
    setForm({
      ...DEFAULT_INPUT,
      targetTool: form.targetTool,
      taskIntent: "auto",
      rawPrompt: "",
      memoryContext: "",
      persona: "",
      audience: "",
      tone: "",
      length: "",
      outputFormat: "",
      constraints: "",
      contextInput: "",
      examples: "",
      fileScope: "",
      targetSymbol: "",
      startingState: "",
      targetState: "",
      forbiddenActions: "",
      isImageEdit: false,
      visualStyle: "",
      aspectRatio: "",
      negativePrompt: "",
      comfyCheckpoint: "SDXL",
      groundingRequired: false,
      auditableReasoning: false,
      sessionStrategy: "none",
    });
    setToneSelectValue("");
    setCustomToneInput("");
    setActivePresetId(null);
    setError(null);
  };

  const onImprove = () => {
    if (!effectiveInput.rawPrompt.trim()) {
      setError("Enter a rough prompt or existing prompt first.");
      return;
    }
    setError(null);
    if (isMobileViewport()) setIsOutputDrawerOpen(true);
  };

  const onCopyPrompt = async () => {
    if (!outputText) return;
    try {
      await navigator.clipboard.writeText(outputText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Copy failed. Please copy from the output text area manually.");
    }
  };

  const isCodingLike =
    selectedTool.category === "coding-agent" ||
    selectedTool.id === "browser-agent" ||
    selectedTool.id === "workflow-ai";
  const isVisual = selectedTool.category === "visual";
  const isReasoningOnly = selectedTool.id === "reasoning";
  const showWritingFields = !isVisual && !isReasoningOnly;

  const fixedCount =
    result?.diagnostics.filter((d) => d.severity === "fixed").length ?? 0;
  const warningCount =
    result?.diagnostics.filter((d) => d.severity === "warning").length ?? 0;

  return (
    <ToolPageLayout
      shouldScroll={true}
      title="Prompt Improver"
      description="Route rough ideas or messy prompts into agent-ready, copy-paste prompts tailored for Claude Code, Codex, Cursor, o3, Gemini, Midjourney, and more — with anti-pattern diagnostics and credential scrubbing."
    >
      {/* ── Quick Presets Strip ──────────────────────────────────────── */}
      <div className="max-w-7xl mx-auto mb-4 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mr-1">
          Presets:
        </span>
        {PROMPT_PRESETS.map((preset) => {
          const isActive = activePresetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              data-cuelume-tap=""
              onClick={() => onApplyPreset(preset.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                isActive
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border/70 bg-card/80 text-muted-foreground hover:bg-secondary hover:text-foreground",
              )}
            >
              <span>{preset.label}</span>
              <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-secondary-foreground">
                {preset.badge}
              </span>
            </button>
          );
        })}
      </div>

      <section className="grid min-w-0 gap-4 lg:grid-cols-12 max-w-7xl mx-auto items-start">
        {/* ── Left: Draft & Routing Inputs ──────────────────────────── */}
        <Card className="lg:col-span-6">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <ScanSearch className="h-4 w-4" /> Prompt Builder
              </CardTitle>
              <Button variant="ghost" size="sm" onClick={onClearAll}>
                <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                Clear
              </Button>
            </div>
            <CardDescription>
              Pick your target AI agent or model. Output updates live with
              tool-native structure and zero leaked framework filler.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {/* Target Tool + Intent Row */}
            <div className="grid gap-3 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="prompt-improver-tool">
                  Target AI tool
                </FieldLabel>
                <Select
                  value={form.targetTool}
                  onValueChange={(v) => updateField("targetTool", v as TargetToolId)}
                >
                  <SelectTrigger
                    id="prompt-improver-tool"
                    aria-label="Target AI tool"
                  >
                    <SelectValue placeholder="Select target tool" />
                  </SelectTrigger>
                  <SelectContent>
                    {TOOL_GROUPS.map((group) => (
                      <SelectGroup key={group}>
                        <SelectLabel className="text-xs uppercase tracking-wider text-muted-foreground">
                          {group}
                        </SelectLabel>
                        {TARGET_TOOL_OPTIONS.filter(
                          (item) => item.group === group,
                        ).map((item) => (
                          <SelectItem key={item.id} value={item.id}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    ))}
                  </SelectContent>
                </Select>
                <FieldDescription>{selectedTool.shortHint}</FieldDescription>
              </Field>

              <Field>
                <FieldLabel htmlFor="prompt-improver-intent">
                  Task mode
                </FieldLabel>
                <Select
                  value={form.taskIntent}
                  onValueChange={(v) =>
                    updateField("taskIntent", v as PromptTaskIntent)
                  }
                >
                  <SelectTrigger
                    id="prompt-improver-intent"
                    aria-label="Task mode"
                  >
                    <SelectValue placeholder="Select task mode" />
                  </SelectTrigger>
                  <SelectContent>
                    {TASK_INTENT_OPTIONS.map((opt) => (
                      <SelectItem key={opt.id} value={opt.id}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldDescription>
                  {
                    TASK_INTENT_OPTIONS.find((o) => o.id === form.taskIntent)
                      ?.description
                  }
                </FieldDescription>
              </Field>
            </div>

            {/* Core Objective / Prompt Input */}
            <Field>
              <FieldLabel htmlFor="prompt-improver-objective">
                {form.taskIntent === "decompile"
                  ? "Existing prompt to fix / adapt (required)"
                  : form.isImageEdit && isVisual
                    ? "What to change in the reference image (required)"
                    : "Objective / rough prompt (required)"}
              </FieldLabel>
              <Textarea
                id="prompt-improver-objective"
                value={form.rawPrompt}
                onChange={(event) => updateField("rawPrompt", event.target.value)}
                placeholder={
                  form.taskIntent === "decompile"
                    ? "Paste an existing messy prompt to strip anti-patterns and adapt it for the target tool"
                    : isVisual
                      ? "Describe the main subject and action clearly"
                      : "Describe the concrete task or outcome you want"
                }
                className="min-h-[120px] font-mono text-sm"
                aria-label="Objective — raw prompt input"
              />
            </Field>

            {/* Coding / Agentic / Workflow Specific Fields */}
            {isCodingLike && (
              <div className="space-y-3 rounded-2xl border border-border/60 bg-secondary/20 p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Wrench className="h-3.5 w-3.5" /> Scope, State &amp; Stop
                  Conditions
                </p>

                {selectedTool.category === "coding-agent" && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="prompt-improver-file-scope">
                        Files / directory scope
                      </FieldLabel>
                      <Input
                        id="prompt-improver-file-scope"
                        value={form.fileScope}
                        onChange={(e) => updateField("fileScope", e.target.value)}
                        placeholder="e.g. src/auth/login.ts"
                        aria-label="Files or directory scope"
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="prompt-improver-symbol">
                        Function / component
                      </FieldLabel>
                      <Input
                        id="prompt-improver-symbol"
                        value={form.targetSymbol}
                        onChange={(e) =>
                          updateField("targetSymbol", e.target.value)
                        }
                        placeholder="e.g. handleLogin()"
                        aria-label="Target function or component"
                      />
                    </Field>
                  </div>
                )}

                <Field>
                  <FieldLabel htmlFor="prompt-improver-starting-state">
                    {selectedTool.id === "workflow-ai"
                      ? "Trigger app & event"
                      : selectedTool.id === "fullstack-gen"
                        ? "Stack & versions"
                        : "Starting state / current behavior"}
                  </FieldLabel>
                  <Textarea
                    id="prompt-improver-starting-state"
                    value={form.startingState}
                    onChange={(e) =>
                      updateField("startingState", e.target.value)
                    }
                    placeholder={
                      selectedTool.id === "workflow-ai"
                        ? "e.g. Stripe -> invoice.payment_failed webhook"
                        : selectedTool.id === "fullstack-gen"
                          ? "e.g. React 19, TypeScript strict, Tailwind v4"
                          : "e.g. Exact current error, stack trace, or existing behavior"
                    }
                    className="min-h-[70px] font-mono text-sm"
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="prompt-improver-target-state">
                    Done when / acceptance criteria
                  </FieldLabel>
                  <Textarea
                    id="prompt-improver-target-state"
                    value={form.targetState}
                    onChange={(e) => updateField("targetState", e.target.value)}
                    placeholder="e.g. Unit tests pass, returns 401 on expired JWT, npm run build succeeds"
                    className="min-h-[70px] font-mono text-sm"
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="prompt-improver-forbidden">
                    Do NOT touch / stop triggers
                  </FieldLabel>
                  <Textarea
                    id="prompt-improver-forbidden"
                    value={form.forbiddenActions}
                    onChange={(e) =>
                      updateField("forbiddenActions", e.target.value)
                    }
                    placeholder="One per line, e.g. package.json, .env, DB schema"
                    className="min-h-[68px] font-mono text-sm"
                  />
                </Field>

                {(form.targetTool === "claude-code" ||
                  form.targetTool === "codex" ||
                  form.targetTool === "cline-devin") && (
                  <Field>
                    <FieldLabel htmlFor="prompt-improver-session-strategy">
                      Session strategy
                    </FieldLabel>
                    <Select
                      value={form.sessionStrategy}
                      onValueChange={(v) =>
                        updateField(
                          "sessionStrategy",
                          v as SessionStrategyOption,
                        )
                      }
                    >
                      <SelectTrigger id="prompt-improver-session-strategy">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {SESSION_STRATEGY_OPTIONS.map((opt) => (
                          <SelectItem key={opt.id} value={opt.id}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                )}
              </div>
            )}

            {/* Visual / Video Specific Fields */}
            {isVisual && (
              <div className="space-y-3 rounded-2xl border border-border/60 bg-secondary/20 p-3.5">
                {form.targetTool !== "video-ai" && (
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">
                        Editing an existing reference image?
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Switches to delta-only editing (keep vs change)
                      </p>
                    </div>
                    <Switch
                      checked={form.isImageEdit}
                      onCheckedChange={(checked) =>
                        updateField("isImageEdit", checked)
                      }
                      aria-label="Editing an existing reference image"
                    />
                  </div>
                )}

                {form.isImageEdit && form.targetTool !== "video-ai" && (
                  <Field>
                    <FieldLabel htmlFor="prompt-improver-keep-same">
                      What to keep exactly the same
                    </FieldLabel>
                    <Input
                      id="prompt-improver-keep-same"
                      value={form.startingState}
                      onChange={(e) =>
                        updateField("startingState", e.target.value)
                      }
                      placeholder="e.g. face, hair, clothing, lighting, background"
                    />
                  </Field>
                )}

                <Field>
                  <FieldLabel htmlFor="prompt-improver-visual-style">
                    {form.targetTool === "video-ai"
                      ? "Camera movement & shot type"
                      : "Style, mood & lighting"}
                  </FieldLabel>
                  <Input
                    id="prompt-improver-visual-style"
                    value={form.visualStyle}
                    onChange={(e) => updateField("visualStyle", e.target.value)}
                    placeholder={
                      form.targetTool === "video-ai"
                        ? "e.g. Slow dolly-in, medium shot, 35mm filmic lighting"
                        : "e.g. cinematic photography, neon reflections, dramatic shadows"
                    }
                  />
                </Field>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="prompt-improver-aspect">
                      Aspect ratio
                    </FieldLabel>
                    <Input
                      id="prompt-improver-aspect"
                      value={form.aspectRatio}
                      onChange={(e) =>
                        updateField("aspectRatio", e.target.value)
                      }
                      placeholder="e.g. 16:9, 1:1, 9:16"
                    />
                  </Field>

                  {form.targetTool === "comfyui-sd" ? (
                    <Field>
                      <FieldLabel htmlFor="prompt-improver-checkpoint">
                        Checkpoint model
                      </FieldLabel>
                      <Select
                        value={form.comfyCheckpoint}
                        onValueChange={(v) =>
                          updateField("comfyCheckpoint", v as ComfyCheckpoint)
                        }
                      >
                        <SelectTrigger id="prompt-improver-checkpoint">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="SDXL">SDXL</SelectItem>
                          <SelectItem value="SD 1.5">SD 1.5</SelectItem>
                          <SelectItem value="Flux">Flux</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                  ) : (
                    <Field>
                      <FieldLabel htmlFor="prompt-improver-length">
                        {form.targetTool === "video-ai"
                          ? "Duration"
                          : "Edit intensity"}
                      </FieldLabel>
                      <Input
                        id="prompt-improver-length"
                        value={form.length}
                        onChange={(e) => updateField("length", e.target.value)}
                        placeholder={
                          form.targetTool === "video-ai"
                            ? "e.g. 5 seconds"
                            : "e.g. subtle / moderate"
                        }
                      />
                    </Field>
                  )}
                </div>

                <Field>
                  <FieldLabel htmlFor="prompt-improver-negative">
                    Negative prompt / exclude
                  </FieldLabel>
                  <Input
                    id="prompt-improver-negative"
                    value={form.negativePrompt}
                    onChange={(e) =>
                      updateField("negativePrompt", e.target.value)
                    }
                    placeholder="e.g. blurry, watermark, extra fingers, distorted text"
                  />
                </Field>
              </div>
            )}

            {/* Writing / General LLM Fields */}
            {showWritingFields && !isCodingLike && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="prompt-improver-persona">
                    Persona / role
                  </FieldLabel>
                  <Input
                    id="prompt-improver-persona"
                    value={form.persona}
                    onChange={(e) => updateField("persona", e.target.value)}
                    placeholder="e.g. Senior distributed systems engineer"
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="prompt-improver-audience">
                    Target audience
                  </FieldLabel>
                  <Input
                    id="prompt-improver-audience"
                    value={form.audience}
                    onChange={(e) => updateField("audience", e.target.value)}
                    placeholder="e.g. Frontend engineers, B2B CFOs"
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="prompt-improver-tone">Tone</FieldLabel>
                  <Select
                    value={toneSelectValue || "__none__"}
                    onValueChange={(v) => {
                      const next = v === "__none__" ? "" : v;
                      setToneSelectValue(next);
                      if (next !== "custom") setCustomToneInput("");
                      setActivePresetId(null);
                    }}
                  >
                    <SelectTrigger id="prompt-improver-tone" aria-label="Tone">
                      <SelectValue placeholder="Auto / optional" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">Auto / Not specified</SelectItem>
                      {TONE_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {toneSelectValue === "custom" && (
                    <Input
                      value={customToneInput}
                      onChange={(e) => {
                        setActivePresetId(null);
                        setCustomToneInput(e.target.value);
                      }}
                      placeholder="e.g. Direct and technical"
                      className="mt-2"
                      aria-label="Custom tone"
                    />
                  )}
                </Field>

                <Field>
                  <FieldLabel htmlFor="prompt-improver-length">
                    Length / pacing
                  </FieldLabel>
                  <Input
                    id="prompt-improver-length"
                    value={form.length}
                    onChange={(e) => updateField("length", e.target.value)}
                    placeholder="e.g. 3 bullets under 20 words each"
                  />
                </Field>
              </div>
            )}

            {/* Output Format (shared for non-visual) */}
            {!isVisual && (
              <Field>
                <FieldLabel htmlFor="prompt-improver-output-format">
                  Output format
                </FieldLabel>
                <Input
                  id="prompt-improver-output-format"
                  value={form.outputFormat}
                  onChange={(e) => updateField("outputFormat", e.target.value)}
                  placeholder="e.g. JSON schema, 3 bullet sections + CTA, changed-file summary"
                />
              </Field>
            )}

            {/* Collapsible Memory, Constraints, Source Context & Guardrails */}
            <div className="rounded-2xl border border-border/60 bg-card/60">
              <button
                type="button"
                onClick={() => setShowAdvancedContext((prev) => !prev)}
                className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-sm font-semibold text-foreground hover:bg-secondary/30 rounded-2xl"
              >
                <span>Memory, Context, Constraints &amp; Guardrails</span>
                {showAdvancedContext ? (
                  <ChevronUp className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                )}
              </button>

              {showAdvancedContext && (
                <div className="space-y-3.5 border-t border-border/50 p-3.5">
                  {!isVisual && (
                    <Field>
                      <FieldLabel htmlFor="prompt-improver-memory">
                        Carry-forward memory (first 30% primacy zone)
                      </FieldLabel>
                      <Textarea
                        id="prompt-improver-memory"
                        value={form.memoryContext}
                        onChange={(e) =>
                          updateField("memoryContext", e.target.value)
                        }
                        placeholder="Prior stack decisions, locked conventions, or what was already tried & failed (one per line)"
                        className="min-h-[72px] font-mono text-sm"
                      />
                    </Field>
                  )}

                  <Field>
                    <FieldLabel htmlFor="prompt-improver-constraints">
                      Constraints (one per line)
                    </FieldLabel>
                    <Textarea
                      id="prompt-improver-constraints"
                      value={form.constraints}
                      onChange={(e) =>
                        updateField("constraints", e.target.value)
                      }
                      placeholder="Soft phrasing like 'avoid X' is automatically upgraded to MUST / NEVER"
                      className="min-h-[76px] font-mono text-sm"
                    />
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="prompt-improver-context">
                      {isVisual
                        ? "Additional scene details"
                        : "Source context / input data"}
                    </FieldLabel>
                    <Textarea
                      id="prompt-improver-context"
                      value={form.contextInput}
                      onChange={(e) =>
                        updateField("contextInput", e.target.value)
                      }
                      placeholder={
                        isVisual
                          ? "Foreground, midground, background details"
                          : "Paste source text, logs, or data (placed before query for Claude/Gemini)"
                      }
                      className="min-h-[76px] font-mono text-sm"
                    />
                  </Field>

                  {!isVisual && (
                    <>
                      <Field>
                        <FieldLabel htmlFor="prompt-improver-examples">
                          Few-shot examples (2–5 edge-case pairs)
                        </FieldLabel>
                        <Textarea
                          id="prompt-improver-examples"
                          value={form.examples}
                          onChange={(e) =>
                            updateField("examples", e.target.value)
                          }
                          placeholder="Input/output pairs when exact format matters"
                          className="min-h-[72px] font-mono text-sm"
                        />
                      </Field>

                      <div className="grid gap-3 sm:grid-cols-2 pt-1">
                        <div className="flex items-center justify-between gap-2 rounded-xl border border-border/50 bg-secondary/20 px-3 py-2">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold">
                              Citation grounding
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              Require [uncertain] over guessing
                            </p>
                          </div>
                          <Switch
                            checked={form.groundingRequired}
                            onCheckedChange={(checked) =>
                              updateField("groundingRequired", checked)
                            }
                            aria-label="Enable citation grounding"
                          />
                        </div>

                        <div className="flex items-center justify-between gap-2 rounded-xl border border-border/50 bg-secondary/20 px-3 py-2">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold">
                              Auditable checks
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              Assumptions &amp; checks, no hidden CoT
                            </p>
                          </div>
                          <Switch
                            checked={form.auditableReasoning}
                            onCheckedChange={(checked) =>
                              updateField("auditableReasoning", checked)
                            }
                            aria-label="Enable auditable verification checks"
                          />
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button onClick={onImprove}>
                <Sparkles className="mr-2 h-4 w-4" />
                Improve Prompt
              </Button>
            </div>
            {error ? <p className="text-sm text-rose-700">{error}</p> : null}
          </CardContent>
        </Card>

        {/* Mobile: Quick card trigger to open Improved Prompt in full-screen drawer */}
        <button
          type="button"
          data-cuelume-tap=""
          onClick={() => setIsOutputDrawerOpen(true)}
          className="md:hidden flex min-w-0 max-w-full w-full items-center justify-between gap-3 overflow-hidden rounded-2xl border border-border/70 bg-card/90 p-4 text-left shadow-xs active:scale-[0.99] transition-transform"
        >
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Ready for {selectedTool.label}
            </p>
            <p className="mt-0.5 truncate font-mono text-sm text-foreground">
              {outputText
                ? outputText.slice(0, 72)
                : "Enter a prompt above to generate"}
            </p>
          </div>
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary/80 text-foreground">
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </button>

        {/* ── Right: Sticky Paste-Ready Output & Diagnostics (desktop) ─ */}
        <div className="hidden md:block lg:col-span-6 lg:sticky lg:top-4 space-y-4">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <CardTitle>Copy-Ready Prompt</CardTitle>
                  <Badge variant="default">{selectedTool.label}</Badge>
                </div>
                <Button
                  variant={copied ? "default" : "outline"}
                  size="sm"
                  onClick={() => void onCopyPrompt()}
                  disabled={!outputText}
                  aria-label={copied ? "Copied" : "Copy prompt"}
                >
                  {copied ? (
                    <Check className="mr-2 h-4 w-4" />
                  ) : (
                    <Copy className="mr-2 h-4 w-4" />
                  )}
                  {copied ? "Copied" : "Copy Prompt"}
                </Button>
              </div>
              {result && (
                <CardDescription className="text-xs leading-relaxed pt-1">
                  <span className="font-semibold text-foreground">
                    Optimization:
                  </span>{" "}
                  {result.strategySummary}
                </CardDescription>
              )}
            </CardHeader>

            <CardContent className="space-y-3">
              {/* Agentic Output Warning */}
              {result?.agenticWarning && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
                  <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                  <p className="leading-relaxed">{result.agenticWarning}</p>
                </div>
              )}

              {/* Setup Note (only when genuinely needed) */}
              {result?.setupNote && (
                <div className="flex items-start gap-2.5 rounded-xl border border-primary/30 bg-primary/5 p-3 text-xs text-foreground">
                  <Info className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
                  <p className="leading-relaxed">
                    <span className="font-semibold">Setup note:</span>{" "}
                    {result.setupNote}
                  </p>
                </div>
              )}

              <Field>
                <FieldLabel htmlFor="prompt-improver-output" className="sr-only">
                  Copy-ready prompt output
                </FieldLabel>
                <Textarea
                  id="prompt-improver-output"
                  value={outputText}
                  readOnly
                  placeholder="Your paste-ready prompt will appear here..."
                  className="min-h-[430px] font-mono text-sm leading-relaxed"
                  aria-label="Improved prompt output"
                />
              </Field>

              {/* Decompiler Analysis Summary */}
              {result?.decompileAnalysis && (
                <div className="rounded-2xl border border-border/60 bg-secondary/20 p-3.5 space-y-2 text-xs">
                  <p className="font-semibold text-foreground">
                    Decompiler Breakdown
                  </p>
                  <div>
                    <span className="font-medium text-muted-foreground">
                      Detected:{" "}
                    </span>
                    {result.decompileAnalysis.detectedComponents.join(" · ")}
                  </div>
                  <div>
                    <span className="font-medium text-muted-foreground">
                      Gaps fixed:{" "}
                    </span>
                    {result.decompileAnalysis.weaknesses.join("; ")}
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-muted-foreground">
                    {result.decompileAnalysis.changesMade.map((change) => (
                      <li key={change}>{change}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Anti-Pattern Diagnostics */}
              {result && result.diagnostics.length > 0 && (
                <div className="rounded-2xl border border-border/60 bg-card/70 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Pattern Diagnostics
                    </span>
                    <div className="flex items-center gap-1.5">
                      {fixedCount > 0 && (
                        <Badge variant="success">
                          {fixedCount} auto-fixed
                        </Badge>
                      )}
                      {warningCount > 0 && (
                        <Badge variant="warning">
                          {warningCount} to tighten
                        </Badge>
                      )}
                    </div>
                  </div>
                  <ul className="space-y-2">
                    {result.diagnostics.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-start gap-2 text-xs leading-snug"
                      >
                        {item.severity === "fixed" ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5 text-emerald-600" />
                        ) : item.severity === "warning" ? (
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-600" />
                        ) : (
                          <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-primary" />
                        )}
                        <div>
                          <p className="font-medium text-foreground">
                            {item.title}
                          </p>
                          <p className="text-muted-foreground">{item.detail}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </section>

      <MobileFullScreenDrawer
        open={isOutputDrawerOpen}
        onClose={() => setIsOutputDrawerOpen(false)}
        title={`Ready for ${selectedTool.label}`}
        backLabel="Draft"
        rightAction={
          <Button
            variant="outline"
            size="sm"
            onClick={() => void onCopyPrompt()}
            disabled={!outputText}
            className="h-8 rounded-full px-3 text-xs"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            {copied ? "Copied" : "Copy"}
          </Button>
        }
      >
        <div className="space-y-3">
          {result && (
            <p className="text-xs text-muted-foreground">
              {result.strategySummary}
            </p>
          )}
          {result?.agenticWarning && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-900 dark:text-amber-200">
              {result.agenticWarning}
            </div>
          )}
          {result?.setupNote && (
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-2.5 text-xs text-foreground">
              <span className="font-semibold">Setup note:</span>{" "}
              {result.setupNote}
            </div>
          )}
          <Textarea
            value={outputText}
            readOnly
            className="min-h-[58dvh] font-mono text-sm"
            aria-label="Improved prompt drawer output"
          />
        </div>
      </MobileFullScreenDrawer>
    </ToolPageLayout>
  );
}
