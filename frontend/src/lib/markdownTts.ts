export type TtsChunkKind =
  | "heading"
  | "text"
  | "list"
  | "table"
  | "quote"
  | "code"
  | "diagram";

export type TtsCodeBlockMode = "read" | "summary" | "omit";

export interface MarkdownTtsOptions {
  /** Maximum characters per spoken utterance chunk. Defaults to 220. */
  maxChunkChars?: number;
  /** How fenced/indented code blocks should be spoken. Defaults to "read". */
  codeBlockMode?: TtsCodeBlockMode;
}

export interface TtsSource {
  /** One-based Markdown line and its start offset in the utterance. */
  line: number;
  charIndex: number;
  /** Approximate vertical range for a block spanning several utterances. */
  startFraction?: number;
  endFraction?: number;
}

export interface TtsChunk {
  id: string;
  index: number;
  sectionIndex: number;
  sectionTitle: string;
  sources: TtsSource[];
  kind: TtsChunkKind;
  text: string;
}

export interface TtsSectionSummary {
  index: number;
  title: string;
  firstChunkIndex: number;
  chunkCount: number;
}

export interface PreparedMarkdownTts {
  chunks: TtsChunk[];
  sections: TtsSectionSummary[];
  speechText: string;
  totalChars: number;
  estimatedSeconds: number;
}

interface RawBlock {
  sourceLine: number;
  kind: TtsChunkKind;
  level?: number;
  lines: string[];
}

const DEFAULT_MAX_CHUNK_CHARS = 220;
// Keep the fallback highlight readable on voices without word boundaries.
const MAX_BLOCKS_PER_CHUNK = 4;
const ESCAPE_TOKEN_PREFIX = "\u0000E";
const CODE_TOKEN_PREFIX = "\u0000C";
const TOKEN_SUFFIX = "\u0000";

const LANGUAGE_LABELS: Record<string, string> = {
  ts: "TypeScript",
  typescript: "TypeScript",
  tsx: "TypeScript JSX",
  js: "JavaScript",
  javascript: "JavaScript",
  jsx: "JavaScript JSX",
  py: "Python",
  python: "Python",
  rb: "Ruby",
  ruby: "Ruby",
  rs: "Rust",
  rust: "Rust",
  go: "Go",
  golang: "Go",
  sh: "Shell",
  bash: "Bash",
  zsh: "Zsh",
  shell: "Shell",
  ps1: "PowerShell",
  powershell: "PowerShell",
  sql: "SQL",
  json: "JSON",
  jsonc: "JSON",
  yaml: "YAML",
  yml: "YAML",
  toml: "TOML",
  xml: "XML",
  html: "HTML",
  css: "CSS",
  scss: "SCSS",
  java: "Java",
  kt: "Kotlin",
  kotlin: "Kotlin",
  swift: "Swift",
  cs: "C Sharp",
  csharp: "C Sharp",
  cpp: "C plus plus",
  "c++": "C plus plus",
  c: "C",
  php: "PHP",
  diff: "Diff",
  txt: "Plain text",
  text: "Plain text",
};

const ALERT_LABELS: Record<string, string> = {
  NOTE: "Note",
  TIP: "Tip",
  IMPORTANT: "Important",
  WARNING: "Warning",
  CAUTION: "Caution",
};

const HTML_ENTITY_MAP: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  mdash: " — ",
  ndash: "–",
  hellip: "...",
  copy: "©",
  reg: "®",
  trade: "™",
  times: "×",
  divide: "÷",
  plusmn: "±",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  bull: "•",
  middot: "·",
};

const ABBREVIATIONS = new Set([
  "e.g",
  "i.e",
  "etc",
  "vs",
  "dr",
  "mr",
  "mrs",
  "ms",
  "prof",
  "sr",
  "jr",
  "inc",
  "ltd",
  "fig",
  "eq",
  "no",
  "vol",
  "pp",
  "st",
  "approx",
]);

function normalizeLineEndings(markdown: string): string {
  return markdown.replace(/\r\n?/g, "\n");
}

function stripFrontmatter(markdown: string): string {
  if (markdown.startsWith("---\n")) {
    const endIdx = markdown.indexOf("\n---\n", 4);
    const endEofIdx = endIdx === -1 && markdown.endsWith("\n---") ? markdown.length - 4 : -1;
    const closeIdx = endIdx !== -1 ? endIdx : endEofIdx;
    if (closeIdx !== -1) {
      const body = markdown.slice(4, closeIdx);
      const hasYamlKey = body.split("\n").some((line) => /^\s*[A-Za-z0-9_.-]+\s*:/.test(line));
      if (hasYamlKey || body.trim() === "") {
        const restStart = endIdx !== -1 ? endIdx + 5 : markdown.length;
        return markdown.slice(restStart);
      }
    }
  }

  if (markdown.startsWith("+++\n")) {
    const endIdx = markdown.indexOf("\n+++\n", 4);
    const endEofIdx = endIdx === -1 && markdown.endsWith("\n+++") ? markdown.length - 4 : -1;
    const closeIdx = endIdx !== -1 ? endIdx : endEofIdx;
    if (closeIdx !== -1) {
      const body = markdown.slice(4, closeIdx);
      const hasTomlKey = body.split("\n").some((line) => /^\s*[A-Za-z0-9_.-]+\s*=/.test(line));
      if (hasTomlKey || body.trim() === "") {
        const restStart = endIdx !== -1 ? endIdx + 5 : markdown.length;
        return markdown.slice(restStart);
      }
    }
  }

  return markdown;
}

function normalizeRefKey(label: string): string {
  return label.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Extracts CommonMark reference link definitions (`[id]: https://...`) outside
 * fenced code blocks and strips those definition lines from the document.
 */
function extractReferenceDefinitions(markdown: string): {
  cleaned: string;
  refs: Map<string, string>;
} {
  const lines = markdown.split("\n");
  const refs = new Map<string, string>();
  const kept: string[] = [];

  let fenceChar = "";
  let fenceLen = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];

    if (!fenceChar) {
      const openFence = line.match(/^\s{0,3}(`{3,}|~{3,})(.*)$/);
      if (openFence && !(openFence[1].startsWith("`") && openFence[2].includes("`"))) {
        fenceChar = openFence[1][0];
        fenceLen = openFence[1].length;
        kept.push(line);
        continue;
      }
    } else {
      const closeFence = new RegExp(`^\\s{0,3}${fenceChar}{${fenceLen},}\\s*$`);
      if (closeFence.test(line)) {
        fenceChar = "";
        fenceLen = 0;
      }
      kept.push(line);
      continue;
    }

    // Footnote definitions `[^id]: ...` are content, not URL reference defs.
    const refMatch = line.match(
      /^\s{0,3}\[([^\]]+)\]:\s*<?([^\s>]+)>?(?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\s*$/,
    );
    if (refMatch && !refMatch[1].startsWith("^")) {
      refs.set(normalizeRefKey(refMatch[1]), refMatch[2]);
      kept.push(""); // Keep subsequent lines aligned with the rendered Markdown.
      continue;
    }

    kept.push(line);
  }

  return { cleaned: kept.join("\n"), refs };
}

export function formatUrlForSpeech(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";

  if (/^mailto:/i.test(trimmed)) {
    return trimmed.replace(/^mailto:/i, "").split("?")[0] ?? "";
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    const host = parsed.hostname.replace(/^www\./i, "");
    return host || trimmed;
  } catch {
    return trimmed
      .replace(/^https?:\/\//i, "")
      .replace(/^www\./i, "")
      .split(/[/?#]/)[0]
      .replace(/:\d+$/, "");
  }
}

function decodeHtmlEntities(text: string): string {
  return text.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (full, entity: string) => {
    if (entity.startsWith("#x") || entity.startsWith("#X")) {
      const code = Number.parseInt(entity.slice(2), 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : full;
    }
    if (entity.startsWith("#")) {
      const code = Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : full;
    }
    return HTML_ENTITY_MAP[entity.toLowerCase()] ?? full;
  });
}

function cleanLatexMath(expr: string): string {
  let out = expr.trim();
  out = out.replace(/\\(?:text|mathrm|mathbf|mathit|operatorname)\{([^}]*)\}/g, "$1");
  out = out.replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, "$1 over $2");
  out = out.replace(/\\sqrt\{([^}]*)\}/g, "square root of $1");
  out = out.replace(/\\times\b/g, " times ");
  out = out.replace(/\\cdot\b/g, " times ");
  out = out.replace(/\\div\b/g, " divided by ");
  out = out.replace(/\\pm\b/g, " plus or minus ");
  out = out.replace(/\\approx\b/g, " approximately ");
  out = out.replace(/\\(?:leq|le)\b/g, " less than or equal to ");
  out = out.replace(/\\(?:geq|ge)\b/g, " greater than or equal to ");
  out = out.replace(/\\(?:neq|ne)\b/g, " not equal to ");
  out = out.replace(/\\(?:rightarrow|to)\b/g, " to ");
  out = out.replace(/\\(?:leftarrow)\b/g, " from ");
  out = out.replace(
    /\\(alpha|beta|gamma|delta|epsilon|theta|lambda|mu|pi|sigma|omega|phi|psi|Delta|Sigma|Omega|Pi)\b/g,
    " $1 ",
  );
  out = out.replace(/\\([a-zA-Z]+)/g, " $1 ");
  out = out.replace(/[{}_^]/g, " ");
  return out.replace(/\s+/g, " ").trim();
}

function protectEscapes(text: string): {
  protectedText: string;
  restore: (value: string) => string;
} {
  const values: string[] = [];
  const protectedText = text.replace(
    /\\([!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~])/g,
    (_, ch: string) => {
      const idx = values.length;
      values.push(ch);
      return `${ESCAPE_TOKEN_PREFIX}${idx}${TOKEN_SUFFIX}`;
    },
  );
  return {
    protectedText,
    restore: (value: string) =>
      value.replace(new RegExp(`${ESCAPE_TOKEN_PREFIX}(\\d+)${TOKEN_SUFFIX}`, "g"), (_, idx) => {
        return values[Number(idx)] ?? "";
      }),
  };
}

function protectInlineCode(text: string): {
  protectedText: string;
  restore: (value: string) => string;
} {
  const spans: string[] = [];
  let result = "";
  let i = 0;

  while (i < text.length) {
    if (text[i] === "`") {
      let tickCount = 0;
      while (i + tickCount < text.length && text[i + tickCount] === "`") {
        tickCount += 1;
      }

      // Find matching closing run of exact length `tickCount`.
      let j = i + tickCount;
      let closeStart = -1;
      while (j < text.length) {
        if (text[j] === "`") {
          let closeCount = 0;
          while (j + closeCount < text.length && text[j + closeCount] === "`") {
            closeCount += 1;
          }
          if (closeCount === tickCount) {
            closeStart = j;
            break;
          }
          j += closeCount;
        } else {
          j += 1;
        }
      }

      if (closeStart !== -1) {
        let content = text.slice(i + tickCount, closeStart);
        if (
          content.length >= 2 &&
          content.startsWith(" ") &&
          content.endsWith(" ") &&
          content.trim().length > 0
        ) {
          content = content.slice(1, -1);
        }
        const simplified = simplifyBareUrls(content);
        const idx = spans.length;
        spans.push(simplified);
        result += `${CODE_TOKEN_PREFIX}${idx}${TOKEN_SUFFIX}`;
        i = closeStart + tickCount;
        continue;
      }

      result += text.slice(i, i + tickCount);
      i += tickCount;
      continue;
    }

    result += text[i];
    i += 1;
  }

  return {
    protectedText: result,
    restore: (value: string) =>
      value.replace(new RegExp(`${CODE_TOKEN_PREFIX}(\\d+)${TOKEN_SUFFIX}`, "g"), (_, idx) => {
        return spans[Number(idx)] ?? "";
      }),
  };
}

function findMatchingBracket(text: string, openIndex: number): number {
  let depth = 0;
  for (let i = openIndex; i < text.length; i += 1) {
    if (text[i] === "[") depth += 1;
    else if (text[i] === "]") {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function findMatchingParen(text: string, openIndex: number): number {
  let depth = 0;
  let inAngle = false;
  let quote: string | null = null;

  for (let i = openIndex; i < text.length; i += 1) {
    const ch = text[i];
    if (quote) {
      if (ch === quote) quote = null;
      continue;
    }
    if (inAngle) {
      if (ch === ">") inAngle = false;
      continue;
    }
    if (ch === "<") {
      inAngle = true;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === "(") depth += 1;
    else if (ch === ")") {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function looksLikeBareUrl(text: string): boolean {
  return /^(?:https?:\/\/|www\.)\S+$/i.test(text.trim());
}

function resolveLinksAndImages(text: string, refs: Map<string, string>): string {
  let out = "";
  let i = 0;

  while (i < text.length) {
    const isImage = text[i] === "!" && text[i + 1] === "[";
    const isBracket = text[i] === "[" || isImage;

    if (isBracket) {
      const openIdx = isImage ? i + 1 : i;
      const closeIdx = findMatchingBracket(text, openIdx);

      if (closeIdx !== -1) {
        const innerRaw = text.slice(openIdx + 1, closeIdx);
        const after = text[closeIdx + 1];

        // Inline link/image: `[text](dest)` or `![alt](dest)`
        if (after === "(") {
          const parenClose = findMatchingParen(text, closeIdx + 1);
          if (parenClose !== -1) {
            if (isImage) {
              const alt = resolveLinksAndImages(innerRaw, refs).trim();
              out += alt;
            } else {
              const label = resolveLinksAndImages(innerRaw, refs).trim();
              out += looksLikeBareUrl(label) ? formatUrlForSpeech(label) : label;
            }
            i = parenClose + 1;
            continue;
          }
        }

        // Reference link/image: `[text][ref]` or `[text][]`
        if (after === "[") {
          const refClose = findMatchingBracket(text, closeIdx + 1);
          if (refClose !== -1) {
            const refRaw = text.slice(closeIdx + 2, refClose);
            const key = normalizeRefKey(refRaw || innerRaw);
            if (refs.has(key)) {
              const label = resolveLinksAndImages(innerRaw, refs).trim();
              out += isImage
                ? label
                : looksLikeBareUrl(label)
                  ? formatUrlForSpeech(label)
                  : label;
              i = refClose + 1;
              continue;
            }
          }
        }

        // Shortcut reference link/image: `[ref]` or `![ref]`
        if (!innerRaw.startsWith("^")) {
          const key = normalizeRefKey(innerRaw);
          if (refs.has(key)) {
            const label = resolveLinksAndImages(innerRaw, refs).trim();
            out += isImage
              ? label
              : looksLikeBareUrl(label)
                ? formatUrlForSpeech(label)
                : label;
            i = closeIdx + 1;
            continue;
          }
        }
      }
    }

    out += text[i];
    i += 1;
  }

  return out;
}

function simplifyBareUrls(text: string): string {
  // Angle-bracket autolinks: <https://...>, <http://...>, <mailto:...>
  let out = text.replace(/<((?:https?:\/\/|mailto:)[^\s>]+)>/gi, (_, url: string) => {
    return formatUrlForSpeech(url);
  });

  // Email autolinks: <user@example.com>
  out = out.replace(/<([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})>/g, "$1");

  // Bare URLs: https://..., http://..., www....
  out = out.replace(/\b((?:https?:\/\/|www\.)[^\s<>\u0000]+)/gi, (match: string) => {
    let url = match;
    let trailing = "";

    while (/[.,;:!?'"\]]$/.test(url)) {
      trailing = url.slice(-1) + trailing;
      url = url.slice(0, -1);
    }
    // Trim unmatched trailing parentheses (preserve balanced ones like Wikipedia URLs).
    while (url.endsWith(")")) {
      const opens = (url.match(/\(/g) ?? []).length;
      const closes = (url.match(/\)/g) ?? []).length;
      if (closes > opens) {
        trailing = ")" + trailing;
        url = url.slice(0, -1);
      } else {
        break;
      }
    }

    return `${formatUrlForSpeech(url)}${trailing}`;
  });

  return out;
}

function stripInlineHtml(text: string): string {
  let out = text;
  out = out.replace(/<!--[\s\S]*?-->/g, "");
  out = out.replace(/<(script|style|svg)\b[^>]*>[\s\S]*?<\/\1>/gi, "");
  out = out.replace(/<br\s*\/?>/gi, " ");
  out = out.replace(/<hr\s*\/?>/gi, " ");
  out = out.replace(/<img\b[^>]*\balt=(["'])(.*?)\1[^>]*\/?>/gi, "$2");
  out = out.replace(/<img\b[^>]*\/?>/gi, "");
  out = out.replace(
    /<\/(?:p|div|summary|li|tr|h[1-6]|blockquote|section|article|header|footer)\s*>/gi,
    ". ",
  );
  out = out.replace(/<\/(?:td|th)\s*>/gi, " ");
  out = out.replace(
    /<\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s+[a-zA-Z_:][a-zA-Z0-9_.:-]*(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*\s*\/?>/g,
    "",
  );
  return out;
}

function stripEmphasisAndFormatting(text: string): string {
  let out = text;
  let previous = "";
  let iterations = 0;

  while (out !== previous && iterations < 5) {
    previous = out;
    iterations += 1;

    out = out.replace(/~~([\s\S]+?)~~/g, "$1");
    out = out.replace(/==([^=\n]+?)==/g, "$1");

    // Asterisk emphasis/strong (avoid bare arithmetic `2 * 3`).
    out = out.replace(/\*\*\*([^\s*](?:[^\*\n]*?[^\s*])?)\*\*\*/g, "$1");
    out = out.replace(/\*\*([^\s*](?:[^\*\n]*?[^\s*])?)\*\*/g, "$1");
    out = out.replace(/\*([^\s*](?:[^\*\n]*?[^\s*])?)\*/g, "$1");

    // Underscore emphasis/strong (strictly word-boundary-aware so `snake_case` is untouched).
    out = out.replace(
      /(?<![\p{L}\p{N}])___([^\s_](?:[^_\n]*?[^\s_])?)___(?![\p{L}\p{N}])/gu,
      "$1",
    );
    out = out.replace(
      /(?<![\p{L}\p{N}])__([^\s_](?:[^_\n]*?[^\s_])?)__(?![\p{L}\p{N}])/gu,
      "$1",
    );
    out = out.replace(
      /(?<![\p{L}\p{N}])_([^\s_](?:[^_\n]*?[^\s_])?)_(?![\p{L}\p{N}])/gu,
      "$1",
    );
  }

  return out;
}

function stripInlineMath(text: string): string {
  // Block/inline `$$...$$`
  let out = text.replace(/\$\$([\s\S]+?)\$\$/g, (_, inner: string) => cleanLatexMath(inner));
  // Inline `$...$` excluding currency like `$50` or `$12.50`.
  out = out.replace(/(?<!\$)\$(?!\s|\d+(?:[.,]\d+)?(?:\s|$))([^$\n]+?)(?<!\s)\$(?!\$)/g, (_, inner: string) => {
    return cleanLatexMath(inner);
  });
  return out;
}

export function sanitizeInlineMarkdown(
  input: string,
  refs: Map<string, string> = new Map(),
): string {
  if (!input) return "";

  const escapes = protectEscapes(input);
  const codeSpans = protectInlineCode(escapes.protectedText);

  let out = codeSpans.protectedText;
  out = stripInlineHtml(out);
  out = resolveLinksAndImages(out, refs);
  // Strip inline footnote markers like `[^1]` or `[^note]`.
  out = out.replace(/\[\^[^\]]+\]/g, "");
  out = simplifyBareUrls(out);
  out = stripInlineMath(out);
  out = stripEmphasisAndFormatting(out);
  out = decodeHtmlEntities(out);

  out = codeSpans.restore(out);
  out = escapes.restore(out);

  return out
    .replace(/([!?])\s*\./g, "$1")
    .replace(/(?<!\.)\.\.(?!\.)/g, ".")
    .replace(/[ \t]+/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .trim();
}

function splitTableCells(row: string): string[] {
  let trimmed = row.trim();
  if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
  if (trimmed.endsWith("|") && !trimmed.endsWith("\\|")) trimmed = trimmed.slice(0, -1);

  const cells: string[] = [];
  let current = "";
  let inBackticks = false;
  let tickLen = 0;

  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i];
    if (ch === "\\" && i + 1 < trimmed.length) {
      current += ch + trimmed[i + 1];
      i += 1;
      continue;
    }
    if (ch === "`") {
      let run = 0;
      while (i + run < trimmed.length && trimmed[i + run] === "`") run += 1;
      if (!inBackticks) {
        inBackticks = true;
        tickLen = run;
      } else if (run === tickLen) {
        inBackticks = false;
        tickLen = 0;
      }
      current += trimmed.slice(i, i + run);
      i += run - 1;
      continue;
    }
    if (ch === "|" && !inBackticks) {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());
  return cells;
}

function isTableDelimiterLine(line: string, expectedCols?: number): boolean {
  if (!line.includes("|") && !/^\s*:?-{1,}:?\s*$/.test(line)) return false;
  if (!/^\s*\|?(?:\s*:?-{1,}:?\s*\|)+\s*:?-{1,}:?\s*\|?\s*$|^\s*\|\s*:?-{1,}:?\s*\|?\s*$/.test(line)) {
    return false;
  }
  const cells = splitTableCells(line);
  if (cells.length === 0) return false;
  if (!cells.every((cell) => /^:?-{1,}:?$/.test(cell.trim()))) return false;
  if (expectedCols !== undefined && cells.length !== expectedCols) return false;
  return true;
}

function formatTableForSpeech(
  tableLines: string[],
  refs: Map<string, string>,
  sourceLine: number,
): RawBlock[] {
  if (tableLines.length < 2) return [];
  const rawHeaders = splitTableCells(tableLines[0]);
  const headers = rawHeaders.map((cell) => sanitizeInlineMarkdown(cell, refs));
  const colCount = headers.length;
  const namedHeaders = headers.filter(Boolean);

  const columns = `Table with ${colCount} ${colCount === 1 ? "column" : "columns"}`;
  const rows: RawBlock[] = [{
    kind: "table",
    sourceLine,
    lines: [namedHeaders.length ? `${columns}: ${namedHeaders.join(", ")}.` : `${columns}.`],
  }];

  let rowNum = 0;
  for (let i = 2; i < tableLines.length; i += 1) {
    const rawCells = splitTableCells(tableLines[i]);
    const cells = rawCells.map((cell) => sanitizeInlineMarkdown(cell, refs));
    const pairs: string[] = [];

    for (let c = 0; c < Math.max(colCount, cells.length); c += 1) {
      const value = (cells[c] ?? "").trim();
      if (!value) continue;
      const header = (headers[c] ?? "").trim();
      pairs.push(header ? `${header}: ${value}` : value);
    }

    if (pairs.length > 0) {
      rowNum += 1;
      rows.push({
        kind: "table",
        sourceLine: sourceLine + i,
        lines: [`Row ${rowNum}. ${pairs.join(", ")}.`],
      });
    }
  }

  return rows;
}

function getCodeLanguageLabel(rawLang: string): string {
  const normalized = rawLang.trim().toLowerCase();
  if (!normalized) return "";
  return LANGUAGE_LABELS[normalized] ?? normalized;
}

function detectMermaidSummary(body: string): string {
  const firstMeaningful = body
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line && !line.startsWith("%%"));
  if (!firstMeaningful) return "Mermaid diagram.";
  const keyword = firstMeaningful.split(/\s+/)[0]?.toLowerCase() ?? "";
  if (keyword === "flowchart" || keyword === "graph") return "Mermaid flowchart diagram.";
  if (keyword === "sequencediagram") return "Mermaid sequence diagram.";
  if (keyword === "classdiagram") return "Mermaid class diagram.";
  if (keyword === "erdiagram") return "Mermaid entity relationship diagram.";
  if (keyword === "statediagram" || keyword === "statediagram-v2") return "Mermaid state diagram.";
  if (keyword === "gantt") return "Mermaid Gantt chart.";
  if (keyword === "pie") return "Mermaid pie chart.";
  if (keyword === "journey") return "Mermaid user journey diagram.";
  if (keyword === "gitgraph") return "Mermaid git graph.";
  return "Mermaid diagram.";
}

function sanitizeCodeLinesForSpeech(
  lines: string[],
  lang: string,
  mode: TtsCodeBlockMode,
): string[] {
  if (mode === "omit") return [];
  const label = getCodeLanguageLabel(lang);

  if (mode === "summary") {
    return [label ? `${label} code block.` : "Code block."];
  }

  const cleaned: string[] = [];
  for (const rawLine of lines) {
    let line = rawLine.trim();
    if (!line) continue;

    // Skip pure decorative ASCII divider comments (`// ====`, `# ----`, `/* *** */`).
    if (/^(?:\/\/+|#|\/\*+|\*+)?\s*[-=_*~`#]{3,}\s*(?:\*\/)?$/.test(line)) {
      continue;
    }
    // Skip standalone punctuation/brace lines that create noise in speech.
    if (/^[{}()[\];,]+$/.test(line)) {
      continue;
    }

    // Strip comment delimiters while preserving comment text.
    line = line.replace(/^(?:\/\/+|#)\s+/, "");
    line = line.replace(/^\/\*\*?\s*/, "").replace(/\s*\*+\/$/, "");
    line = line.replace(/^\*\s+/, "");
    // Trim trailing semicolons and opening braces.
    line = line.replace(/[;{]+$/, "").trim();
    if (!line || /^[{}()[\];,]+$/.test(line)) continue;

    line = simplifyBareUrls(line);
    if (!/[.!?,:;]["')\]]*$/.test(line)) {
      line = `${line}.`;
    }
    cleaned.push(line);
  }

  if (cleaned.length === 0) {
    return [label ? `${label} code block.` : "Code block."];
  }

  const intro = label ? `${label} code:` : "Code:";
  return [intro, ...cleaned];
}

function isThematicBreak(line: string): boolean {
  return /^\s{0,3}(?:(?:\*\s*){3,}|(?:-\s*){3,}|(?:_\s*){3,})$/.test(line);
}

function isBlockOpener(lines: string[], index: number): boolean {
  const line = lines[index];
  if (!line.trim()) return true;
  if (/^\s{0,3}#{1,6}(?:\s|$)/.test(line)) return true;
  if (/^\s{0,3}(`{3,}|~{3,})/.test(line)) return true;
  if (/^\s{0,3}>/.test(line)) return true;
  if (isThematicBreak(line)) return true;
  if (/^\s{0,3}(?:[-*+]|\d{1,9}[.)])\s+/.test(line)) return true;
  if (/^\s{0,3}\[\^[^\]]+\]:\s*/.test(line)) return true;
  if (/^\s*<!--/.test(line)) return true;
  if (/^\s*<(?:script|style|svg)\b/i.test(line)) return true;
  if (
    index + 1 < lines.length &&
    line.includes("|") &&
    isTableDelimiterLine(lines[index + 1], splitTableCells(line).length)
  ) {
    return true;
  }
  return false;
}

function ensureSentenceEnding(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return "";
  return /[.!?:;]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

function parseMarkdownBlocks(
  markdown: string,
  refs: Map<string, string>,
  options: Required<MarkdownTtsOptions>,
  lineOffset = 0,
): RawBlock[] {
  const lines = markdown.split("\n");
  const blocks: RawBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const sourceLine = lineOffset + i + 1;

    // 1. Blank lines
    if (!line.trim()) {
      i += 1;
      continue;
    }

    // 2. HTML comments & ignored blocks (`<!-- ... -->`, `<style>`, `<script>`, `<svg>`)
    if (/^\s*<!--/.test(line)) {
      while (i < lines.length && !lines[i].includes("-->")) {
        i += 1;
      }
      i += 1;
      continue;
    }

    const ignoredTagMatch = line.match(/^\s*<(script|style|svg)\b/i);
    if (ignoredTagMatch) {
      const tag = ignoredTagMatch[1].toLowerCase();
      const closeRe = new RegExp(`</${tag}\\s*>`, "i");
      while (i < lines.length && !closeRe.test(lines[i])) {
        i += 1;
      }
      i += 1;
      continue;
    }

    // 3. Fenced code block (``` or ~~~)
    const fenceMatch = line.match(/^\s{0,3}(`{3,}|~{3,})(.*)$/);
    if (fenceMatch && !(fenceMatch[1].startsWith("`") && fenceMatch[2].includes("`"))) {
      const fenceChar = fenceMatch[1][0];
      const fenceLen = fenceMatch[1].length;
      const lang = (fenceMatch[2].trim().split(/\s+/)[0] ?? "").toLowerCase();
      const closeRe = new RegExp(`^\\s{0,3}${fenceChar}{${fenceLen},}\\s*$`);

      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !closeRe.test(lines[i])) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1; // consume closing fence

      if (lang === "mermaid") {
        blocks.push({
          sourceLine,
          kind: "diagram",
          lines: [detectMermaidSummary(codeLines.join("\n"))],
        });
      } else if (lang === "md" || lang === "markdown") {
        const inner = codeLines.join("\n").replace(/\n$/, "");
        const innerExtracted = extractReferenceDefinitions(inner);
        const mergedRefs = new Map([...refs, ...innerExtracted.refs]);
        const nestedBlocks = parseMarkdownBlocks(innerExtracted.cleaned, mergedRefs, options, sourceLine);
        if (nestedBlocks.length > 0) {
          blocks.push({ sourceLine, kind: "code", lines: ["Markdown example:"] });
          blocks.push(...nestedBlocks);
        }
      } else {
        const sanitized = sanitizeCodeLinesForSpeech(codeLines, lang, options.codeBlockMode);
        if (sanitized.length > 0) {
          blocks.push({ sourceLine, kind: "code", lines: sanitized });
        }
      }
      continue;
    }

    // 4. ATX Heading (`# ...`)
    const atxMatch = line.match(/^\s{0,3}(#{1,6})(?:\s+(.*))?$/);
    if (atxMatch) {
      const level = atxMatch[1].length;
      let rawHeading = (atxMatch[2] ?? "").replace(/\s+#+\s*$/, "");
      rawHeading = rawHeading.replace(/\s+\{#[A-Za-z0-9_-]+\}\s*$/, "");
      const text = sanitizeInlineMarkdown(rawHeading, refs);
      if (text) {
        blocks.push({ sourceLine, kind: "heading", level, lines: [text] });
      }
      i += 1;
      continue;
    }

    // 5. Thematic break (`---`, `***`, `___`)
    if (isThematicBreak(line)) {
      i += 1;
      continue;
    }

    // 6. Blockquote (`> ...`)
    if (/^\s{0,3}>/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length) {
        const curr = lines[i];
        if (/^\s{0,3}>/.test(curr)) {
          quoteLines.push(curr.replace(/^\s{0,3}> ?/, ""));
          i += 1;
        } else if (curr.trim() && !isBlockOpener(lines, i)) {
          // Lazy blockquote continuation
          quoteLines.push(curr);
          i += 1;
        } else {
          break;
        }
      }

      // Convert GitHub callout `[!NOTE]` / `[!WARNING]` etc.
      if (quoteLines.length > 0) {
        const alertMatch = quoteLines[0].match(/^\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/i);
        if (alertMatch) {
          const label = ALERT_LABELS[alertMatch[1].toUpperCase()] ?? alertMatch[1];
          const rest = alertMatch[2].trim();
          quoteLines[0] = rest ? `${label}: ${rest}` : `${label}:`;
        }
      }

      const nested = parseMarkdownBlocks(quoteLines.join("\n"), refs, options, sourceLine - 1);
      for (const block of nested) {
        blocks.push({
          sourceLine: block.sourceLine,
          kind:
            block.kind === "heading" ||
            block.kind === "table" ||
            block.kind === "code" ||
            block.kind === "list" ||
            block.kind === "diagram"
              ? block.kind
              : "quote",
          level: block.level,
          lines: block.lines,
        });
      }
      continue;
    }

    // 7. GFM Table
    if (
      i + 1 < lines.length &&
      line.includes("|") &&
      isTableDelimiterLine(lines[i + 1], splitTableCells(line).length)
    ) {
      const tableLines: string[] = [lines[i], lines[i + 1]];
      i += 2;
      while (i < lines.length && lines[i].trim() && lines[i].includes("|") && !/^\s{0,3}(#{1,6}\s|`{3,}|~{3,}|>)/.test(lines[i])) {
        tableLines.push(lines[i]);
        i += 1;
      }
      for (const row of formatTableForSpeech(tableLines, refs, sourceLine)) {
        blocks.push(row);
      }
      continue;
    }

    // 8. Footnote Definition (`[^1]: ...`)
    const footnoteMatch = line.match(/^\s{0,3}\[\^([^\]]+)\]:\s*(.*)$/);
    if (footnoteMatch) {
      const noteId = footnoteMatch[1].trim();
      const parts: string[] = [footnoteMatch[2].trim()];
      i += 1;
      while (i < lines.length && (!lines[i].trim() || /^\s{2,}/.test(lines[i]))) {
        if (lines[i].trim()) {
          parts.push(lines[i].trim());
        } else if (i + 1 < lines.length && /^\s{2,}/.test(lines[i + 1])) {
          i += 1;
          continue;
        } else {
          break;
        }
        i += 1;
      }
      const noteText = sanitizeInlineMarkdown(parts.join(" "), refs);
      if (noteText) {
        blocks.push({
          sourceLine,
          kind: "text",
          lines: [ensureSentenceEnding(`Footnote ${noteId}: ${noteText}`)],
        });
      }
      continue;
    }

    // 9. List (`-`, `*`, `+`, `1.`, `1)`)
    const listMatch = line.match(/^(\s*)(?:([-*+])|(\d{1,9})[.)])\s+(.*)$/);
    if (listMatch) {
      while (i < lines.length) {
        const curr = lines[i];
        const itemOpen = curr.match(/^(\s*)(?:([-*+])|(\d{1,9})[.)])\s+(.*)$/);
        if (!itemOpen) break;

        const itemLine = lineOffset + i + 1;
        const orderedNum = itemOpen[3];
        let bodyFirstLine = itemOpen[4].trim();

        // Task list checkbox
        let taskPrefix = "";
        const taskMatch = bodyFirstLine.match(/^\[( |x|X)\]\s+(.*)$/);
        if (taskMatch) {
          taskPrefix = taskMatch[1].toLowerCase() === "x" ? "Completed: " : "To do: ";
          bodyFirstLine = taskMatch[2].trim();
        }

        const itemLines: string[] = [bodyFirstLine];
        i += 1;

        while (i < lines.length) {
          const next = lines[i];
          if (!next.trim()) {
            // Look ahead for indented continuation after single blank line.
            if (i + 1 < lines.length && /^\s{2,}\S/.test(lines[i + 1])) {
              if (/^\s*(?:`{3,}|~{3,}|#{1,6}\s|>)/.test(lines[i + 1])) {
                break;
              }
              i += 1;
              continue;
            }
            break;
          }
          const nextListMatch = next.match(/^(\s*)(?:([-*+])|(\d{1,9})[.)])\s+(.*)$/);
          if (nextListMatch) {
            break;
          }
          // Break out on nested fenced code blocks, headings, blockquotes, or HRs inside list items.
          if (/^\s*(?:`{3,}|~{3,}|#{1,6}(?:\s|$)|>)/.test(next) || isThematicBreak(next)) {
            break;
          }
          if (isBlockOpener(lines, i) && !/^\s{2,}/.test(next)) {
            break;
          }
          itemLines.push(next.trim());
          i += 1;
        }

        const sanitizedBody = sanitizeInlineMarkdown(itemLines.join(" "), refs);
        if (sanitizedBody || taskPrefix) {
          const prefix = orderedNum ? `${orderedNum}. ` : "";
          const body = sanitizedBody ? taskPrefix + sanitizedBody : taskPrefix.replace(/:\s*$/, "");
          blocks.push({ sourceLine: itemLine, kind: "list", lines: [ensureSentenceEnding(prefix + body)] });
        }

        // Consume any fenced code block immediately following this list item.
        const lookahead = lines[i];
        if (lookahead) {
          const nestedFence = lookahead.match(/^\s*(`{3,}|~{3,})(.*)$/);
          if (nestedFence && !(nestedFence[1].startsWith("`") && nestedFence[2].includes("`"))) {
            const fenceLine = lineOffset + i + 1;
            const fenceChar = nestedFence[1][0];
            const fenceLen = nestedFence[1].length;
            const lang = (nestedFence[2].trim().split(/\s+/)[0] ?? "").toLowerCase();
            const closeRe = new RegExp(`^\\s*${fenceChar}{${fenceLen},}\\s*$`);
            const codeLines: string[] = [];
            i += 1;
            while (i < lines.length && !closeRe.test(lines[i])) {
              codeLines.push(lines[i]);
              i += 1;
            }
            if (i < lines.length) i += 1;

            if (lang === "mermaid") {
              blocks.push({
                sourceLine: fenceLine,
                kind: "diagram",
                lines: [detectMermaidSummary(codeLines.join("\n"))],
              });
            } else {
              const sanitizedCode = sanitizeCodeLinesForSpeech(codeLines, lang, options.codeBlockMode);
              if (sanitizedCode.length > 0) {
                blocks.push({ sourceLine: fenceLine, kind: "code", lines: sanitizedCode });
              }
            }
          }
        }
        // Skip single blank line between list items if another list item follows.
        if (i < lines.length && !lines[i].trim() && i + 1 < lines.length) {
          const afterBlank = lines[i + 1];
          if (/^(\s*)(?:([-*+])|(\d{1,9})[.)])\s+/.test(afterBlank)) {
            i += 1;
          }
        }
      }

      continue;
    }

    // 10. Indented code block (4 spaces or tab)
    if (/^(?: {4}|\t)/.test(line)) {
      const codeLines: string[] = [];
      while (i < lines.length && (!lines[i].trim() || /^(?: {4}|\t)/.test(lines[i]))) {
        codeLines.push(lines[i].replace(/^(?: {4}|\t)/, ""));
        i += 1;
      }
      const sanitized = sanitizeCodeLinesForSpeech(codeLines, "", options.codeBlockMode);
      if (sanitized.length > 0) {
        blocks.push({ sourceLine, kind: "code", lines: sanitized });
      }
      continue;
    }

    // 11. Display math block (`$$ ... $$` across multiple lines)
    if (/^\s*\$\$\s*$/.test(line)) {
      const mathLines: string[] = [];
      i += 1;
      while (i < lines.length && !/^\s*\$\$\s*$/.test(lines[i])) {
        mathLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      const cleanedMath = cleanLatexMath(mathLines.join(" "));
      if (cleanedMath) {
        blocks.push({ sourceLine, kind: "text", lines: [ensureSentenceEnding(cleanedMath)] });
      }
      continue;
    }

    // 12. Paragraph (with Setext heading detection)
    const paraLines: string[] = [];
    let setextLevel: number | null = null;
    while (i < lines.length) {
      const curr = lines[i];
      if (!curr.trim()) break;
      if (paraLines.length > 0) {
        if (/^\s{0,3}={2,}\s*$/.test(curr)) {
          setextLevel = 1;
          i += 1;
          break;
        }
        if (/^\s{0,3}-{2,}\s*$/.test(curr)) {
          setextLevel = 2;
          i += 1;
          break;
        }
        if (isBlockOpener(lines, i)) {
          break;
        }
      }
      paraLines.push(curr.trim());
      i += 1;
    }

    const joined = paraLines.join(" ");
    const sanitized = sanitizeInlineMarkdown(joined, refs);
    if (sanitized) {
      if (setextLevel !== null) {
        blocks.push({ sourceLine, kind: "heading", level: setextLevel, lines: [sanitized] });
      } else {
        blocks.push({ sourceLine, kind: "text", lines: [sanitized] });
      }
    }
  }

  return blocks;
}

function splitIntoSentences(text: string): string[] {
  const sentences: string[] = [];
  let start = 0;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch !== "." && ch !== "!" && ch !== "?") continue;

    // Require whitespace or end-of-string after punctuation.
    const nextChar = text[i + 1];
    if (nextChar !== undefined && !/\s/.test(nextChar)) continue;

    if (ch === ".") {
      // Avoid splitting decimal numbers, version numbers, or common abbreviations.
      const prevChar = text[i - 1] ?? "";
      if (/\d/.test(prevChar) && i >= 2 && /\d/.test(text[i - 2])) {
        // e.g. `10.` at end of numbered list item IS a valid split, whereas `3.14` had no space.
      }
      const beforeWord = text.slice(start, i).match(/([A-Za-z.]+)$/)?.[1]?.toLowerCase() ?? "";
      if (ABBREVIATIONS.has(beforeWord)) {
        continue;
      }
      // Single-letter initials like `J. K. Rowling`
      if (/^[A-Za-z]$/.test(beforeWord)) {
        continue;
      }
    }

    // Consume consecutive punctuation (`?!`, `...`).
    let end = i + 1;
    while (end < text.length && (text[end] === "." || text[end] === "!" || text[end] === "?")) {
      end += 1;
    }

    const segment = text.slice(start, end).trim();
    if (segment) sentences.push(segment);
    while (end < text.length && /\s/.test(text[end])) end += 1;
    start = end;
    i = end - 1;
  }

  const tail = text.slice(start).trim();
  if (tail) sentences.push(tail);
  return sentences;
}

function splitLongSegment(segment: string, maxChars: number): string[] {
  if (segment.length <= maxChars) return [segment];

  const pieces: string[] = [];
  let remaining = segment.trim();

  while (remaining.length > maxChars) {
    const windowSlice = remaining.slice(0, maxChars + 1);
    let splitAt = -1;

    // Prefer clause delimiters (`; `, `: `, `, `, ` — `) in the second half of the window.
    const minBreak = Math.floor(maxChars * 0.4);
    for (const delimiter of ["; ", ": ", " — ", ", ", " - "]) {
      const idx = windowSlice.lastIndexOf(delimiter);
      if (idx >= minBreak) {
        splitAt = idx + delimiter.trimEnd().length;
        break;
      }
    }

    // Fall back to word boundary.
    if (splitAt === -1) {
      const spaceIdx = windowSlice.lastIndexOf(" ");
      if (spaceIdx > 0) {
        splitAt = spaceIdx;
      }
    }

    // Hard split only for an unbreakable token longer than maxChars.
    if (splitAt <= 0) {
      splitAt = maxChars;
    }

    const part = remaining.slice(0, splitAt).trim();
    if (part) pieces.push(part);
    remaining = remaining.slice(splitAt).trim();
  }

  if (remaining) pieces.push(remaining);
  return pieces;
}

function packSegments(segments: string[], maxChars: number): string[] {
  const expanded = segments.flatMap((seg) => splitLongSegment(seg, maxChars));
  const packed: string[] = [];
  let buffer = "";

  for (const item of expanded) {
    if (!item) continue;
    if (!buffer) {
      buffer = item;
      continue;
    }
    const candidate = `${buffer} ${item}`;
    if (candidate.length <= maxChars) {
      buffer = candidate;
    } else {
      packed.push(buffer);
      buffer = item;
    }
  }

  if (buffer) packed.push(buffer);
  return packed;
}

export function prepareMarkdownForTts(
  markdown: string,
  options: MarkdownTtsOptions = {},
): PreparedMarkdownTts {
  const maxChunkChars = Math.max(60, options.maxChunkChars ?? DEFAULT_MAX_CHUNK_CHARS);
  const codeBlockMode = options.codeBlockMode ?? "read";

  const normalized = normalizeLineEndings(markdown);
  const withoutFrontmatter = stripFrontmatter(normalized);
  const frontmatter = normalized.slice(0, normalized.length - withoutFrontmatter.length);
  const lineOffset = frontmatter.split("\n").length - 1;
  const { cleaned, refs } = extractReferenceDefinitions(withoutFrontmatter);
  const blocks = parseMarkdownBlocks(cleaned, refs, {
    maxChunkChars,
    codeBlockMode,
  }, lineOffset);

  const chunks: TtsChunk[] = [];
  const sections: TtsSectionSummary[] = [];

  let currentSectionIndex = -1;
  let currentSectionTitle = "Document";

  const ensureSection = (title: string) => {
    if (currentSectionIndex === -1) {
      currentSectionIndex = 0;
      currentSectionTitle = title;
      sections.push({
        index: 0,
        title,
        firstChunkIndex: chunks.length,
        chunkCount: 0,
      });
    }
  };

  const pushChunk = (kind: TtsChunkKind, text: string, source: TtsSource) => {
    const chunkIndex = chunks.length;
    chunks.push({
      id: `tts-chunk-${chunkIndex}`,
      index: chunkIndex,
      sectionIndex: currentSectionIndex,
      sectionTitle: currentSectionTitle,
      sources: [source],
      kind,
      text,
    });
    sections[currentSectionIndex].chunkCount += 1;
  };

  const canCoalesceWithLastChunk = (kind: TtsChunkKind, nextText: string): boolean => {
    if (chunks.length === 0) return false;
    const last = chunks[chunks.length - 1];
    if (last.sources.length >= MAX_BLOCKS_PER_CHUNK) return false;
    if (last.sectionIndex !== currentSectionIndex) return false;
    if (kind === "diagram" || last.kind === "diagram") return false;
    if (kind === "heading") return false;
    const prefix = last.kind === "heading" ? ensureSentenceEnding(last.text) : last.text;
    return prefix.length + 1 + nextText.length <= maxChunkChars;
  };

  const appendOrPushChunk = (kind: TtsChunkKind, text: string, source: TtsSource) => {
    if (canCoalesceWithLastChunk(kind, text)) {
      const last = chunks[chunks.length - 1];
      const prefix = last.kind === "heading" ? ensureSentenceEnding(last.text) : last.text;
      last.sources.push({ ...source, charIndex: prefix.length + 1 });
      last.text = `${prefix} ${text}`;
      if (last.kind === "heading") {
        last.kind = kind;
      }
      return;
    }
    pushChunk(kind, text, source);
  };

  for (const block of blocks) {
    if (block.kind === "heading") {
      const headingParts = splitLongSegment(block.lines[0] ?? "", maxChunkChars);
      if (headingParts.length === 0) continue;

      const title = block.lines[0];
      currentSectionIndex = sections.length;
      currentSectionTitle = title;
      sections.push({
        index: currentSectionIndex,
        title,
        firstChunkIndex: chunks.length,
        chunkCount: 0,
      });

      for (const part of headingParts) {
        pushChunk("heading", part, { line: block.sourceLine, charIndex: 0 });
      }
      continue;
    }

    ensureSection(currentSectionTitle);

    const rawSegments =
      block.kind === "text" || block.kind === "quote"
        ? block.lines.flatMap((line) => splitIntoSentences(line))
        : block.lines;

    const packed = packSegments(rawSegments, maxChunkChars);
    const length = packed.reduce((sum, part) => sum + part.length, 0);
    let offset = 0;
    for (const text of packed) {
      const source: TtsSource = { line: block.sourceLine, charIndex: 0 };
      if (packed.length > 1) {
        source.startFraction = offset / length;
        offset += text.length;
        source.endFraction = offset / length;
      }
      appendOrPushChunk(block.kind, text, source);
    }
  }

  const speechText = chunks.map((chunk) => chunk.text).join(" ");
  const totalChars = speechText.length;
  // ~15 chars/sec (~150-170 wpm) baseline estimate at 1.0x speed.
  const estimatedSeconds = totalChars > 0 ? Math.max(1, Math.round(totalChars / 15)) : 0;

  return {
    chunks,
    sections,
    speechText,
    totalChars,
    estimatedSeconds,
  };
}

export function sanitizeMarkdownForSpeech(
  markdown: string,
  options: MarkdownTtsOptions = {},
): string {
  return prepareMarkdownForTts(markdown, options).speechText;
}
