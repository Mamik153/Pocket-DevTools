export type TargetToolId =
  | "general"
  | "claude"
  | "claude-code"
  | "chatgpt"
  | "codex"
  | "reasoning"
  | "gemini"
  | "grok"
  | "antigravity"
  | "cursor-windsurf"
  | "cline-devin"
  | "github-copilot"
  | "fullstack-gen"
  | "research-agent"
  | "browser-agent"
  | "ollama-local"
  | "midjourney"
  | "dalle"
  | "comfyui-sd"
  | "video-ai"
  | "voice-ai"
  | "workflow-ai";

export type ToolCategory =
  | "coding-agent"
  | "llm"
  | "research-browser"
  | "visual"
  | "audio-workflow";

export type PromptTaskIntent =
  | "auto"
  | "quick"
  | "writing"
  | "multi-step"
  | "analysis"
  | "creative"
  | "decompile";

export type SessionStrategyOption =
  | "none"
  | "new-session"
  | "continue"
  | "subagent"
  | "compact-first";

export type ComfyCheckpoint = "SDXL" | "SD 1.5" | "Flux";

export interface TargetToolOption {
  id: TargetToolId;
  label: string;
  group:
    | "Coding & IDE Agents"
    | "General & Reasoning LLMs"
    | "Research & Browser Agents"
    | "Image, Video, Voice & Automation";
  category: ToolCategory;
  isAgentic: boolean;
  shortHint: string;
}

export const TARGET_TOOL_OPTIONS: readonly TargetToolOption[] = [
  // General & Reasoning LLMs
  {
    id: "general",
    label: "Auto / Any LLM",
    group: "General & Reasoning LLMs",
    category: "llm",
    isAgentic: false,
    shortHint: "Clean structured prompt compatible with any chat LLM",
  },
  {
    id: "claude",
    label: "Claude (claude.ai / API)",
    group: "General & Reasoning LLMs",
    category: "llm",
    isAgentic: false,
    shortHint: "XML-structured sections, context-first ordering, positive rules",
  },
  {
    id: "chatgpt",
    label: "ChatGPT / OpenAI GPT",
    group: "General & Reasoning LLMs",
    category: "llm",
    isAgentic: false,
    shortHint: "Lean Goal, Context, Constraints, Done, and Output contract",
  },
  {
    id: "reasoning",
    label: "OpenAI o3 / o4-mini / DeepSeek-R1",
    group: "General & Reasoning LLMs",
    category: "llm",
    isAgentic: false,
    shortHint: "Ultra-lean goal & constraints with zero CoT scaffolding",
  },
  {
    id: "gemini",
    label: "Gemini (4 Argon / Flash)",
    group: "General & Reasoning LLMs",
    category: "llm",
    isAgentic: false,
    shortHint: "Context-first, strict format lock, explicit citation grounding",
  },
  {
    id: "grok",
    label: "Grok (4.6 / xAI)",
    group: "General & Reasoning LLMs",
    category: "llm",
    isAgentic: false,
    shortHint: "Outcome-focused with search/evidence and stop boundaries",
  },
  {
    id: "ollama-local",
    label: "Ollama / Local LLM (Llama, Mistral, Qwen)",
    group: "General & Reasoning LLMs",
    category: "llm",
    isAgentic: false,
    shortHint: "Flat non-nested prompt with separate System & User blocks",
  },

  // Coding & IDE Agents
  {
    id: "claude-code",
    label: "Claude Code",
    group: "Coding & IDE Agents",
    category: "coding-agent",
    isAgentic: true,
    shortHint: "Scope locks, acceptance criteria, action boundaries, verification",
  },
  {
    id: "codex",
    label: "Codex CLI / ChatGPT Work",
    group: "Coding & IDE Agents",
    category: "coding-agent",
    isAgentic: true,
    shortHint: "Goal, Context, Scope, Constraints, Actions, and Done checks",
  },
  {
    id: "antigravity",
    label: "Antigravity IDE",
    group: "Coding & IDE Agents",
    category: "coding-agent",
    isAgentic: true,
    shortHint: "Outcome brief, plan-first artifact, browser & command checks",
  },
  {
    id: "cursor-windsurf",
    label: "Cursor / Windsurf",
    group: "Coding & IDE Agents",
    category: "coding-agent",
    isAgentic: true,
    shortHint: "Exact file path, function, current vs desired behavior, Done When",
  },
  {
    id: "cline-devin",
    label: "Cline / Devin / SWE-agent",
    group: "Coding & IDE Agents",
    category: "coding-agent",
    isAgentic: true,
    shortHint: "Starting & target state, allowed/forbidden actions, stop triggers",
  },
  {
    id: "github-copilot",
    label: "GitHub Copilot",
    group: "Coding & IDE Agents",
    category: "coding-agent",
    isAgentic: false,
    shortHint: "Inline docstring / function contract with edge cases and limits",
  },
  {
    id: "fullstack-gen",
    label: "Bolt / v0 / Lovable / Figma Make / Stitch",
    group: "Coding & IDE Agents",
    category: "coding-agent",
    isAgentic: true,
    shortHint: "Scoped stack, exact visual specs, and anti-bloat guardrails",
  },

  // Research & Browser Agents
  {
    id: "research-agent",
    label: "Perplexity / Manus AI",
    group: "Research & Browser Agents",
    category: "research-browser",
    isAgentic: true,
    shortHint: "Search/compare mode, deliverable artifact, source grounding",
  },
  {
    id: "browser-agent",
    label: "Browser / Computer-Use Agent",
    group: "Research & Browser Agents",
    category: "research-browser",
    isAgentic: true,
    shortHint: "Outcome-first with strict purchase/form-submit stop gates",
  },

  // Image, Video, Voice & Automation
  {
    id: "midjourney",
    label: "Midjourney",
    group: "Image, Video, Voice & Automation",
    category: "visual",
    isAgentic: false,
    shortHint: "Comma-separated descriptors, --ar/--v/--style flags, --no rules",
  },
  {
    id: "dalle",
    label: "DALL-E 3 / SeeDream",
    group: "Image, Video, Voice & Automation",
    category: "visual",
    isAgentic: false,
    shortHint: "Layered prose composition (or delta edit) with text exclusion",
  },
  {
    id: "comfyui-sd",
    label: "Stable Diffusion / ComfyUI",
    group: "Image, Video, Voice & Automation",
    category: "visual",
    isAgentic: false,
    shortHint: "Weighted Positive + Negative prompt blocks and sampler setup",
  },
  {
    id: "video-ai",
    label: "Video AI (Sora, Runway, Kling, LTX)",
    group: "Image, Video, Voice & Automation",
    category: "visual",
    isAgentic: false,
    shortHint: "Film-shot direction with camera motion, lens, lighting, duration",
  },
  {
    id: "voice-ai",
    label: "Voice AI (ElevenLabs)",
    group: "Image, Video, Voice & Automation",
    category: "audio-workflow",
    isAgentic: false,
    shortHint: "Explicit emotion, pacing, speech rate, and emphasis markers",
  },
  {
    id: "workflow-ai",
    label: "Workflow AI (Zapier, Make, n8n)",
    group: "Image, Video, Voice & Automation",
    category: "audio-workflow",
    isAgentic: true,
    shortHint: "Trigger -> step-by-step action mapping and auth placeholders",
  },
];

export const TASK_INTENT_OPTIONS: readonly {
  id: PromptTaskIntent;
  label: string;
  description: string;
}[] = [
  {
    id: "auto",
    label: "Auto (Smart Route)",
    description: "Silently chooses the cleanest structure for your target tool",
  },
  {
    id: "quick",
    label: "Quick One-Shot",
    description: "Minimal, direct prompt with zero wasted tokens",
  },
  {
    id: "writing",
    label: "Content & Copywriting",
    description: "Rich context, audience, tone, and fillable placeholders",
  },
  {
    id: "multi-step",
    label: "Multi-Step Project",
    description: "Ordered steps, clear end goal, and scope narrowing",
  },
  {
    id: "analysis",
    label: "Logic, Math & Debugging",
    description: "Auditable conclusion, assumptions, evidence, and checks",
  },
  {
    id: "creative",
    label: "Creative & Brand Voice",
    description: "Personality, sharp insight, and controlled variants",
  },
  {
    id: "decompile",
    label: "Fix / Decompile Prompt",
    description: "Strip anti-patterns from an existing prompt and adapt it",
  },
];

export const SESSION_STRATEGY_OPTIONS: readonly {
  id: SessionStrategyOption;
  label: string;
  line: string;
}[] = [
  { id: "none", label: "Auto / Omit", line: "" },
  {
    id: "new-session",
    label: "New session",
    line: "New session — unrelated to prior context, start fresh.",
  },
  {
    id: "continue",
    label: "Continue session",
    line: "Continue — carry forward established decisions and current state.",
  },
  {
    id: "subagent",
    label: "Bounded subagent",
    line: "Subagent — delegate only independent, sizeable investigation with a bounded deliverable.",
  },
  {
    id: "compact-first",
    label: "Compact first",
    line: "Compact first — summarize confirmed decisions, constraints, and current state before starting.",
  },
];

export const TONE_OPTIONS: readonly { value: string; label: string }[] = [
  { value: "Professional", label: "Professional" },
  { value: "Friendly", label: "Friendly" },
  { value: "Formal", label: "Formal" },
  { value: "Casual", label: "Casual" },
  { value: "Technical", label: "Technical" },
  { value: "Concise", label: "Concise" },
  { value: "Enthusiastic", label: "Enthusiastic" },
  { value: "Neutral", label: "Neutral" },
  {
    value: "Professional yet enthusiastic",
    label: "Professional yet enthusiastic",
  },
  { value: "Direct and sharp", label: "Direct and sharp" },
  { value: "custom", label: "Custom…" },
];

export interface PromptBuildInput {
  targetTool: TargetToolId;
  taskIntent: PromptTaskIntent;
  rawPrompt: string;
  // Shared & LLM fields
  memoryContext: string;
  persona: string;
  audience: string;
  tone: string;
  length: string;
  outputFormat: string;
  constraints: string;
  contextInput: string;
  examples: string;
  // Coding / Agentic fields
  fileScope: string;
  targetSymbol: string;
  startingState: string;
  targetState: string;
  forbiddenActions: string;
  // Visual / Media fields
  isImageEdit: boolean;
  visualStyle: string;
  aspectRatio: string;
  negativePrompt: string;
  comfyCheckpoint: ComfyCheckpoint;
  // Guardrail toggles
  groundingRequired: boolean;
  auditableReasoning: boolean;
  sessionStrategy: SessionStrategyOption;
}

export interface PromptDiagnostic {
  id: string;
  patternNumber?: number;
  severity: "fixed" | "warning" | "info";
  title: string;
  detail: string;
}

export interface DecompileSummary {
  detectedComponents: string[];
  weaknesses: string[];
  changesMade: string[];
}

export interface ImprovedPromptResult {
  prompt: string;
  targetTool: TargetToolId;
  targetLabel: string;
  strategySummary: string;
  setupNote: string | null;
  isAgentic: boolean;
  agenticWarning: string | null;
  diagnostics: PromptDiagnostic[];
  autoFixesApplied: string[];
  decompileAnalysis?: DecompileSummary;
}

export interface PromptPreset {
  id: string;
  label: string;
  badge: string;
  description: string;
  icons: readonly string[];
  values: PromptBuildInput;
}

// ---------------------------------------------------------------------------
// Constants & Notices (from prompt-master/SKILL.md)
// ---------------------------------------------------------------------------

export const AGENTIC_OUTPUT_WARNING =
  "This prompt is for an agentic tool with real system access. Review the scope locks, forbidden actions, and stop conditions before pasting. Confirm file paths, directories, and permissions match the actual project.";

export const GROUNDING_RULE_TEXT =
  "Use only information you are certain is accurate. Cite only verifiable sources; if uncertain, write [uncertain] rather than guessing.";

export const AUDITABLE_REASONING_LINES = [
  "1. Conclusion",
  "2. Assumptions",
  "3. Evidence or intermediate results needed to audit the conclusion",
  "4. Verification checks performed",
  "5. Remaining uncertainty, if any",
];

// ---------------------------------------------------------------------------
// Text Normalization & Sanitization Helpers
// ---------------------------------------------------------------------------

export function getTargetToolOption(id: TargetToolId): TargetToolOption {
  return (
    TARGET_TOOL_OPTIONS.find((item) => item.id === id) ?? TARGET_TOOL_OPTIONS[0]
  );
}

const collapseWhitespace = (value: string): string =>
  value.trim().replace(/\s+/g, " ");

const ensureSentencePunctuation = (value: string): string => {
  const normalized = collapseWhitespace(value);
  if (!normalized) return "";
  return /[.!?]$/.test(normalized) ? normalized : `${normalized}.`;
};

const splitLines = (value: string): string[] =>
  value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

const stripBulletPrefix = (line: string): string =>
  line.replace(/^[-*•]\s+/, "").trim();

/**
 * Strengthens weak constraint phrasing ("try to", "please avoid", "should not")
 * into clear signal words ("MUST", "NEVER") per prompt-master Recency Zone rules.
 */
export function strengthenSignalWords(line: string): {
  text: string;
  upgraded: boolean;
} {
  let updated = stripBulletPrefix(line);
  let upgraded = false;

  const replacements: Array<[RegExp, string]> = [
    [/^please\s+/i, ""],
    [/\btry not to\b/gi, "NEVER"],
    [/\bplease avoid\b/gi, "NEVER"],
    [/\bavoid\s+(?=using|adding|touching|modifying|editing|creating|making|including)/gi, "NEVER "],
    [/\bshould not\b/gi, "MUST NOT"],
    [/\bshould never\b/gi, "NEVER"],
    [/\btry to\b/gi, "MUST"],
    [/\bmake sure to\b/gi, "MUST"],
  ];

  for (const [pattern, replacement] of replacements) {
    if (pattern.test(updated)) {
      updated = updated.replace(pattern, replacement);
      upgraded = true;
    }
  }

  updated = updated.replace(/\s{2,}/g, " ").trim();
  if (updated) {
    updated = updated.charAt(0).toUpperCase() + updated.slice(1);
  }
  return { text: updated, upgraded };
}

/**
 * Scrubs API keys, tokens, passwords, and embedded DB connection credentials
 * per prompt-master Credential Safety rules.
 */
export function sanitizeCredentials(text: string): {
  sanitized: string;
  removedCount: number;
} {
  if (!text) return { sanitized: text, removedCount: 0 };

  let sanitized = text;
  let removedCount = 0;

  const patterns: Array<[RegExp, string]> = [
    // OpenAI / Anthropic / Stripe / Google / GitHub / AWS / Slack token formats
    [/\b(?:sk-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{16,})\b/g, "[API_KEY]"],
    [/\b(?:AIza[0-9A-Za-z_-]{20,})\b/g, "[GOOGLE_API_KEY]"],
    [/\b(?:gh[pousr]_[A-Za-z0-9]{20,})\b/g, "[GITHUB_TOKEN]"],
    [/\b(?:AKIA[0-9A-Z]{16})\b/g, "[AWS_ACCESS_KEY_ID]"],
    [/\b(?:xox[baprs]-[0-9A-Za-z-]{12,})\b/g, "[SLACK_TOKEN]"],
    // Bearer tokens
    [/\bBearer\s+[A-Za-z0-9._-]{16,}\b/gi, "Bearer [AUTH_TOKEN]"],
    // Connection strings with embedded username:password@
    [
      /\b((?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/)([^:\s/@]+):([^@\s]+)@/gi,
      "$1[DB_USER]:[DB_PASSWORD]@",
    ],
    // Explicit key=value / secret: value pairs
    [
      /\b((?:api[_-]?key|secret[_-]?key|access[_-]?token|auth[_-]?token|password|passwd|client[_-]?secret)\s*[:=]\s*)(["']?)[^\s"',;]{6,}\2/gi,
      "$1[ENV_VAR_VALUE]",
    ],
  ];

  for (const [regex, replacement] of patterns) {
    sanitized = sanitized.replace(regex, () => {
      removedCount += 1;
      return replacement;
    });
  }

  return { sanitized, removedCount };
}

/**
 * Strips hidden chain-of-thought requests and fabrication-prone meta-reasoning
 * frameworks (ToT, GoT, USC, MoE) per prompt-master Hard Rules.
 */
export function stripHiddenCotAndMetaTechniques(text: string): {
  cleaned: string;
  strippedHiddenCot: boolean;
  strippedMetaTechniques: string[];
} {
  if (!text) {
    return {
      cleaned: text,
      strippedHiddenCot: false,
      strippedMetaTechniques: [],
    };
  }

  let cleaned = text;
  let strippedHiddenCot = false;
  const strippedMetaTechniques: string[] = [];

  const cotPatterns: RegExp[] = [
    /\b(?:please\s+)?think\s+step[- ]by[- ]step\b[.,;!]*/gi,
    /\b(?:show|reveal|print|output|explain)\s+(?:me\s+)?your\s+(?:hidden\s+|private\s+|internal\s+)?(?:chain[- ]of[- ]thought|cot|reasoning\s+trace|internal\s+monologue|scratchpad|thinking\s+process)\b[.,;!]*/gi,
    /\buse\s+chain[- ]of[- ]thought(?:\s+prompting)?\b[.,;!]*/gi,
  ];

  for (const pattern of cotPatterns) {
    if (pattern.test(cleaned)) {
      strippedHiddenCot = true;
      cleaned = cleaned.replace(pattern, "");
    }
  }

  const metaPatterns: Array<[RegExp, string]> = [
    [/\buse\s+tree[- ]of[- ]thought(?:s)?\b[.,;!]*/gi, "Tree of Thought"],
    [/\btree[- ]of[- ]thought(?:s)?\b[.,;!]*/gi, "Tree of Thought"],
    [/\bgraph[- ]of[- ]thought(?:s)?\b[.,;!]*/gi, "Graph of Thought"],
    [/\buniversal\s+self[- ]consistency\b[.,;!]*/gi, "Universal Self-Consistency"],
    [/\bmixture\s+of\s+experts\b[.,;!]*/gi, "Mixture of Experts"],
  ];

  for (const [pattern, label] of metaPatterns) {
    if (pattern.test(cleaned)) {
      if (!strippedMetaTechniques.includes(label)) {
        strippedMetaTechniques.push(label);
      }
      cleaned = cleaned.replace(pattern, "");
    }
  }

  cleaned = cleaned
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([.,;!?])/g, "$1")
    .trim();

  return { cleaned, strippedHiddenCot, strippedMetaTechniques };
}

// ---------------------------------------------------------------------------
// Diagnostic Scanner (based on references/patterns.md — 37 Credit-Killing Patterns)
// ---------------------------------------------------------------------------

export function analyzePromptDiagnostics(
  input: PromptBuildInput,
  sanitizationMeta: {
    removedCredentialsCount: number;
    strippedHiddenCot: boolean;
    strippedMetaTechniques: string[];
    upgradedConstraintCount: number;
  },
): { diagnostics: PromptDiagnostic[]; autoFixesApplied: string[] } {
  const diagnostics: PromptDiagnostic[] = [];
  const autoFixesApplied: string[] = [];
  const tool = getTargetToolOption(input.targetTool);
  const combinedRaw = [
    input.rawPrompt,
    input.contextInput,
    input.constraints,
    input.memoryContext,
  ].join("\n");

  if (sanitizationMeta.removedCredentialsCount > 0) {
    diagnostics.push({
      id: "credential-safety",
      severity: "fixed",
      title: "Credentials scrubbed",
      detail:
        "Removed embedded secrets/keys and replaced them with environment-variable placeholders.",
    });
    autoFixesApplied.push("Scrubbed embedded credentials");
  }

  if (sanitizationMeta.strippedHiddenCot) {
    diagnostics.push({
      id: "hidden-cot",
      patternNumber: 27,
      severity: "fixed",
      title: "Pattern #27: Hidden reasoning request removed",
      detail:
        "Stripped 'chain of thought / think step by step' and replaced with auditable conclusions, assumptions, and checks.",
    });
    autoFixesApplied.push("Removed hidden chain-of-thought request");
  }

  if (sanitizationMeta.strippedMetaTechniques.length > 0) {
    diagnostics.push({
      id: "meta-techniques",
      severity: "fixed",
      title: "High-fabrication meta-technique removed",
      detail: `Removed ${sanitizationMeta.strippedMetaTechniques.join(", ")} (single-prompt simulation increases hallucination risk).`,
    });
    autoFixesApplied.push(
      `Removed ${sanitizationMeta.strippedMetaTechniques.join(", ")}`,
    );
  }

  if (sanitizationMeta.upgradedConstraintCount > 0) {
    diagnostics.push({
      id: "weak-signal-words",
      severity: "fixed",
      title: "Signal words strengthened",
      detail:
        "Upgraded soft modal phrases ('try to', 'avoid', 'should not') to explicit MUST / NEVER rules.",
    });
    autoFixesApplied.push("Strengthened constraint signal words");
  }

  // Pattern #1: Vague task verb
  if (
    /\b(help\s+me\s+with|work\s+on|look\s+at|check\s+this|make\s+it\s+better|improve\s+this)\b/i.test(
      input.rawPrompt,
    )
  ) {
    diagnostics.push({
      id: "vague-verb",
      patternNumber: 1,
      severity: "warning",
      title: "Pattern #1: Vague task verb detected",
      detail:
        "Replace 'help me with' or 'make it better' with a concrete verb (Refactor, Extract, Validate, Write, Compare) and measurable outcome.",
    });
  }

  // Pattern #4: Over-permissive agent
  if (
    /\b(do\s+whatever\s+it\s+takes|fix\s+everything|handle\s+everything\s+yourself)\b/i.test(
      input.rawPrompt,
    )
  ) {
    diagnostics.push({
      id: "over-permissive",
      patternNumber: 4,
      severity: "warning",
      title: "Pattern #4: Over-permissive instruction",
      detail:
        "Added explicit scope boundaries and stop conditions so the agent cannot make unintended edits.",
    });
  }

  // Pattern #5: Emotional fault description
  if (
    /\b(it'?s\s+(?:totally\s+)?broken|nothing\s+works|doesn'?t\s+work\s+at\s+all)\b/i.test(
      input.rawPrompt,
    )
  ) {
    diagnostics.push({
      id: "emotional-task",
      patternNumber: 5,
      severity: "warning",
      title: "Pattern #5: Emotional fault description",
      detail:
        "Include the exact error message, stack trace, or reproduction step in Starting State / Context.",
    });
  }

  // Pattern #6: Build-the-whole-thing
  if (
    /\b(build\s+(?:my|the)\s+entire\s+app|create\s+a\s+complete\s+saas|build\s+everything\s+from\s+scratch)\b/i.test(
      input.rawPrompt,
    )
  ) {
    diagnostics.push({
      id: "build-whole-thing",
      patternNumber: 6,
      severity: "warning",
      title: "Pattern #6: Monolithic 'build the whole thing' scope",
      detail:
        "Split into sequential prompts: Prompt 1 (scaffold), Prompt 2 (core feature), Prompt 3 (polish & tests).",
    });
  }

  // Pattern #7 / #8 / #28: Implicit inter-session reference without Memory Block
  if (
    /\b(as\s+we\s+discussed|continue\s+where\s+we\s+left\s+off|the\s+other\s+thing|you\s+already\s+know)\b/i.test(
      input.rawPrompt,
    ) &&
    !input.memoryContext.trim()
  ) {
    diagnostics.push({
      id: "missing-memory-block",
      patternNumber: 8,
      severity: "warning",
      title: "Pattern #8 / #28: Implicit reference to prior context",
      detail:
        "Fill in Carry-Forward Context (stack, locked decisions, prior failed attempts) so the model does not guess or contradict earlier turns.",
    });
  }

  // Pattern #17: Vague aesthetic adjectives
  if (
    /\b(look\s+professional|clean\s+ui|modern\s+design|make\s+it\s+pretty|sleek\s+ui)\b/i.test(
      input.rawPrompt,
    ) &&
    !/#[0-9a-f]{3,6}|\b\d+px\b/i.test(combinedRaw)
  ) {
    diagnostics.push({
      id: "vague-aesthetics",
      patternNumber: 17,
      severity: "warning",
      title: "Pattern #17: Vague aesthetic adjectives",
      detail:
        "Replace 'clean/professional/modern' with concrete specs: hex palette, font family, spacing unit, and breakpoints.",
    });
  }

  // Pattern #23 / #34 / #35: Coding & Agentic checks
  if (tool.category === "coding-agent") {
    if (
      (input.targetTool === "cursor-windsurf" ||
        input.targetTool === "github-copilot" ||
        input.targetTool === "claude-code") &&
      !input.fileScope.trim()
    ) {
      diagnostics.push({
        id: "missing-file-scope",
        patternNumber: 23,
        severity: "warning",
        title: "Pattern #23 / #34: Missing exact file or directory scope",
        detail:
          "Add exact file paths (e.g. src/auth/login.ts) in Scope so the agent does not edit unrelated files.",
      });
    }

    if (tool.isAgentic && !input.targetState.trim()) {
      diagnostics.push({
        id: "missing-target-state",
        patternNumber: 32,
        severity: "info",
        title: "Pattern #32: Default Done-When criteria applied",
        detail:
          "Added explicit verification defaults. Add your exact test command or acceptance check for tighter results.",
      });
      autoFixesApplied.push("Injected default acceptance & stop boundaries");
    }
  }

  // Pattern #18 / #19: Visual tool checks
  if (tool.category === "visual") {
    if (!input.negativePrompt.trim() && input.targetTool !== "video-ai") {
      diagnostics.push({
        id: "auto-negative-prompt",
        patternNumber: 18,
        severity: "info",
        title: "Pattern #18: Default negative exclusions added",
        detail:
          "Included standard quality exclusions (no blurry artifacts, watermark, distortion) to prevent drift.",
      });
      autoFixesApplied.push("Added default negative prompt exclusions");
    }
  }

  // Pattern #11 / #30: Grounding check for factual/research prompts
  if (
    (input.targetTool === "gemini" ||
      input.targetTool === "research-agent" ||
      input.targetTool === "grok") &&
    !input.groundingRequired
  ) {
    diagnostics.push({
      id: "grounding-recommended",
      patternNumber: 11,
      severity: "info",
      title: "Pattern #11 / #30: Citation grounding available",
      detail:
        "Enable 'Grounding & anti-hallucination' if this prompt asks for facts, citations, or current events.",
    });
  }

  return { diagnostics, autoFixesApplied };
}

// ---------------------------------------------------------------------------
// Intent & Complexity Helpers
// ---------------------------------------------------------------------------

function inferEffectiveIntent(input: PromptBuildInput): PromptTaskIntent {
  if (input.taskIntent !== "auto") return input.taskIntent;

  const text = input.rawPrompt.toLowerCase();
  if (
    /\b(debug|root cause|compare|trade[- ]?off|calculat|analy[sz]e|benchmark|why does|audit)\b/.test(
      text,
    ) ||
    input.auditableReasoning
  ) {
    return "analysis";
  }
  if (
    /\b(step\s*\d|roadmap|plan|prd|architecture|pipeline|migrate|multi-step|phase)\b/.test(
      text,
    )
  ) {
    return "multi-step";
  }
  if (
    /\b(announcement|email|blog|post|copy|headline|landing page|pitch|newsletter|article)\b/.test(
      text,
    )
  ) {
    return "writing";
  }
  if (/\b(brand voice|tagline|slogan|story|script|creative)\b/.test(text)) {
    return "creative";
  }
  if (
    !input.contextInput.trim() &&
    !input.examples.trim() &&
    !input.memoryContext.trim() &&
    !input.constraints.trim() &&
    text.length < 140
  ) {
    return "quick";
  }
  return "writing";
}

function buildMemoryBlockLines(memory: string): string[] {
  const lines = splitLines(memory).map(stripBulletPrefix);
  if (!lines.length) return [];
  return ["## Context (Carry Forward)", ...lines.map((l) => `- ${l}`), ""];
}

function normalizeConstraintsList(
  constraintsRaw: string,
): { lines: string[]; upgradedCount: number } {
  const rawLines = splitLines(constraintsRaw);
  let upgradedCount = 0;
  const lines = rawLines.map((line) => {
    const res = strengthenSignalWords(line);
    if (res.upgraded) upgradedCount += 1;
    return res.text;
  });
  return { lines, upgradedCount };
}

// ---------------------------------------------------------------------------
// Decompiler Mode (Template L — Break down, adapt, simplify, clean)
// ---------------------------------------------------------------------------

function buildDecompiledOutput(
  input: PromptBuildInput,
  cleanedPrompt: string,
  constraintLines: string[],
  tool: TargetToolOption,
): { prompt: string; summary: DecompileSummary; strategy: string } {
  const original = cleanedPrompt;
  const detectedComponents: string[] = [];
  const weaknesses: string[] = [];
  const changesMade: string[] = [];

  if (/\b(you are|act as|role:)\b/i.test(original)) {
    detectedComponents.push("Role / Persona assignment");
  }
  if (/\b(format|json|markdown|bullet|words|sentences|table)\b/i.test(original)) {
    detectedComponents.push("Output format / length spec");
  } else {
    weaknesses.push("Missing explicit output format or length boundary");
    changesMade.push("Added explicit output format contract");
  }
  if (/\b(never|must not|do not|only|scope|constraint)\b/i.test(original)) {
    detectedComponents.push("Constraints / scope boundaries");
  } else {
    weaknesses.push("Missing explicit constraints or scope boundaries");
    changesMade.push("Added positive constraints and scope guardrails");
  }
  if (/\b(done when|accept|verify|test|criteria)\b/i.test(original)) {
    detectedComponents.push("Acceptance / verification criteria");
  } else if (tool.category === "coding-agent") {
    weaknesses.push("Missing binary 'Done When' acceptance criteria");
    changesMade.push("Added binary Done When verification criteria");
  }
  if (original !== input.rawPrompt.trim()) {
    changesMade.push(
      "Stripped hidden chain-of-thought, unsupported meta-techniques, or embedded secrets",
    );
  }
  if (!detectedComponents.length) {
    detectedComponents.push("Core task statement only");
  }
  changesMade.push(`Adapted structure and syntax for ${tool.label}`);

  // Build adapted clean prompt using target tool's native builder with decompile turned into auto
  const adaptedInput: PromptBuildInput = {
    ...input,
    taskIntent: "auto",
  };
  const adapted = routeAndFormatPrompt(
    adaptedInput,
    cleanedPrompt,
    constraintLines,
  );

  return {
    prompt: adapted.prompt,
    summary: {
      detectedComponents,
      weaknesses:
        weaknesses.length > 0
          ? weaknesses
          : ["Redundant phrasing or generic cross-tool structure"],
      changesMade,
    },
    strategy: `Decompiled pasted prompt, fixed structural gaps, and adapted syntax for ${tool.label}.`,
  };
}

// ---------------------------------------------------------------------------
// Tool-Specific Prompt Builders (Templates A–N + SKILL.md Tool Routing)
// ---------------------------------------------------------------------------

function routeAndFormatPrompt(
  input: PromptBuildInput,
  cleanedPrompt: string,
  constraintLines: string[],
): {
  prompt: string;
  strategy: string;
  setupNote: string | null;
} {
  const tool = getTargetToolOption(input.targetTool);
  const effectiveIntent = inferEffectiveIntent(input);
  const memoryLines = buildMemoryBlockLines(input.memoryContext);
  const contextText = input.contextInput.trim();
  const examplesText = input.examples.trim();
  const personaText = input.persona.trim();
  const audienceText = input.audience.trim();
  const toneText = input.tone.trim();
  const lengthText = input.length.trim();
  const outputFormatText = input.outputFormat.trim();
  const fileScopeText = input.fileScope.trim();
  const targetSymbolText = input.targetSymbol.trim();
  const startingStateText = input.startingState.trim();
  const targetStateText = input.targetState.trim();
  const forbiddenLines = splitLines(input.forbiddenActions).map((l) =>
    strengthenSignalWords(l).text,
  );

  // ── 1. Ultra-Lean Reasoning Models (o3 / o4-mini / DeepSeek-R1) ────────
  if (input.targetTool === "reasoning") {
    const lines: string[] = [];
    if (memoryLines.length) lines.push(...memoryLines);

    lines.push("Goal:");
    lines.push(ensureSentencePunctuation(cleanedPrompt));
    lines.push("");

    if (contextText) {
      lines.push("Context:");
      lines.push('"""');
      lines.push(contextText);
      lines.push('"""');
      lines.push("");
    }

    const combinedConstraints = [...constraintLines];
    if (input.groundingRequired) {
      combinedConstraints.push(GROUNDING_RULE_TEXT);
    }
    if (combinedConstraints.length) {
      lines.push("Constraints:");
      for (const c of combinedConstraints) lines.push(`- ${c}`);
      lines.push("");
    }

    if (examplesText) {
      lines.push("Examples:");
      lines.push(examplesText);
      lines.push("");
    }

    const doneParts: string[] = [];
    if (targetStateText) doneParts.push(targetStateText);
    if (outputFormatText) doneParts.push(`Format: ${outputFormatText}`);
    if (lengthText) doneParts.push(`Length: ${lengthText}`);
    if (input.auditableReasoning || effectiveIntent === "analysis") {
      lines.push("Return:");
      lines.push(...AUDITABLE_REASONING_LINES);
    } else if (doneParts.length) {
      lines.push("Output & Done Criteria:");
      for (const part of doneParts) {
        lines.push(`- ${ensureSentencePunctuation(part)}`);
      }
    }

    return {
      prompt: lines.join("\n").trim(),
      strategy:
        "Stripped persona and reasoning scaffolding into a concise goal, constraints, and verification contract for reasoning-native models.",
      setupNote:
        "For DeepSeek-R1, append 'Output only the final answer, no reasoning.' if you want to suppress <think> tags.",
    };
  }

  // ── 2. Visual & Video Tools (Midjourney / DALL-E / ComfyUI / Video) ────
  if (tool.category === "visual") {
    return buildVisualPrompt(input, cleanedPrompt, tool);
  }

  // ── 3. Voice AI (ElevenLabs) ───────────────────────────────────────────
  if (input.targetTool === "voice-ai") {
    const lines: string[] = [
      `Emotion: ${toneText || "Natural, warm, and assured"}`,
      `Pacing: ${lengthText || "Conversational, ~145 WPM with brief pauses between key ideas"}`,
      `Audience Context: ${audienceText || "General listener"}`,
      `Delivery Rules: ${
        constraintLines.length
          ? constraintLines.join("; ")
          : "Use [pause 0.4s] at section transitions; emphasize key product terms naturally"
      }`,
      "",
      "Script:",
      cleanedPrompt,
    ];
    return {
      prompt: lines.join("\n").trim(),
      strategy:
        "Replaced prose style notes with direct vocal delivery parameters (emotion, pacing, pause cues) and script separation.",
      setupNote:
        "Adjust Stability and Similarity Boost sliders directly in ElevenLabs rather than inside the script text.",
    };
  }

  // ── 4. Workflow Automation (Zapier / Make / n8n) ───────────────────────
  if (input.targetTool === "workflow-ai") {
    const lines: string[] = [];
    if (memoryLines.length) lines.push(...memoryLines);
    lines.push(`Goal: ${ensureSentencePunctuation(cleanedPrompt)}`);
    lines.push("");
    lines.push(
      `Trigger: ${startingStateText || "[Trigger app] -> [Trigger event + filter condition]"}`,
    );
    lines.push(
      `Steps & Field Mapping:\n${
        contextText ||
        "1. Parse and validate incoming trigger payload.\n2. Map required fields to target action app.\n3. Handle missing fields or API errors without silent drops."
      }`,
    );
    lines.push("");
    lines.push("Auth & Constraints:");
    lines.push("- Assumes connected apps are already authenticated via OAuth/env credentials.");
    lines.push("- NEVER hardcode API keys, tokens, or webhook secrets inside node fields.");
    for (const c of constraintLines) lines.push(`- ${c}`);
    lines.push("");
    lines.push(
      `Output / Done When: ${
        targetStateText ||
        outputFormatText ||
        "End-to-end test run succeeds with sample payload and expected fields populated."
      }`,
    );

    return {
      prompt: lines.join("\n").trim(),
      strategy:
        "Structured trigger-to-action field mapping with explicit auth assumptions and credential safety.",
      setupNote: null,
    };
  }

  // ── 5. Coding & IDE Agents ─────────────────────────────────────────────
  if (tool.category === "coding-agent") {
    return buildCodingAgentPrompt(
      input,
      cleanedPrompt,
      constraintLines,
      memoryLines,
      {
        fileScopeText,
        targetSymbolText,
        startingStateText,
        targetStateText,
        forbiddenLines,
        contextText,
        examplesText,
        outputFormatText,
        personaText,
      },
    );
  }

  // ── 6. Research & Browser Agents ───────────────────────────────────────
  if (input.targetTool === "research-agent") {
    const lines: string[] = [];
    if (memoryLines.length) lines.push(...memoryLines);
    lines.push(`Goal: ${ensureSentencePunctuation(cleanedPrompt)}`);
    lines.push(`Mode: ${effectiveIntent === "analysis" ? "Analyze & Compare" : "Grounded Search & Synthesis"}`);
    if (audienceText) lines.push(`Audience: ${audienceText}`);
    lines.push("");
    if (contextText) {
      lines.push("Context / Source Scope:");
      lines.push('"""');
      lines.push(contextText);
      lines.push('"""');
      lines.push("");
    }
    lines.push("Verification & Grounding Constraints:");
    lines.push("- " + GROUNDING_RULE_TEXT);
    lines.push("- Flag any data point or date you cannot verify directly.");
    for (const c of constraintLines) lines.push(`- ${c}`);
    lines.push("");
    lines.push(
      `Deliverable Format: ${
        outputFormatText || "Structured report with cited claims and concise executive summary"
      }${lengthText ? ` (${lengthText})` : ""}.`,
    );

    return {
      prompt: lines.join("\n").trim(),
      strategy:
        "Specified search mode, deliverable artifact shape, and mandatory citation grounding to prevent synthesis drift.",
      setupNote: null,
    };
  }

  if (input.targetTool === "browser-agent") {
    const lines: string[] = [];
    if (memoryLines.length) lines.push(...memoryLines);
    lines.push(`Outcome: ${ensureSentencePunctuation(cleanedPrompt)}`);
    lines.push("");
    if (startingStateText || contextText) {
      lines.push(`Starting Context: ${startingStateText || contextText}`);
      lines.push("");
    }
    lines.push("Constraints:");
    if (constraintLines.length) {
      for (const c of constraintLines) lines.push(`- ${c}`);
    } else {
      lines.push("- Research and prepare state only; NEVER make purchases or external edits autonomously.");
    }
    lines.push("");
    lines.push("Stop Conditions (Mandatory):");
    const stopLines = forbiddenLines.length
      ? forbiddenLines
      : [
          "Stop and ask for confirmation before submitting any form, completing any transaction, deleting data, or sending any message.",
        ];
    for (const s of stopLines) lines.push(`- ${s}`);
    lines.push("");
    lines.push(
      `Done When: ${
        targetStateText ||
        outputFormatText ||
        "Target state is verified on screen and summarized with source URLs."
      }`,
    );

    return {
      prompt: lines.join("\n").trim(),
      strategy:
        "Focused on end outcome rather than brittle click-by-click steps, with mandatory stop gates before irreversible actions.",
      setupNote: null,
    };
  }

  // ── 7. Claude (claude.ai / API) — XML-structured + Context-First ───────
  if (input.targetTool === "claude") {
    const lines: string[] = [];
    if (memoryLines.length) {
      lines.push("<carry_forward>");
      for (const l of splitLines(input.memoryContext).map(stripBulletPrefix)) {
        lines.push(`- ${l}`);
      }
      lines.push("</carry_forward>");
      lines.push("");
    }

    // Long-context rule: source documents BEFORE the query
    if (contextText) {
      lines.push("<context>");
      lines.push(contextText);
      lines.push("</context>");
      lines.push("");
    }

    if (personaText) {
      lines.push(`<role>You are a ${personaText.replace(/^you are a\s+/i, "")}.</role>`);
      lines.push("");
    }

    lines.push("<task>");
    lines.push(ensureSentencePunctuation(cleanedPrompt));
    if (audienceText) lines.push(`Audience: ${audienceText}`);
    if (toneText) lines.push(`Tone: ${toneText}`);
    lines.push("</task>");
    lines.push("");

    const allConstraints = [...constraintLines];
    if (input.groundingRequired) allConstraints.push(GROUNDING_RULE_TEXT);
    if (!allConstraints.length) {
      allConstraints.push(
        "Be direct and explicit; state assumptions clearly if input is ambiguous.",
        "Only make changes or claims directly supported by the prompt or provided context.",
      );
    }
    lines.push("<constraints>");
    for (const c of allConstraints) lines.push(`- ${c}`);
    lines.push("</constraints>");
    lines.push("");

    if (examplesText) {
      lines.push("<examples>");
      lines.push(examplesText);
      lines.push("</examples>");
      lines.push("");
    }

    lines.push("<output_format>");
    if (input.auditableReasoning || effectiveIntent === "analysis") {
      lines.push("Return:");
      lines.push(...AUDITABLE_REASONING_LINES);
      lines.push(
        "Keep the rationale concise and decision-relevant; do not expose private reasoning traces.",
      );
    } else {
      lines.push(
        outputFormatText ||
          "Clear, well-structured response tailored to the audience.",
      );
      if (lengthText) lines.push(`Length: ${lengthText}`);
    }
    lines.push("</output_format>");

    return {
      prompt: lines.join("\n").trim(),
      strategy:
        "Wrapped mixed-content sections in XML tags with context placed before the task and explicit positive constraints for Claude.",
      setupNote:
        "For Claude 4.7/5.x API or harness runs, tune the adaptive effort level in settings rather than adding thinking instructions to the prompt.",
    };
  }

  // ── 8. Gemini (4 Argon / Flash) ────────────────────────────────────────
  if (input.targetTool === "gemini") {
    const lines: string[] = [];
    if (memoryLines.length) lines.push(...memoryLines);

    // Source documents first for Gemini's large context window
    if (contextText) {
      lines.push("Source Context:");
      lines.push('"""');
      lines.push(contextText);
      lines.push('"""');
      lines.push("");
    }

    if (personaText) {
      lines.push(`Role: You are a ${personaText.replace(/^you are a\s+/i, "")}.`);
    }
    lines.push(`Task: ${ensureSentencePunctuation(cleanedPrompt)}`);
    if (audienceText) lines.push(`Audience: ${audienceText}`);
    if (toneText) lines.push(`Tone: ${toneText}`);
    lines.push("");

    lines.push("Grounding & Constraints:");
    lines.push("- " + GROUNDING_RULE_TEXT);
    if (contextText) {
      lines.push("- Base your response ONLY on the provided Source Context. Do not extrapolate.");
    }
    for (const c of constraintLines) lines.push(`- ${c}`);
    lines.push("");

    if (examplesText) {
      lines.push("Format Reference Example:");
      lines.push(examplesText);
      lines.push("");
    }

    lines.push("Strict Output Format:");
    if (input.auditableReasoning || effectiveIntent === "analysis") {
      lines.push(...AUDITABLE_REASONING_LINES);
    } else {
      lines.push(
        outputFormatText ||
          "Follow the exact structure requested above with clear section headings.",
      );
      if (lengthText) lines.push(`Length: ${lengthText}`);
    }

    return {
      prompt: lines.join("\n").trim(),
      strategy:
        "Front-loaded source context, locked the output format, and added explicit citation grounding to prevent Gemini extrapolation.",
      setupNote:
        "Set thinking level (low/medium/high) in Google AI Studio or API config instead of hardcoding reasoning steps.",
    };
  }

  // ── 9. Grok (4.6 / xAI) ────────────────────────────────────────────────
  if (input.targetTool === "grok") {
    const lines: string[] = [];
    if (memoryLines.length) lines.push(...memoryLines);
    lines.push("Goal:");
    lines.push(ensureSentencePunctuation(cleanedPrompt));
    lines.push("");
    if (contextText) {
      lines.push("Context / Input:");
      lines.push('"""');
      lines.push(contextText);
      lines.push('"""');
      lines.push("");
    }
    lines.push("Constraints & Evidence:");
    if (input.groundingRequired) {
      lines.push(
        "- Use Web Search or X Search for current facts and cite sources; mark unverified claims [uncertain].",
      );
    }
    for (const c of constraintLines) lines.push(`- ${c}`);
    if (!constraintLines.length && !input.groundingRequired) {
      lines.push("- State assumptions explicitly and avoid unverified claims.");
    }
    lines.push("");
    lines.push("Done / Output:");
    if (input.auditableReasoning || effectiveIntent === "analysis") {
      lines.push(...AUDITABLE_REASONING_LINES);
    } else {
      lines.push(outputFormatText || "Concise, evidence-backed final deliverable.");
      if (lengthText) lines.push(`Length: ${lengthText}`);
    }

    return {
      prompt: lines.join("\n").trim(),
      strategy:
        "Framed as an outcome-focused Grok 4.6 brief with stable front-loaded instructions and explicit evidence rules.",
      setupNote:
        "For Grok API cache reuse, pass prompt_cache_key (Responses API) or x-grok-conv-id (Chat Completions) outside the prompt.",
    };
  }

  // ── 10. Ollama / Local Open-Weight Models ──────────────────────────────
  if (input.targetTool === "ollama-local") {
    const systemRole =
      personaText ||
      "Focused domain specialist who follows output schemas strictly";
    const lines: string[] = [
      "SYSTEM PROMPT (Modelfile / System role):",
      `You are a ${systemRole.replace(/^you are a\s+/i, "")}. Follow the exact output format and constraints below.`,
      "",
      "USER PROMPT:",
      `Task: ${ensureSentencePunctuation(cleanedPrompt)}`,
    ];
    if (audienceText) lines.push(`Audience: ${audienceText}`);
    if (toneText) lines.push(`Tone: ${toneText}`);
    if (contextText) {
      lines.push("");
      lines.push("Input:");
      lines.push(contextText);
    }
    if (constraintLines.length) {
      lines.push("");
      lines.push("Rules:");
      for (const c of constraintLines) lines.push(`- ${c}`);
    }
    if (examplesText) {
      lines.push("");
      lines.push("Example:");
      lines.push(examplesText);
    }
    lines.push("");
    lines.push(
      `Output Format: ${outputFormatText || "Flat, concise response"}${
        lengthText ? ` (${lengthText})` : ""
      }.`,
    );

    return {
      prompt: lines.join("\n").trim(),
      strategy:
        "Flattened hierarchy and separated System vs User prompts so local open-weight models retain coherence.",
      setupNote:
        "Set temperature 0.1 for coding/deterministic JSON or 0.7–0.8 for creative tasks in your Ollama Modelfile.",
    };
  }

  // ── 11. ChatGPT / OpenAI GPT & Auto General LLM (Silent Routing) ───────
  return buildGeneralOrChatGptPrompt(
    input,
    cleanedPrompt,
    constraintLines,
    memoryLines,
    effectiveIntent,
    {
      personaText,
      audienceText,
      toneText,
      lengthText,
      outputFormatText,
      contextText,
      examplesText,
      targetStateText,
    },
  );
}

function buildCodingAgentPrompt(
  input: PromptBuildInput,
  cleanedPrompt: string,
  constraintLines: string[],
  memoryLines: string[],
  fields: {
    fileScopeText: string;
    targetSymbolText: string;
    startingStateText: string;
    targetStateText: string;
    forbiddenLines: string[];
    contextText: string;
    examplesText: string;
    outputFormatText: string;
    personaText: string;
  },
): { prompt: string; strategy: string; setupNote: string | null } {
  const {
    fileScopeText,
    targetSymbolText,
    startingStateText,
    targetStateText,
    forbiddenLines,
    contextText,
    examplesText,
    outputFormatText,
  } = fields;

  // Cursor / Windsurf — Template G (File-Scope)
  if (input.targetTool === "cursor-windsurf") {
    const lines: string[] = [];
    if (memoryLines.length) lines.push(...memoryLines);
    lines.push(`File: ${fileScopeText || "[exact/path/to/file.ext]"}`);
    lines.push(`Function/Component: ${targetSymbolText || "[exact symbol or component name]"}`);
    lines.push("");
    lines.push("Current Behavior:");
    lines.push(startingStateText || contextText || "[Describe exact current behavior or error]");
    lines.push("");
    lines.push("Desired Change:");
    lines.push(ensureSentencePunctuation(cleanedPrompt));
    lines.push("");
    lines.push("Scope:");
    lines.push(`- Only modify ${targetSymbolText || fileScopeText || "the specified target"}.`);
    lines.push(
      `- Do NOT touch: ${
        forbiddenLines.length
          ? forbiddenLines.join("; ")
          : "unrelated files, package.json, .env, or existing public signatures"
      }.`,
    );
    lines.push("");
    lines.push("Constraints:");
    if (constraintLines.length) {
      for (const c of constraintLines) lines.push(`- ${c}`);
    } else {
      lines.push("- Preserve existing type signatures, API contracts, and unrelated comments.");
      lines.push("- NEVER add unrequested dependencies.");
    }
    lines.push("");
    lines.push("Done When:");
    lines.push(
      targetStateText ||
        outputFormatText ||
        "The target behavior works cleanly and existing tests/typechecks pass.",
    );

    return {
      prompt: lines.join("\n").trim(),
      strategy:
        "Anchored to exact file path, target symbol, do-not-touch list, and binary Done When criteria to prevent IDE edit drift.",
      setupNote: null,
    };
  }

  // GitHub Copilot — Inline docstring/contract
  if (input.targetTool === "github-copilot") {
    const lines: string[] = [
      `// Target: ${fileScopeText ? `${fileScopeText} -> ` : ""}${
        targetSymbolText || "[functionSignature(params): ReturnType]"
      }`,
      `// Purpose: ${ensureSentencePunctuation(cleanedPrompt)}`,
    ];
    if (startingStateText || contextText) {
      lines.push(`// Input / Context: ${collapseWhitespace(startingStateText || contextText)}`);
    }
    for (const c of constraintLines) {
      lines.push(`// Constraint: ${c}`);
    }
    if (forbiddenLines.length) {
      lines.push(`// MUST NOT: ${forbiddenLines.join("; ")}`);
    }
    lines.push(
      `// Done When: ${
        targetStateText ||
        outputFormatText ||
        "Handles edge cases cleanly and matches expected return type."
      }`,
    );

    return {
      prompt: lines.join("\n").trim(),
      strategy:
        "Formatted as an unambiguous inline function contract comment ready to paste directly above the target symbol.",
      setupNote: "Paste directly above your function signature or block in the editor.",
    };
  }

  // Claude Code — Template M (Current Claude Task Brief)
  if (input.targetTool === "claude-code") {
    const lines: string[] = [];
    if (memoryLines.length) lines.push(...memoryLines);

    lines.push("## Objective");
    lines.push(ensureSentencePunctuation(cleanedPrompt));
    lines.push("");

    lines.push("## Context");
    const contextParts = [startingStateText, contextText].filter(Boolean);
    lines.push(
      contextParts.length
        ? contextParts.join("\n\n")
        : "[Describe existing files, current behavior, and what was already tried if anything.]",
    );
    lines.push("");

    lines.push("## Target State");
    lines.push(
      targetStateText ||
        "[Specific files updated, observable behavior produced, and verification command passing.]",
    );
    lines.push("");

    lines.push("## Scope");
    lines.push(
      `- Work only in: ${
        fileScopeText
          ? `${fileScopeText}${targetSymbolText ? ` (${targetSymbolText})` : ""}`
          : "[specify exact files/directories]"
      }`,
    );
    lines.push(
      `- Do NOT touch: ${
        forbiddenLines.length
          ? forbiddenLines.join("; ")
          : ".env, lockfiles, CI configs, or unrelated modules"
      }`,
    );
    lines.push("");

    lines.push("## Constraints");
    if (constraintLines.length) {
      for (const c of constraintLines) lines.push(`- ${c}`);
    }
    lines.push(
      "- Only make changes directly requested. Do NOT add unrequested features, refactors, or abstractions.",
    );
    if (input.groundingRequired) lines.push(`- ${GROUNDING_RULE_TEXT}`);
    lines.push("");

    lines.push("## Acceptance Criteria");
    if (targetStateText) {
      for (const line of splitLines(targetStateText).map(stripBulletPrefix)) {
        lines.push(`- [ ] ${line}`);
      }
    } else {
      lines.push("- [ ] Requested behavior implemented within stated file scope");
      lines.push("- [ ] Relevant tests, linter, and build checks pass after final edit");
    }
    lines.push("");

    lines.push("## Action Boundaries");
    lines.push("- Proceed with reversible, in-scope inspection, edits, and local test runs.");
    lines.push(
      "- Stop and ask before deleting any file, adding any dependency, modifying database schemas, or pushing to remote.",
    );
    lines.push("");

    lines.push("## Progress Evidence");
    lines.push(
      "Report progress at meaningful checkpoints only. Ground every completion claim in actual file edits or command/test output.",
    );

    const strategyItem = SESSION_STRATEGY_OPTIONS.find(
      (opt) => opt.id === input.sessionStrategy,
    );
    if (strategyItem && strategyItem.line) {
      lines.push("");
      lines.push("## Session Strategy");
      lines.push(`- ${strategyItem.line}`);
    }

    if (examplesText) {
      lines.push("");
      lines.push("## Reference Examples");
      lines.push(examplesText);
    }

    return {
      prompt: lines.join("\n").trim(),
      strategy:
        "Front-loaded objective, file scope locks, binary acceptance criteria, and mandatory stop boundaries for Claude Code.",
      setupNote:
        "Confirm your selected Claude model and effort level in Claude Code settings; avoid pasting raw secrets.",
    };
  }

  // Codex CLI / ChatGPT Work — Template N (OpenAI Task Brief)
  if (input.targetTool === "codex") {
    const lines: string[] = [];
    if (memoryLines.length) lines.push(...memoryLines);

    lines.push("Goal:");
    lines.push(ensureSentencePunctuation(cleanedPrompt));
    lines.push("");

    lines.push("Context:");
    lines.push(
      [startingStateText, contextText].filter(Boolean).join("\n\n") ||
        "[Relevant files, current behavior, and prior decisions]",
    );
    lines.push("");

    lines.push("Constraints:");
    if (fileScopeText) {
      lines.push(
        `- Scope edits ONLY to: ${fileScopeText}${
          targetSymbolText ? ` (${targetSymbolText})` : ""
        }`,
      );
    }
    if (forbiddenLines.length) {
      lines.push(`- NEVER touch: ${forbiddenLines.join("; ")}`);
    }
    for (const c of constraintLines) lines.push(`- ${c}`);
    if (!constraintLines.length && !forbiddenLines.length) {
      lines.push("- Keep changes strictly scoped to the goal; preserve existing public contracts.");
    }
    lines.push("");

    lines.push("Actions:");
    lines.push(
      "- Authorized: inspect files, edit in-scope code, and run local verification commands.",
    );
    lines.push(
      "- Ask first before: deleting files, adding dependencies, or running external/destructive commands.",
    );
    lines.push("");

    lines.push("Done:");
    lines.push(
      targetStateText ||
        "All acceptance criteria pass and verification commands succeed after the final edit.",
    );
    lines.push("");

    lines.push("Output:");
    lines.push(
      outputFormatText ||
        "Changed-file summary, concise rationale, and exact verification command output.",
    );

    return {
      prompt: lines.join("\n").trim(),
      strategy:
        "Structured as a lean Codex Task Brief with Goal, Scope Constraints, Authorization Boundaries, and Done checks.",
      setupNote:
        "Keep Codex/API reasoning settings outside the prompt text; UI labels like Max/Ultra do not transfer to API parameters.",
    };
  }

  // Antigravity IDE
  if (input.targetTool === "antigravity") {
    const lines: string[] = [];
    if (memoryLines.length) lines.push(...memoryLines);
    lines.push("## Deliverable Outcome");
    lines.push(ensureSentencePunctuation(cleanedPrompt));
    lines.push("");
    if (startingStateText || contextText) {
      lines.push("## Current State & Context");
      lines.push([startingStateText, contextText].filter(Boolean).join("\n\n"));
      lines.push("");
    }
    lines.push("## Scope & Autonomy");
    if (fileScopeText) {
      lines.push(`- Scope work to: ${fileScopeText}${targetSymbolText ? ` (${targetSymbolText})` : ""}`);
    }
    lines.push(
      `- Forbidden: ${
        forbiddenLines.length
          ? forbiddenLines.join("; ")
          : "Do NOT mix unrelated refactors or touch unrelated modules."
      }`,
    );
    lines.push("- Create a brief implementation plan/task list first before large multi-file edits.");
    lines.push("- Ask before running destructive terminal commands or installing new packages.");
    for (const c of constraintLines) lines.push(`- ${c}`);
    lines.push("");
    lines.push("## Verification & Done When");
    lines.push(
      `- ${
        targetStateText ||
        "Relevant tests and production build pass cleanly after final edits."
      }`,
    );
    if (/\b(ui|page|component|layout|css|responsive|frontend)\b/i.test(cleanedPrompt)) {
      lines.push("- After building, verify UI at 375px mobile and 1440px desktop using the browser agent.");
    }

    return {
      prompt: lines.join("\n").trim(),
      strategy:
        "Framed around a single deliverable outcome, plan-before-edit checkpoint, autonomy gate, and responsive browser verification.",
      setupNote: null,
    };
  }

  // Bolt / v0 / Lovable / Figma Make / Stitch
  if (input.targetTool === "fullstack-gen") {
    const lines: string[] = [];
    if (memoryLines.length) lines.push(...memoryLines);
    lines.push("Objective:");
    lines.push(ensureSentencePunctuation(cleanedPrompt));
    lines.push("");
    lines.push("Stack & Component Boundaries:");
    lines.push(
      `- Stack: ${
        startingStateText ||
        "[Specify exact framework, version, styling system — e.g. React 19, TypeScript strict, Tailwind CSS]"
      }`,
    );
    if (fileScopeText) lines.push(`- Components / Routes: ${fileScopeText}`);
    if (contextText) {
      lines.push("");
      lines.push("Visual & UX Spec:");
      lines.push(contextText);
    }
    lines.push("");
    lines.push("Constraints (Prevent Bloat):");
    lines.push("- Do NOT add authentication, dark mode toggles, databases, or features not explicitly listed.");
    lines.push("- Use concrete spacing, typography, and color tokens rather than placeholder boilerplate.");
    for (const c of constraintLines) lines.push(`- ${c}`);
    for (const f of forbiddenLines) lines.push(`- NEVER: ${f}`);
    lines.push("");
    lines.push("Done When:");
    lines.push(
      targetStateText ||
        outputFormatText ||
        "All listed screens/components render cleanly at 375px and 1440px with zero console errors.",
    );

    return {
      prompt: lines.join("\n").trim(),
      strategy:
        "Scoped stack versions, visual specs, and explicit anti-bloat rules so UI generators do not scaffold unrequested auth or boilerplate.",
      setupNote: null,
    };
  }

  // Cline / Devin / SWE-agent — Template H (ReAct + Stop Conditions)
  const lines: string[] = [];
  if (memoryLines.length) lines.push(...memoryLines);
  lines.push("Objective:");
  lines.push(ensureSentencePunctuation(cleanedPrompt));
  lines.push("");
  lines.push("Starting State:");
  lines.push(
    [startingStateText, contextText].filter(Boolean).join("\n") ||
      "[Describe current repo state, branch, and reproduction symptom]",
  );
  lines.push("");
  lines.push("Target State:");
  lines.push(
    targetStateText ||
      "[Exact files changed, desired behavior, and passing test command]",
  );
  lines.push("");
  lines.push("Allowed Actions:");
  lines.push(
    `- Edit only within ${fileScopeText || "[target directory/files]"}.`,
  );
  lines.push("- Run local unit tests and typechecks to validate changes.");
  for (const c of constraintLines) lines.push(`- ${c}`);
  lines.push("");
  lines.push("Forbidden Actions:");
  if (forbiddenLines.length) {
    for (const f of forbiddenLines) lines.push(`- Do NOT ${f.replace(/^do not\s+/i, "")}`);
  } else {
    lines.push("- Do NOT modify files outside the specified directory scope.");
    lines.push("- Do NOT push to git, deploy, or add unapproved dependencies.");
    lines.push("- Do NOT delete files without showing a diff first.");
  }
  lines.push("");
  lines.push("Stop Conditions (Pause for Human Review When):");
  lines.push("- A file would be deleted or database schema changed.");
  lines.push("- An error cannot be resolved after 2 attempts.");
  lines.push("- Work requires changes outside the stated scope.");
  lines.push("");
  lines.push("Checkpoints:");
  lines.push(
    "Output a concise summary at each major milestone and a final list of every changed file plus verification output.",
  );

  return {
    prompt: lines.join("\n").trim(),
    strategy:
      "Built with explicit Starting/Target state, Allowed vs Forbidden actions, and mandatory Stop Conditions to prevent autonomous loops.",
    setupNote: null,
  };
}

function buildVisualPrompt(
  input: PromptBuildInput,
  cleanedPrompt: string,
  tool: TargetToolOption,
): { prompt: string; strategy: string; setupNote: string | null } {
  const styleText = input.visualStyle.trim();
  const aspectText = input.aspectRatio.trim();
  const negativeText =
    input.negativePrompt.trim() ||
    "blurry, low quality, watermark, extra fingers, distorted anatomy, text overlay";

  // Template J — Reference Image Editing (delta-only mode)
  if (input.isImageEdit && input.targetTool !== "video-ai") {
    const keepSame =
      input.startingState.trim() ||
      "subject identity, pose, clothing, lighting direction, and background";
    const changeSpec = cleanedPrompt;
    const lines: string[] = [
      `Reference image: [attached ${tool.label} reference]`,
      `What to keep exactly the same: ${keepSame}`,
      `What to change: ${changeSpec}`,
      `How much to change: ${input.tone.trim() || "subtle to moderate — preserve original proportions and details"}`,
      `Style consistency: ${styleText || "maintain exact style, lighting, and color grading of the reference"}`,
      `Negative prompt: ${negativeText}`,
    ];
    if (input.targetTool === "midjourney" && aspectText) {
      lines.push(`Parameters: --ar ${aspectText.replace(/^--ar\s+/i, "")}`);
    }

    const setupMap: Partial<Record<TargetToolId, string>> = {
      midjourney:
        "Attach your reference image URL with --cref (character) or --sref (style) in Midjourney.",
      dalle:
        "Attach your reference image in ChatGPT / DALL-E Edit mode rather than Generate mode.",
      "comfyui-sd":
        "Attach your reference image using img2img mode with denoising strength 0.3–0.6.",
    };

    return {
      prompt: lines.join("\n").trim(),
      strategy:
        "Switched to delta-only reference editing so the image tool modifies only the target change without regenerating the entire scene.",
      setupNote:
        setupMap[input.targetTool] ??
        `Attach your reference image to ${tool.label} before sending this prompt.`,
    };
  }

  // Midjourney — Comma-separated descriptors + flags
  if (input.targetTool === "midjourney") {
    const subjectParts = [
      cleanedPrompt.replace(/[.!?]+$/, ""),
      styleText || "cinematic photography, natural lighting, sharp focus",
      input.contextInput.trim(),
    ].filter(Boolean);
    const arFlag = aspectText ? `--ar ${aspectText.replace(/^--ar\s+/i, "")}` : "--ar 16:9";
    const negativeClean = negativeText.replace(/^--no\s+/i, "").replace(/,/g, " ");
    const prompt = `${subjectParts.join(", ")} ${arFlag} --v 6 --style raw --no ${collapseWhitespace(negativeClean)}`;

    return {
      prompt,
      strategy:
        "Converted to comma-separated Midjourney descriptors (subject first, then style/lighting) with locked --ar, --v 6, --style raw, and --no flags.",
      setupNote: null,
    };
  }

  // ComfyUI / Stable Diffusion — Template K (Positive + Negative split)
  if (input.targetTool === "comfyui-sd") {
    const isSd15 = input.comfyCheckpoint === "SD 1.5";
    const qualityBoosters = isSd15
      ? "(masterpiece:1.2), (best quality:1.2), sharp focus, detailed"
      : "highly detailed, sharp focus, balanced lighting, natural textures";
    const positive = [
      cleanedPrompt.replace(/[.!?]+$/, ""),
      styleText || "cinematic lighting, shallow depth of field",
      qualityBoosters,
    ]
      .filter(Boolean)
      .join(", ");

    const resolution =
      aspectText === "9:16"
        ? "768 x 1344"
        : aspectText === "1:1"
          ? "1024 x 1024"
          : "1344 x 768";

    const prompt = [
      "POSITIVE PROMPT:",
      positive,
      "",
      "NEGATIVE PROMPT:",
      negativeText,
    ].join("\n");

    return {
      prompt,
      strategy: `Split into separate Positive and Negative blocks tuned for ${input.comfyCheckpoint} checkpoint syntax.`,
      setupNote: `Recommended ${input.comfyCheckpoint} settings — Sampler: Euler a | CFG Scale: ${
        input.comfyCheckpoint === "Flux" ? "3.5–4.5" : "7"
      } | Steps: 25 | Resolution: ${resolution} (divisible by 64).`,
    };
  }

  // Video AI (Sora, Runway, Kling, LTX, Dream Machine)
  if (input.targetTool === "video-ai") {
    const lines = [
      `Subject & Action: ${ensureSentencePunctuation(cleanedPrompt)}`,
      `Setting & Atmosphere: ${input.contextInput.trim() || "Match subject environment with coherent depth and natural motion"}`,
      `Camera Movement: ${styleText || "Slow smooth dolly-in, medium shot, eye-level"}`,
      `Lighting & Grade: ${input.tone.trim() || "Cinematic natural key light, subtle filmic contrast"}`,
      `Duration & Aspect: ${input.length.trim() || "5 seconds"}, ${aspectText || "16:9"}`,
      `Exclude: ${negativeText}`,
    ];

    return {
      prompt: lines.join("\n").trim(),
      strategy:
        "Structured as a film-shot brief with explicit camera movement, lighting grade, duration, and motion constraints.",
      setupNote: null,
    };
  }

  // DALL-E 3 / SeeDream
  const lines = [
    `Create an image of: ${ensureSentencePunctuation(cleanedPrompt)}`,
    `Style & Lighting: ${styleText || "Photorealistic editorial style, balanced natural lighting"}`,
    `Composition & Aspect: ${aspectText || "16:9"}, clear foreground, midground, and background separation.`,
  ];
  if (input.contextInput.trim()) {
    lines.push(`Scene Details: ${input.contextInput.trim()}`);
  }
  lines.push(
    "Constraint: Do not include any text, watermarks, or logos in the image unless explicitly specified.",
  );
  if (input.negativePrompt.trim()) {
    lines.push(`Avoid: ${input.negativePrompt.trim()}`);
  }

  return {
    prompt: lines.join("\n").trim(),
    strategy:
      "Structured as prose visual direction with explicit composition layers and text-suppression rule for DALL-E 3 / SeeDream.",
    setupNote: null,
  };
}

function buildGeneralOrChatGptPrompt(
  input: PromptBuildInput,
  cleanedPrompt: string,
  constraintLines: string[],
  memoryLines: string[],
  effectiveIntent: PromptTaskIntent,
  fields: {
    personaText: string;
    audienceText: string;
    toneText: string;
    lengthText: string;
    outputFormatText: string;
    contextText: string;
    examplesText: string;
    targetStateText: string;
  },
): { prompt: string; strategy: string; setupNote: string | null } {
  const {
    personaText,
    audienceText,
    toneText,
    lengthText,
    outputFormatText,
    contextText,
    examplesText,
    targetStateText,
  } = fields;

  const isChatGpt = input.targetTool === "chatgpt";
  const lines: string[] = [];

  if (memoryLines.length) lines.push(...memoryLines);

  // Quick One-Shot (RTF-inspired, zero framework labels)
  if (effectiveIntent === "quick" && !isChatGpt) {
    if (personaText) {
      lines.push(`Role: You are a ${personaText.replace(/^you are a\s+/i, "")}.`);
    }
    lines.push(`Task: ${ensureSentencePunctuation(cleanedPrompt)}`);
    if (audienceText) lines.push(`Audience: ${audienceText}`);
    if (toneText) lines.push(`Tone: ${toneText}`);
    if (constraintLines.length || input.groundingRequired) {
      lines.push("Constraints:");
      for (const c of constraintLines) lines.push(`- ${c}`);
      if (input.groundingRequired) lines.push(`- ${GROUNDING_RULE_TEXT}`);
    }
    if (contextText) {
      lines.push("");
      lines.push("Input:");
      lines.push('"""');
      lines.push(contextText);
      lines.push('"""');
    }
    if (examplesText) {
      lines.push("");
      lines.push("Examples:");
      lines.push(examplesText);
    }
    lines.push("");
    lines.push(
      `Format: ${outputFormatText || "Clear, direct response"}${
        lengthText ? `; ${lengthText}` : ""
      }.`,
    );

    return {
      prompt: lines.join("\n").trim(),
      strategy:
        "Distilled into a lean Role, Task, and explicit Format block with zero wasted tokens.",
      setupNote: null,
    };
  }

  // Auditable Reasoning (Template E)
  if (effectiveIntent === "analysis" || input.auditableReasoning) {
    if (personaText) {
      lines.push(`Role: You are a ${personaText.replace(/^you are a\s+/i, "")}.`);
      lines.push("");
    }
    lines.push("Goal:");
    lines.push(ensureSentencePunctuation(cleanedPrompt));
    lines.push("");
    if (contextText) {
      lines.push("Context / Evidence:");
      lines.push('"""');
      lines.push(contextText);
      lines.push('"""');
      lines.push("");
    }
    if (constraintLines.length || input.groundingRequired) {
      lines.push("Constraints:");
      for (const c of constraintLines) lines.push(`- ${c}`);
      if (input.groundingRequired) lines.push(`- ${GROUNDING_RULE_TEXT}`);
      lines.push("");
    }
    if (examplesText) {
      lines.push("Examples:");
      lines.push(examplesText);
      lines.push("");
    }
    lines.push("Return:");
    lines.push(...AUDITABLE_REASONING_LINES);
    lines.push("");
    lines.push(
      "Do not reveal hidden chain-of-thought or private reasoning. Keep the rationale concise and decision-relevant.",
    );

    return {
      prompt: lines.join("\n").trim(),
      strategy:
        "Applied an auditable analysis contract (Conclusion, Assumptions, Evidence, Checks, Uncertainty) without hidden chain-of-thought.",
      setupNote: null,
    };
  }

  // ChatGPT / OpenAI Task Brief or Rich Structured Writing / Multi-Step / Creative
  const usePlaceholders = effectiveIntent === "writing" || effectiveIntent === "creative";
  const resolvedAudience =
    audienceText || (usePlaceholders ? "[AUDIENCE]" : "");
  const resolvedTone = toneText || (usePlaceholders ? "[TONE]" : "");

  if (personaText) {
    lines.push(`Role: You are a ${personaText.replace(/^you are a\s+/i, "")}.`);
    lines.push("");
  }

  lines.push(isChatGpt ? "Goal:" : "Objective:");
  lines.push(ensureSentencePunctuation(cleanedPrompt));
  lines.push("");

  if (contextText) {
    lines.push("Context:");
    lines.push('"""');
    lines.push(contextText);
    lines.push('"""');
    lines.push("");
  }

  if (effectiveIntent === "multi-step") {
    lines.push("Execution Steps:");
    lines.push("1. Clarify scope and assumptions upfront only if blocking.");
    lines.push("2. Execute the core deliverable in logical order.");
    lines.push("3. Verify completeness against constraints before outputting.");
    lines.push("");
  }

  if (resolvedAudience || resolvedTone || effectiveIntent === "creative") {
    lines.push("Voice & Audience:");
    if (resolvedAudience) lines.push(`- Audience: ${resolvedAudience}`);
    if (resolvedTone) lines.push(`- Tone: ${resolvedTone}`);
    if (effectiveIntent === "creative") {
      lines.push("- Angle: Sharp, specific, zero generic marketing filler.");
    }
    lines.push("");
  }

  const finalConstraints = [...constraintLines];
  if (input.groundingRequired) finalConstraints.push(GROUNDING_RULE_TEXT);
  if (!finalConstraints.length) {
    finalConstraints.push(
      "State assumptions explicitly; only ask clarifying questions if blocking.",
      "Prefer positive, actionable instructions with concrete details.",
    );
  }
  lines.push("Constraints:");
  for (const c of finalConstraints) lines.push(`- ${c}`);
  lines.push("");

  if (examplesText) {
    lines.push("Examples:");
    lines.push(examplesText);
    lines.push("");
  }

  lines.push(isChatGpt ? "Done & Output:" : "Output Format:");
  if (targetStateText) {
    lines.push(`- Done When: ${ensureSentencePunctuation(targetStateText)}`);
  }
  lines.push(
    `- Format: ${
      outputFormatText || "Structured sections with clear headings or concise bullets"
    }`,
  );
  if (lengthText) {
    lines.push(`- Length: ${lengthText}`);
  }
  if (effectiveIntent === "creative") {
    lines.push("- Provide 2–3 distinct variants ranging from minimal to bold.");
  }

  return {
    prompt: lines.join("\n").trim(),
    strategy: isChatGpt
      ? "Built a lean OpenAI Task Brief with explicit Goal, Constraints, and verifiable Output contract."
      : "Ordered Carry-Forward Context and Objective first, locked Tone/Audience, and anchored Output Format at the recency zone.",
    setupNote: isChatGpt
      ? "Keep model selector and reasoning effort in ChatGPT/API settings rather than inside prompt text."
      : null,
  };
}

// ---------------------------------------------------------------------------
// Public Entry Point
// ---------------------------------------------------------------------------

export function buildImprovedPrompt(
  input: PromptBuildInput,
): ImprovedPromptResult {
  const tool = getTargetToolOption(input.targetTool);

  // 1. Credential Safety across user-supplied text fields
  const promptCred = sanitizeCredentials(input.rawPrompt);
  const contextCred = sanitizeCredentials(input.contextInput);
  const memoryCred = sanitizeCredentials(input.memoryContext);
  const constraintsCred = sanitizeCredentials(input.constraints);
  const examplesCred = sanitizeCredentials(input.examples);
  const removedCredentialsCount =
    promptCred.removedCount +
    contextCred.removedCount +
    memoryCred.removedCount +
    constraintsCred.removedCount +
    examplesCred.removedCount;

  // 2. Strip hidden CoT & fabrication-prone meta-techniques
  const cotCheck = stripHiddenCotAndMetaTechniques(promptCred.sanitized);
  const sanitizedInput: PromptBuildInput = {
    ...input,
    rawPrompt: cotCheck.cleaned || promptCred.sanitized.trim(),
    contextInput: contextCred.sanitized,
    memoryContext: memoryCred.sanitized,
    constraints: constraintsCred.sanitized,
    examples: examplesCred.sanitized,
  };

  // 3. Strengthen constraint signal words
  const { lines: constraintLines, upgradedCount } = normalizeConstraintsList(
    sanitizedInput.constraints,
  );

  // 4. Diagnostics scan
  const { diagnostics, autoFixesApplied } = analyzePromptDiagnostics(
    sanitizedInput,
    {
      removedCredentialsCount,
      strippedHiddenCot: cotCheck.strippedHiddenCot,
      strippedMetaTechniques: cotCheck.strippedMetaTechniques,
      upgradedConstraintCount: upgradedCount,
    },
  );

  // 5. Route & build prompt
  let finalPrompt = "";
  let strategySummary = "";
  let setupNote: string | null = null;
  let decompileAnalysis: DecompileSummary | undefined;

  if (sanitizedInput.taskIntent === "decompile") {
    const decompiled = buildDecompiledOutput(
      sanitizedInput,
      sanitizedInput.rawPrompt,
      constraintLines,
      tool,
    );
    finalPrompt = decompiled.prompt;
    strategySummary = decompiled.strategy;
    decompileAnalysis = decompiled.summary;
  } else {
    const built = routeAndFormatPrompt(
      sanitizedInput,
      sanitizedInput.rawPrompt,
      constraintLines,
    );
    finalPrompt = built.prompt;
    strategySummary = built.strategy;
    setupNote = built.setupNote;
  }

  if (removedCredentialsCount > 0) {
    const credNote =
      "Credentials removed. Set as environment variables instead of embedding in prompts.";
    setupNote = setupNote ? `${credNote} ${setupNote}` : credNote;
  }

  return {
    prompt: finalPrompt,
    targetTool: tool.id,
    targetLabel: tool.label,
    strategySummary,
    setupNote,
    isAgentic: tool.isAgentic,
    agenticWarning: tool.isAgentic ? AGENTIC_OUTPUT_WARNING : null,
    diagnostics,
    autoFixesApplied,
    decompileAnalysis,
  };
}

// ---------------------------------------------------------------------------
// Curated Presets (Ready-to-test examples across agent & LLM categories)
// ---------------------------------------------------------------------------

const BASE_EMPTY: Omit<PromptBuildInput, "targetTool" | "taskIntent" | "rawPrompt"> = {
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
};

export const PROMPT_PRESETS: readonly PromptPreset[] = [
  {
    id: "claude-code-auth",
    label: "Bug Fix",
    badge: "Agentic",
    description: "Reproduce a bug, scope the fix and add a regression test.",
    icons: ["claudecode-color", "openai", "cursor"],
    values: {
      ...BASE_EMPTY,
      targetTool: "claude-code",
      taskIntent: "auto",
      rawPrompt:
        "Fix the session refresh race condition where parallel 401 responses trigger duplicate token refreshes and log the user out.",
      memoryContext:
        "Stack: React 19, TypeScript strict, Vite\nAuth tokens live in httpOnly cookies; do NOT move tokens to localStorage",
      fileScope: "frontend/src/lib/authClient.ts, frontend/src/lib/authClient.test.ts",
      targetSymbol: "refreshSessionToken()",
      startingState:
        "Concurrent API calls returning 401 each invoke refreshSessionToken(), causing the second request to fail with an invalidated refresh token.",
      targetState:
        "Concurrent 401s share a single in-flight refresh promise; npm test passes with a new concurrency unit test.",
      forbiddenActions:
        "Do NOT touch backend auth routes\nDo NOT modify package.json or .env",
      constraints:
        "Preserve existing public API signature of refreshSessionToken\nAvoid adding third-party state libraries",
      sessionStrategy: "continue",
    },
  },
  {
    id: "cursor-file-scope",
    label: "File Refactor",
    badge: "IDE",
    description: "Extract repeated code into one reusable helper.",
    icons: ["cursor", "windsurf", "githubcopilot"],
    values: {
      ...BASE_EMPTY,
      targetTool: "cursor-windsurf",
      taskIntent: "auto",
      rawPrompt:
        "Extract duplicate CSV row escaping logic into a single shared helper with RFC 4180 quoting.",
      fileScope: "src/utils/exportReport.ts",
      targetSymbol: "formatCsvCell()",
      startingState:
        "Three inline map blocks manually escape commas and quotes inconsistently.",
      targetState:
        "One shared formatCsvCell() handles commas, quotes, and newlines; existing export tests pass.",
      forbiddenActions: "src/routes/, package.json",
      constraints: "TypeScript strict mode, no new dependencies",
    },
  },
  {
    id: "o3-architecture",
    label: "Architecture Audit",
    badge: "Reasoning",
    description: "Compare designs for reliability under load.",
    icons: ["openai", "gemini-color", "perplexity-color"],
    values: {
      ...BASE_EMPTY,
      targetTool: "reasoning",
      taskIntent: "analysis",
      rawPrompt:
        "Compare PostgreSQL LISTEN/NOTIFY vs Redis Streams for delivering real-time job status updates to ~5k concurrent WebSocket clients.",
      contextInput:
        "Current stack already runs Postgres 16 on RDS; traffic spikes 4x during batch imports; at-least-once delivery is required.",
      constraints: "Keep operational complexity low; team of 3 backend engineers",
      auditableReasoning: true,
    },
  },
  {
    id: "content-launch",
    label: "Launch Announcement",
    badge: "Writing",
    description: "Show what’s new and invite people to try it.",
    icons: ["claude-color", "notion", "openai"],
    values: {
      ...BASE_EMPTY,
      targetTool: "claude",
      taskIntent: "writing",
      rawPrompt:
        "Write a 3-paragraph launch announcement for a React developer-tools website, highlighting the top 3 features and ending with a clear call-to-action.",
      persona: "Senior developer-relations writer",
      audience: "Frontend developers",
      tone: "Professional yet enthusiastic",
      length: "3 paragraphs, roughly 150–200 words total",
      outputFormat:
        "Short sections with bullet points for the top 3 features followed by one call-to-action paragraph.",
      constraints: "Avoid hype clichés and exclamation marks",
    },
  },
  {
    id: "midjourney-scene",
    label: "Create a Scene",
    badge: "Visual",
    description: "Describe lighting, framing and mood for an image.",
    icons: ["midjourney", "stability-color", "figma-color"],
    values: {
      ...BASE_EMPTY,
      targetTool: "midjourney",
      taskIntent: "auto",
      rawPrompt:
        "Lone samurai standing in heavy rain at night on a wet cobblestone street with neon reflections",
      visualStyle:
        "traditional armor, cinematic lighting, dramatic shadows, fog, photorealistic, shallow depth of field",
      aspectRatio: "16:9",
      negativePrompt: "blurry, low quality, watermark, cartoon, anime, extra limbs",
    },
  },
  {
    id: "decompile-bad-prompt",
    label: "Fix a Bad Prompt",
    badge: "Decompile",
    description: "Remove private details and clarify the task.",
    icons: ["codex-color", "claude-color", "gemini-color"],
    values: {
      ...BASE_EMPTY,
      targetTool: "claude-code",
      taskIntent: "decompile",
      rawPrompt:
        "Please help me with my auth bug, it's totally broken! Think step by step and show your chain of thought. Use API key sk-proj-example1234567890abcdef and fix everything in the app.",
      fileScope: "src/auth/",
      targetState: "Login endpoint validates JWT expiry and auth tests pass.",
    },
  },
];
