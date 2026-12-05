export type CommandIntentId =
  | "markdown-to-pdf"
  | "pdf-unlock"
  | "pdf-encrypt"
  | "pdf-compress"
  | "pdf-merge"
  | "docx-to-markdown"
  | "image-to-pdf"
  | "json-format"
  | "password-gen"
  | "uuid-gen"
  | "base64"
  | "ambiguous"
  | "unknown";

export type AttachedFileKind =
  | "pdf"
  | "docx"
  | "image"
  | "markdown"
  | "json"
  | "text"
  | "unknown";

export interface AttachedFileSummary {
  id: string;
  name: string;
  size: number;
  kind: AttachedFileKind;
}

export type CompressionMode = "lossless" | "balanced" | "strong";

export interface ExtractedCommandParams {
  markdown?: string;
  jsonText?: string;
  compressionMode?: CompressionMode;
  base64Mode?: "encode" | "decode";
  base64Text?: string;
}

export interface IntentSuggestion {
  intent: Exclude<CommandIntentId, "ambiguous" | "unknown">;
  label: string;
  hint: string;
  badge: string;
}

export interface RouteResolution {
  intent: CommandIntentId;
  confidence: "high" | "medium" | "none";
  matchedVia: "chip" | "rule" | "fuzzy" | "file-inferred" | "none";
  extractedParams: ExtractedCommandParams;
  suggestions: IntentSuggestion[];
}

export const ALL_QUICK_ACTIONS: IntentSuggestion[] = [
  {
    intent: "markdown-to-pdf",
    label: "Markdown to PDF",
    hint: "Render markdown & open print-ready PDF",
    badge: "Markdown",
  },
  {
    intent: "pdf-unlock",
    label: "Remove PDF Password",
    hint: "Decrypt a locked PDF locally",
    badge: "PDF",
  },
  {
    intent: "pdf-compress",
    label: "Compress PDF",
    hint: "Shrink PDF file size in-browser",
    badge: "PDF",
  },
  {
    intent: "pdf-encrypt",
    label: "Protect PDF",
    hint: "Lock a PDF with an open password",
    badge: "PDF",
  },
  {
    intent: "pdf-merge",
    label: "Merge PDFs",
    hint: "Combine multiple PDFs into one",
    badge: "PDF",
  },
  {
    intent: "docx-to-markdown",
    label: "Word (.docx) to Markdown",
    hint: "Extract clean GFM markdown from .docx",
    badge: "Docs",
  },
  {
    intent: "image-to-pdf",
    label: "Images to PDF",
    hint: "Bundle PNG, JPEG, or WebP into a PDF",
    badge: "Media",
  },
  {
    intent: "json-format",
    label: "Format / Validate JSON",
    hint: "Pretty-print & catch syntax errors",
    badge: "JSON",
  },
  {
    intent: "password-gen",
    label: "Generate Password",
    hint: "Create a strong random password",
    badge: "Security",
  },
  {
    intent: "uuid-gen",
    label: "Generate UUID",
    hint: "Create a v4 UUID instantly",
    badge: "IDs",
  },
];

interface IntentRule {
  intent: Exclude<CommandIntentId, "ambiguous" | "unknown">;
  /** Exact multi-word phrases that strongly indicate this intent. */
  phrases: string[];
  /** Single tokens scored via exact match or bounded fuzzy match. */
  keywords: string[];
  /** Tokens that must NOT dominate unless overridden; negative weight. */
  antiKeywords?: string[];
  /** Boost when at least one attached file matches this kind. */
  fileKinds?: AttachedFileKind[];
}

const INTENT_RULES: IntentRule[] = [
  {
    intent: "markdown-to-pdf",
    phrases: [
      "markdown to pdf",
      "md to pdf",
      "convert markdown",
      "print markdown",
      "printer markdown",
      "export markdown",
      "convert this to pdf",
      "markdown pdf",
    ],
    keywords: ["markdown", "md", "print", "printer", "pdf"],
    antiKeywords: ["docx", "word", "password", "unlock", "decrypt", "compress", "merge"],
    fileKinds: ["markdown"],
  },
  {
    intent: "pdf-unlock",
    phrases: [
      "remove password",
      "remove the password",
      "unlock pdf",
      "decrypt pdf",
      "strip password",
      "clear password",
      "remove lock",
      "unprotect pdf",
      "open locked pdf",
    ],
    keywords: ["unlock", "decrypt", "unprotect", "remove", "password", "locked", "restriction"],
    antiKeywords: ["encrypt", "add", "set", "generate", "create"],
    fileKinds: ["pdf"],
  },
  {
    intent: "pdf-encrypt",
    phrases: [
      "add password",
      "protect pdf",
      "encrypt pdf",
      "lock pdf",
      "password protect",
      "set password",
    ],
    keywords: ["encrypt", "protect", "lock", "password", "secure"],
    antiKeywords: ["remove", "unlock", "decrypt", "generate", "random"],
    fileKinds: ["pdf"],
  },
  {
    intent: "pdf-compress",
    phrases: [
      "compress pdf",
      "shrink pdf",
      "reduce pdf",
      "smaller pdf",
      "reduce size",
      "optimize pdf",
    ],
    keywords: ["compress", "shrink", "reduce", "smaller", "size", "optimize", "lossless"],
    fileKinds: ["pdf"],
  },
  {
    intent: "pdf-merge",
    phrases: [
      "merge pdf",
      "merge pdfs",
      "combine pdf",
      "combine pdfs",
      "join pdf",
      "join pdfs",
    ],
    keywords: ["merge", "combine", "join", "concatenate"],
    fileKinds: ["pdf"],
  },
  {
    intent: "docx-to-markdown",
    phrases: [
      "docx to markdown",
      "word to markdown",
      "docx to md",
      "word to md",
      "convert docx",
      "convert word",
    ],
    keywords: ["docx", "word", "doc"],
    fileKinds: ["docx"],
  },
  {
    intent: "image-to-pdf",
    phrases: [
      "image to pdf",
      "images to pdf",
      "png to pdf",
      "jpg to pdf",
      "jpeg to pdf",
      "photo to pdf",
    ],
    keywords: ["image", "images", "png", "jpg", "jpeg", "webp", "photo"],
    fileKinds: ["image"],
  },
  {
    intent: "json-format",
    phrases: [
      "format json",
      "beautify json",
      "pretty print json",
      "validate json",
      "fix json",
      "check json",
    ],
    keywords: ["json", "beautify", "pretty", "format", "validate", "lint"],
    fileKinds: ["json"],
  },
  {
    intent: "password-gen",
    phrases: [
      "generate password",
      "new password",
      "random password",
      "create password",
      "strong password",
    ],
    keywords: ["generate", "random", "strong", "password", "passphrase"],
    antiKeywords: ["pdf", "remove", "unlock", "decrypt"],
  },
  {
    intent: "uuid-gen",
    phrases: ["generate uuid", "new uuid", "create uuid", "random uuid", "guid"],
    keywords: ["uuid", "guid", "unique"],
  },
  {
    intent: "base64",
    phrases: ["base64 encode", "base64 decode", "encode base64", "decode base64"],
    keywords: ["base64", "encode", "decode"],
  },
];

const SUGGESTION_MAP = new Map(ALL_QUICK_ACTIONS.map((item) => [item.intent, item]));

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^\w\s.#/-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(normalized: string): string[] {
  return normalized
    .split(/\s+/)
    .map((token) => token.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, ""))
    .filter(Boolean);
}

/** Bounded Levenshtein distance for deterministic typo tolerance (no ML). */
export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 3;

  const dp = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[b.length];
}

function looksLikeMarkdown(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.length < 12) return false;
  return (
    /^#{1,6}\s+\S/m.test(trimmed) ||
    /```[\s\S]+```/.test(trimmed) ||
    (/^\|.+\|\s*$/m.test(trimmed) && /^\|[\s:-]+\|/m.test(trimmed)) ||
    (trimmed.includes("\n") && /^[-*]\s+\S/m.test(trimmed))
  );
}

function looksLikeJson(raw: string): boolean {
  const trimmed = raw.trim();
  return (
    (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
    (trimmed.startsWith("[") && trimmed.endsWith("]"))
  );
}

function extractCodeFenceOrRemainder(raw: string, prefixes: RegExp[]): string | undefined {
  const fence = raw.match(/```(?:markdown|md|json)?\n([\s\S]*?)```/i);
  if (fence?.[1]?.trim()) return fence[1].trim();

  for (const prefix of prefixes) {
    const match = raw.match(prefix);
    if (match && match[1]?.trim()) {
      return match[1].trim();
    }
  }
  return undefined;
}

function extractParams(raw: string, intent: CommandIntentId): ExtractedCommandParams {
  const params: ExtractedCommandParams = {};
  const lower = raw.toLowerCase();

  if (intent === "markdown-to-pdf") {
    if (looksLikeMarkdown(raw)) {
      const afterColon = extractCodeFenceOrRemainder(raw, [
        /(?:markdown|pdf)\s*:\s*([\s\S]+)$/i,
      ]);
      params.markdown = afterColon ?? raw.trim();
    } else {
      const explicit = extractCodeFenceOrRemainder(raw, [
        /(?:markdown|md)\s*:\s*([\s\S]+)$/i,
      ]);
      if (explicit) params.markdown = explicit;
    }
  }

  if (intent === "json-format") {
    const jsonMatch = raw.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
    if (jsonMatch?.[1]) {
      params.jsonText = jsonMatch[1].trim();
    } else if (looksLikeJson(raw)) {
      params.jsonText = raw.trim();
    }
  }

  if (intent === "pdf-compress") {
    if (/\b(lossless|clean)\b/.test(lower)) params.compressionMode = "lossless";
    else if (/\b(strong|aggressive|max|maximum|tiny|smallest)\b/.test(lower))
      params.compressionMode = "strong";
    else if (/\b(balanced|medium|default)\b/.test(lower))
      params.compressionMode = "balanced";
  }

  if (intent === "base64") {
    params.base64Mode = /\bdecode\b/.test(lower) ? "decode" : "encode";
    const remainder = extractCodeFenceOrRemainder(raw, [
      /(?:encode|decode|base64)\s*:?\s+([\s\S]+)$/i,
    ]);
    if (remainder && !/^(base64|encode|decode)$/i.test(remainder)) {
      params.base64Text = remainder;
    }
  }

  return params;
}

export function getSuggestionsForFiles(files: readonly AttachedFileSummary[]): IntentSuggestion[] {
  if (files.length === 0) {
    return ALL_QUICK_ACTIONS.slice(0, 6);
  }
  const kinds = new Set(files.map((f) => f.kind));
  const picks: IntentSuggestion[] = [];
  const push = (intent: Exclude<CommandIntentId, "ambiguous" | "unknown">) => {
    const item = SUGGESTION_MAP.get(intent);
    if (item && !picks.some((p) => p.intent === intent)) picks.push(item);
  };

  if (kinds.has("pdf")) {
    push("pdf-unlock");
    push("pdf-compress");
    push("pdf-encrypt");
    if (files.filter((f) => f.kind === "pdf").length >= 2) {
      picks.unshift(SUGGESTION_MAP.get("pdf-merge")!);
    } else {
      push("pdf-merge");
    }
  }
  if (kinds.has("docx")) push("docx-to-markdown");
  if (kinds.has("markdown") || kinds.has("text")) push("markdown-to-pdf");
  if (kinds.has("image")) push("image-to-pdf");
  if (kinds.has("json")) push("json-format");

  return picks.length > 0 ? picks : ALL_QUICK_ACTIONS.slice(0, 6);
}

/**
 * Deterministic, zero-LLM command router. Combines:
 * 1. Explicit quick-action chip selection
 * 2. Attached file signature context
 * 3. Exact phrase rules + fuzzy token matching (Levenshtein <= 2)
 */
export function resolveCommandIntent(
  rawMessage: string,
  files: readonly AttachedFileSummary[] = [],
  intentOverride?: Exclude<CommandIntentId, "ambiguous" | "unknown">,
): RouteResolution {
  if (intentOverride) {
    return {
      intent: intentOverride,
      confidence: "high",
      matchedVia: "chip",
      extractedParams: extractParams(rawMessage, intentOverride),
      suggestions: [],
    };
  }

  const trimmed = rawMessage.trim();
  const fileKinds = new Set(files.map((f) => f.kind));

  // If user dropped a single unmistakable non-PDF file with empty/generic prompt, infer cleanly.
  if (!trimmed && files.length > 0) {
    if (files.length >= 2 && files.every((f) => f.kind === "pdf")) {
      return {
        intent: "pdf-merge",
        confidence: "medium",
        matchedVia: "file-inferred",
        extractedParams: {},
        suggestions: getSuggestionsForFiles(files),
      };
    }
    if (files.length === 1 && files[0].kind === "docx") {
      return {
        intent: "docx-to-markdown",
        confidence: "medium",
        matchedVia: "file-inferred",
        extractedParams: {},
        suggestions: getSuggestionsForFiles(files),
      };
    }
    if (files.length === 1 && files[0].kind === "markdown") {
      return {
        intent: "markdown-to-pdf",
        confidence: "medium",
        matchedVia: "file-inferred",
        extractedParams: {},
        suggestions: getSuggestionsForFiles(files),
      };
    }
    if (files.every((f) => f.kind === "image")) {
      return {
        intent: "image-to-pdf",
        confidence: "medium",
        matchedVia: "file-inferred",
        extractedParams: {},
        suggestions: getSuggestionsForFiles(files),
      };
    }
    if (files.length === 1 && files[0].kind === "json") {
      return {
        intent: "json-format",
        confidence: "medium",
        matchedVia: "file-inferred",
        extractedParams: {},
        suggestions: getSuggestionsForFiles(files),
      };
    }

    return {
      intent: "ambiguous",
      confidence: "none",
      matchedVia: "none",
      extractedParams: {},
      suggestions: getSuggestionsForFiles(files),
    };
  }

  if (!trimmed) {
    return {
      intent: "unknown",
      confidence: "none",
      matchedVia: "none",
      extractedParams: {},
      suggestions: getSuggestionsForFiles(files),
    };
  }

  // Raw pasted payload shortcuts (e.g. user pastes JSON directly, or markdown + "pdf")
  if (looksLikeJson(trimmed) && !/\bpdf\b/i.test(trimmed)) {
    return {
      intent: "json-format",
      confidence: "high",
      matchedVia: "rule",
      extractedParams: { jsonText: trimmed },
      suggestions: [],
    };
  }

  const normalized = normalizeText(trimmed);
  const tokens = tokenize(normalized);

  let bestIntent: Exclude<CommandIntentId, "ambiguous" | "unknown"> | null = null;
  let bestScore = 0;
  let secondBestScore = 0;
  let usedFuzzy = false;

  for (const rule of INTENT_RULES) {
    let score = 0;
    let ruleUsedFuzzy = false;

    for (const phrase of rule.phrases) {
      if (normalized.includes(phrase)) {
        score += 12;
      }
    }

    for (const kw of rule.keywords) {
      if (tokens.includes(kw)) {
        score += 4;
      } else if (kw.length >= 5) {
        const fuzzyHit = tokens.some(
          (tok) => tok.length >= 4 && editDistance(tok, kw) <= (kw.length >= 7 ? 2 : 1),
        );
        if (fuzzyHit) {
          score += 3;
          ruleUsedFuzzy = true;
        }
      }
    }

    if (rule.antiKeywords) {
      for (const anti of rule.antiKeywords) {
        if (tokens.includes(anti)) score -= 4;
      }
    }

    if (rule.fileKinds?.some((kind) => fileKinds.has(kind))) {
      score += 3;
    }

    // Special boost: multiple PDFs attached + merge/combine hint
    if (
      rule.intent === "pdf-merge" &&
      files.filter((f) => f.kind === "pdf").length >= 2 &&
      score > 0
    ) {
      score += 4;
    }

    // Special boost: pasted markdown + "pdf"/"print"
    if (
      rule.intent === "markdown-to-pdf" &&
      looksLikeMarkdown(trimmed) &&
      (tokens.includes("pdf") || tokens.includes("print") || tokens.includes("printer"))
    ) {
      score += 10;
    }

    if (score > bestScore) {
      secondBestScore = bestScore;
      bestScore = score;
      bestIntent = rule.intent;
      usedFuzzy = ruleUsedFuzzy;
    } else if (score > secondBestScore) {
      secondBestScore = score;
    }
  }

  if (!bestIntent || bestScore < 4) {
    return {
      intent: files.length > 0 ? "ambiguous" : "unknown",
      confidence: "none",
      matchedVia: "none",
      extractedParams: {},
      suggestions: getSuggestionsForFiles(files),
    };
  }

  // If two PDF intents are tied tightly (e.g. user wrote "pdf password" with no verb)
  if (bestScore - secondBestScore <= 1 && bestScore < 10) {
    return {
      intent: "ambiguous",
      confidence: "none",
      matchedVia: "none",
      extractedParams: {},
      suggestions: getSuggestionsForFiles(files),
    };
  }

  return {
    intent: bestIntent,
    confidence: bestScore >= 10 ? "high" : "medium",
    matchedVia: usedFuzzy ? "fuzzy" : "rule",
    extractedParams: extractParams(trimmed, bestIntent),
    suggestions: [],
  };
}

/** Escape a value as a valid OpenUI Lang double-quoted string literal. */
export function openuiStr(value: string): string {
  return JSON.stringify(value);
}

export function buildWelcomeOpenUI(): string {
  const items = ALL_QUICK_ACTIONS.slice(0, 6);
  const itemLines = items
    .map(
      (item, index) =>
        `q${index + 1} = QuickActionItem(${openuiStr(item.label)}, ${openuiStr(item.hint)}, ${openuiStr(item.badge)}, @TriggerIntent(${openuiStr(item.intent)}, ${openuiStr(item.label)}))`,
    )
    .join("\n");
  const refs = items.map((_, index) => `q${index + 1}`).join(", ");

  return [
    `root = Stack([intro, actions], "md")`,
    `intro = NoticeCard("info", "What do you want to do today?", "Pick a quick task below, attach a file, or type a short command like \\"remove password\\" or \\"convert markdown to pdf\\".")`,
    `actions = QuickActionGrid("Common workflows (100% local, zero AI)", [${refs}])`,
    itemLines,
  ].join("\n");
}

export function buildDisambiguationOpenUI(
  title: string,
  message: string,
  suggestions: readonly IntentSuggestion[],
): string {
  const items = suggestions.slice(0, 6);
  const itemLines = items
    .map(
      (item, index) =>
        `s${index + 1} = QuickActionItem(${openuiStr(item.label)}, ${openuiStr(item.hint)}, ${openuiStr(item.badge)}, @TriggerIntent(${openuiStr(item.intent)}, ${openuiStr(item.label)}))`,
    )
    .join("\n");
  const refs = items.map((_, index) => `s${index + 1}`).join(", ");

  return [
    `root = Stack([notice, grid], "md")`,
    `notice = NoticeCard("neutral", ${openuiStr(title)}, ${openuiStr(message)})`,
    `grid = QuickActionGrid("Choose what to run", [${refs}])`,
    itemLines,
  ].join("\n");
}

export function buildModalPromptOpenUI(opts: {
  tone?: "info" | "warning" | "error";
  title: string;
  message: string;
  buttonLabel: string;
  modalKind: string;
  artifactId?: string;
}): string {
  const actionExpr = opts.artifactId
    ? `@OpenModal(${openuiStr(opts.modalKind)}, ${openuiStr(opts.artifactId)})`
    : `@OpenModal(${openuiStr(opts.modalKind)})`;
  return [
    `root = Stack([card], "sm")`,
    `card = NoticeCard(${openuiStr(opts.tone ?? "info")}, ${openuiStr(opts.title)}, ${openuiStr(opts.message)}, ${openuiStr(opts.buttonLabel)}, ${actionExpr})`,
  ].join("\n");
}

export function buildNoticeOpenUI(opts: {
  tone: "info" | "success" | "warning" | "error" | "neutral";
  title: string;
  message: string;
}): string {
  return [
    `root = Stack([card], "sm")`,
    `card = NoticeCard(${openuiStr(opts.tone)}, ${openuiStr(opts.title)}, ${openuiStr(opts.message)})`,
  ].join("\n");
}

export function buildResultOpenUI(opts: {
  title: string;
  subtitle: string;
  badge: string;
  summary: string;
  primaryLabel: string;
  primaryActionExpr: string;
  secondaryLabel?: string;
  secondaryActionExpr?: string;
}): string {
  const args = [
    openuiStr(opts.title),
    openuiStr(opts.subtitle),
    openuiStr(opts.badge),
    openuiStr(opts.summary),
    openuiStr(opts.primaryLabel),
    opts.primaryActionExpr,
  ];
  if (opts.secondaryLabel && opts.secondaryActionExpr) {
    args.push(openuiStr(opts.secondaryLabel), opts.secondaryActionExpr);
  }
  return [
    `root = Stack([result], "sm")`,
    `result = ResultCard(${args.join(", ")})`,
  ].join("\n");
}

export function buildCodePreviewOpenUI(opts: {
  title: string;
  language: string;
  code: string;
  copyLabel: string;
  followUpLabel?: string;
  followUpActionExpr?: string;
}): string {
  const args = [
    openuiStr(opts.title),
    openuiStr(opts.language),
    openuiStr(opts.code),
    openuiStr(opts.copyLabel),
    `@CopyText(${openuiStr(opts.code)}, ${openuiStr(opts.copyLabel)})`,
  ];
  if (opts.followUpLabel && opts.followUpActionExpr) {
    args.push(openuiStr(opts.followUpLabel), opts.followUpActionExpr);
  }
  return [
    `root = Stack([preview], "sm")`,
    `preview = CodePreviewCard(${args.join(", ")})`,
  ].join("\n");
}
