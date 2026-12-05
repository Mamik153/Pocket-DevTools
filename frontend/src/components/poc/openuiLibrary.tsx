import {
  action,
  createLibrary,
  defineAction,
  defineComponent,
  useRenderNode,
  useTriggerAction,
} from "@openuidev/react-lang";
import { z } from "zod/v4";
import { motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  Info,
  Printer,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const triggerIntentAction = defineAction({
  name: "TriggerIntent",
  description: "Run one of the deterministic local tool intents.",
  params: z.object({
    intent: z.string(),
    label: z.string().optional(),
  }),
});

const openModalAction = defineAction({
  name: "OpenModal",
  description: "Open a human-in-the-loop modal for missing parameters or retries.",
  params: z.object({
    modalKind: z.string(),
    artifactId: z.string().optional(),
  }),
});

const downloadArtifactAction = defineAction({
  name: "DownloadArtifact",
  description: "Download a generated binary artifact in the browser.",
  params: z.object({
    artifactId: z.string(),
  }),
});

const printMarkdownAction = defineAction({
  name: "PrintMarkdown",
  description: "Open the print-ready PDF dialog for a rendered markdown artifact.",
  params: z.object({
    artifactId: z.string(),
  }),
});

const copyTextAction = defineAction({
  name: "CopyText",
  description: "Copy generated text output to the clipboard.",
  params: z.object({
    text: z.string(),
    label: z.string().optional(),
  }),
});

const chainMarkdownToPdfAction = defineAction({
  name: "ChainMarkdownToPdf",
  description: "Pipe extracted markdown into the Markdown-to-PDF workflow.",
  params: z.object({
    artifactId: z.string(),
  }),
});

const openToolRouteAction = defineAction({
  name: "OpenToolRoute",
  description: "Navigate to the full dedicated Pocket DevTools page.",
  params: z.object({
    path: z.string(),
  }),
});

const TONE_STYLES = {
  info: {
    container: "border-primary/25 bg-primary/5",
    iconWrap: "bg-primary/12 text-primary",
    Icon: Info,
  },
  success: {
    container: "border-emerald-500/30 bg-emerald-500/5",
    iconWrap: "bg-emerald-500/15 text-emerald-700",
    Icon: CheckCircle2,
  },
  warning: {
    container: "border-amber-500/35 bg-amber-500/8",
    iconWrap: "bg-amber-500/15 text-amber-700",
    Icon: AlertTriangle,
  },
  error: {
    container: "border-destructive/35 bg-destructive/8",
    iconWrap: "bg-destructive/15 text-destructive",
    Icon: ShieldAlert,
  },
  neutral: {
    container: "border-border/80 bg-card/85",
    iconWrap: "bg-secondary text-foreground",
    Icon: Sparkles,
  },
} as const;

const NoticeCard = defineComponent({
  name: "NoticeCard",
  description: "Compact status or prompt card with an optional human-in-the-loop trigger.",
  props: z.object({
    tone: z.enum(["info", "success", "warning", "error", "neutral"]),
    title: z.string(),
    message: z.string(),
    actionLabel: z.string().optional(),
    action: action().optional(),
  }),
  component: ({ props }) => {
    const triggerAction = useTriggerAction();
    const prefersReducedMotion = useReducedMotion();
    const style = TONE_STYLES[props.tone] ?? TONE_STYLES.info;
    const ToneIcon = style.Icon;

    return (
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 8, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 360, damping: 28 }}
        className={cn(
          "rounded-2xl border px-4 py-3.5 shadow-2xs backdrop-blur-xs transition-colors",
          style.container,
        )}
      >
        <div className="flex items-start gap-3">
          <span
            className={cn(
              "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl",
              style.iconWrap,
            )}
          >
            <ToneIcon className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <h3 className="text-sm font-semibold text-foreground leading-snug">
              {props.title}
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {props.message}
            </p>
            {props.actionLabel && props.action && (
              <div className="pt-2">
                <Button
                  type="button"
                  size="sm"
                  variant={props.tone === "error" || props.tone === "warning" ? "default" : "secondary"}
                  onClick={() => void triggerAction(props.actionLabel ?? "Open", undefined, props.action)}
                >
                  {props.actionLabel}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            )}
          </div>
        </div>
      </motion.div>
    );
  },
});

const ResultCard = defineComponent({
  name: "ResultCard",
  description: "Displays completed tool output with download/print/follow-up actions.",
  props: z.object({
    title: z.string(),
    subtitle: z.string(),
    badge: z.string(),
    summary: z.string(),
    primaryLabel: z.string(),
    primaryAction: action(),
    secondaryLabel: z.string().optional(),
    secondaryAction: action().optional(),
  }),
  component: ({ props }) => {
    const triggerAction = useTriggerAction();
    const prefersReducedMotion = useReducedMotion();
    const isPrintAction = props.primaryLabel.toLowerCase().includes("print");

    return (
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 10, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 340, damping: 26 }}
        className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/6 via-card/90 to-card/95 p-4 shadow-xs"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-3 min-w-0">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700">
              <CheckCircle2 className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate text-sm font-semibold text-foreground">
                  {props.title}
                </h3>
                <Badge variant="secondary" className="text-[11px]">
                  {props.badge}
                </Badge>
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                {props.subtitle}
              </p>
            </div>
          </div>
        </div>

        <p className="mt-2.5 text-xs sm:text-sm text-muted-foreground leading-relaxed">
          {props.summary}
        </p>

        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => void triggerAction(props.primaryLabel, undefined, props.primaryAction)}
          >
            {isPrintAction ? (
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {props.primaryLabel}
          </Button>
          {props.secondaryLabel && props.secondaryAction && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                void triggerAction(props.secondaryLabel ?? "Continue", undefined, props.secondaryAction)
              }
            >
              {props.secondaryLabel}
            </Button>
          )}
        </div>
      </motion.div>
    );
  },
});

const CodePreviewCard = defineComponent({
  name: "CodePreviewCard",
  description: "Compact monospace preview card for formatted JSON, generated secrets, or markdown.",
  props: z.object({
    title: z.string(),
    language: z.string(),
    code: z.string(),
    copyLabel: z.string(),
    copyAction: action(),
    followUpLabel: z.string().optional(),
    followUpAction: action().optional(),
  }),
  component: ({ props }) => {
    const triggerAction = useTriggerAction();
    const prefersReducedMotion = useReducedMotion();
    const previewLines = props.code.split("\n");
    const clipped =
      previewLines.length > 14
        ? `${previewLines.slice(0, 14).join("\n")}\n… (${previewLines.length - 14} more lines)`
        : props.code;

    return (
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 10, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 340, damping: 26 }}
        className="overflow-hidden rounded-2xl border border-border/80 bg-card/95 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-secondary/45 px-3.5 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <FileCode2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="truncate text-xs font-semibold text-foreground">{props.title}</span>
            <Badge variant="outline" className="font-mono text-[10px] uppercase">
              {props.language}
            </Badge>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="h-7 px-2.5 text-xs"
              onClick={() => void triggerAction(props.copyLabel, undefined, props.copyAction)}
            >
              <Copy className="h-3 w-3" aria-hidden="true" />
              {props.copyLabel}
            </Button>
            {props.followUpLabel && props.followUpAction && (
              <Button
                type="button"
                size="sm"
                className="h-7 px-2.5 text-xs"
                onClick={() =>
                  void triggerAction(props.followUpLabel ?? "Next", undefined, props.followUpAction)
                }
              >
                {props.followUpLabel}
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Button>
            )}
          </div>
        </div>
        <pre className="max-h-60 overflow-auto bg-stone-950 p-3.5 font-mono text-xs leading-relaxed text-stone-100">
          <code>{clipped}</code>
        </pre>
      </motion.div>
    );
  },
});

const QuickActionItem = defineComponent({
  name: "QuickActionItem",
  description: "Predefined clickable task chip for non-chatty interaction.",
  props: z.object({
    label: z.string(),
    hint: z.string(),
    badge: z.string(),
    action: action(),
  }),
  component: ({ props }) => {
    const triggerAction = useTriggerAction();
    const prefersReducedMotion = useReducedMotion();
    return (
      <motion.button
        type="button"
        data-cuelume-tap=""
        whileHover={prefersReducedMotion ? undefined : { y: -2, scale: 1.01 }}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
        transition={{ type: "spring", stiffness: 420, damping: 28 }}
        onClick={() => void triggerAction(props.label, undefined, props.action)}
        className="group flex w-full flex-col items-start justify-between gap-1 rounded-xl border border-border/80 bg-card/90 p-3 text-left transition-colors hover:border-primary/45 hover:bg-primary/5 hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="flex w-full items-center justify-between gap-2">
          <span className="text-xs sm:text-sm font-semibold text-foreground group-hover:text-primary">
            {props.label}
          </span>
          <Badge variant="secondary" className="shrink-0 text-[10px]">
            {props.badge}
          </Badge>
        </div>
        <span className="text-[11px] text-muted-foreground leading-snug">{props.hint}</span>
      </motion.button>
    );
  },
});

const QuickActionGrid = defineComponent({
  name: "QuickActionGrid",
  description: "Grid of predefined quick actions.",
  props: z.object({
    heading: z.string(),
    items: z.array(QuickActionItem.ref),
  }),
  component: ({ props }) => {
    const renderNode = useRenderNode();
    const prefersReducedMotion = useReducedMotion();
    return (
      <div className="space-y-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {props.heading}
        </p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {props.items.map((item, idx) => (
            <motion.div
              key={idx}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.04, type: "spring", stiffness: 360, damping: 26 }}
            >
              {renderNode(item)}
            </motion.div>
          ))}
        </div>
      </div>
    );
  },
});

const Stack = defineComponent({
  name: "Stack",
  description: "Root vertical layout stack for OpenUI responses.",
  props: z.object({
    children: z.array(
      z.union([
        NoticeCard.ref,
        ResultCard.ref,
        CodePreviewCard.ref,
        QuickActionGrid.ref,
      ]),
    ),
    gap: z.enum(["sm", "md"]).optional(),
  }),
  component: ({ props }) => {
    const renderNode = useRenderNode();
    return (
      <div className={cn("flex flex-col", props.gap === "sm" ? "gap-2.5" : "gap-3.5")}>
        {props.children.map((child, idx) => (
          <div key={idx}>{renderNode(child)}</div>
        ))}
      </div>
    );
  },
});

export const commandOpenUILibrary = createLibrary({
  root: "Stack",
  components: [
    Stack,
    NoticeCard,
    ResultCard,
    CodePreviewCard,
    QuickActionGrid,
    QuickActionItem,
  ],
  actions: [
    triggerIntentAction,
    openModalAction,
    downloadArtifactAction,
    printMarkdownAction,
    copyTextAction,
    chainMarkdownToPdfAction,
    openToolRouteAction,
  ],
});
