import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  Braces,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  Lock,
  LockOpen,
  RotateCcw,
  ShieldCheck,
  Shrink,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { AttachedFileKind, CompressionMode } from "@/lib/commandRouter";
import { isDocxBytes } from "@/lib/docx";
import { isConvertibleImage } from "@/lib/image";
import { formatBytes, isPdfBytes } from "@/lib/pdf";
import { cn } from "@/lib/utils";

export interface AttachedCommandFile {
  id: string;
  name: string;
  size: number;
  bytes: Uint8Array;
  kind: AttachedFileKind;
}

export type HumanLoopModalState =
  | {
      kind: "pdf-password";
      fileId: string;
      fileName: string;
    }
  | {
      kind: "pdf-password-retry";
      fileId: string;
      fileName: string;
      attempt: number;
      errorMessage: string;
    }
  | {
      kind: "pdf-encrypt-password";
      fileId: string;
      fileName: string;
    }
  | {
      kind: "markdown-input";
      initialText?: string;
    }
  | {
      kind: "json-input";
      initialText?: string;
    }
  | {
      kind: "json-retry";
      initialText: string;
      errorMessage: string;
      attempt: number;
    }
  | {
      kind: "compress-mode";
      fileId: string;
      fileName: string;
      fileSize: number;
    }
  | {
      kind: "attach-file";
      targetIntent:
        | "pdf-unlock"
        | "pdf-encrypt"
        | "pdf-compress"
        | "pdf-merge"
        | "docx-to-markdown"
        | "image-to-pdf"
        | "markdown-to-pdf";
      title: string;
      description: string;
      accept: string;
      multiple: boolean;
      minFiles: number;
    };

export const SAMPLE_MARKDOWN = `# Release Notes — v1.4

Concise summary exported via **Command Desk (BETA)** with zero LLM calls.

## Highlights

- Client-side PDF decryption, compression & merging
- Print-ready Markdown with crisp borders and code wrapping

| Capability | Runs Locally | Needs AI |
| --- | --- | --- |
| Markdown to PDF | Yes | No |
| Remove PDF Password | Yes | No |
| Word to Markdown | Yes | No |

\`\`\`ts
export const mode = "deterministic-local";
\`\`\`
`;

export async function classifyUploadedFile(file: File): Promise<AttachedCommandFile> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const lower = file.name.toLowerCase();

  let kind: AttachedFileKind = "unknown";
  if (isPdfBytes(bytes)) {
    kind = "pdf";
  } else if (await isDocxBytes(bytes)) {
    kind = "docx";
  } else if (isConvertibleImage(bytes)) {
    kind = "image";
  } else if (lower.endsWith(".md") || lower.endsWith(".markdown")) {
    kind = "markdown";
  } else if (lower.endsWith(".json")) {
    kind = "json";
  } else if (lower.endsWith(".txt") || file.type.startsWith("text/")) {
    kind = "text";
  }

  return {
    id: crypto.randomUUID(),
    name: file.name,
    size: file.size,
    bytes,
    kind,
  };
}

interface HumanLoopModalProps {
  modal: HumanLoopModalState | null;
  busy?: boolean;
  onClose: () => void;
  onSubmitPdfPassword: (fileId: string, password: string, attempt: number) => void;
  onSubmitEncryptPassword: (fileId: string, password: string) => void;
  onSubmitMarkdown: (markdown: string) => void;
  onSubmitJson: (jsonText: string, attempt: number) => void;
  onSubmitCompressMode: (fileId: string, mode: CompressionMode) => void;
  onSubmitFiles: (files: AttachedCommandFile[], targetIntent: Extract<HumanLoopModalState, { kind: "attach-file" }>["targetIntent"]) => void;
}

export function HumanLoopModal({
  modal,
  busy = false,
  onClose,
  onSubmitPdfPassword,
  onSubmitEncryptPassword,
  onSubmitMarkdown,
  onSubmitJson,
  onSubmitCompressMode,
  onSubmitFiles,
}: HumanLoopModalProps) {
  const prefersReducedMotion = useReducedMotion();
  const [textValue, setTextValue] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [compressionMode, setCompressionMode] = useState<CompressionMode>("balanced");
  const [stagedFiles, setStagedFiles] = useState<AttachedCommandFile[]>([]);
  const [localError, setLocalError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!modal) return;
    setShowPassword(false);
    setLocalError(null);
    setStagedFiles([]);
    setCompressionMode("balanced");

    if (modal.kind === "markdown-input") {
      setTextValue(modal.initialText ?? "");
    } else if (modal.kind === "json-input" || modal.kind === "json-retry") {
      setTextValue(modal.initialText ?? "");
    } else {
      setTextValue("");
    }

    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
      textareaRef.current?.focus();
    }, 40);
    return () => window.clearTimeout(focusTimer);
  }, [modal]);

  useEffect(() => {
    if (!modal) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modal, busy, onClose]);

  if (typeof document === "undefined") return null;

  const isRetryModal =
    modal?.kind === "pdf-password-retry" || modal?.kind === "json-retry";

  return createPortal(
    <AnimatePresence>
      {modal && (
        <motion.div
          key="human-loop-backdrop"
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 p-2.5 pb-3 sm:items-center sm:p-4 backdrop-blur-xs"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !busy) onClose();
          }}
        >
          <motion.div
            key={modal.kind === "pdf-password-retry" ? `retry-${modal.attempt}` : modal.kind}
            role="dialog"
            aria-modal="true"
            aria-labelledby="hitl-modal-title"
            initial={
              prefersReducedMotion
                ? false
                : isRetryModal
                  ? { opacity: 0, scale: 0.96, y: 20, x: -10 }
                  : { opacity: 0, scale: 0.96, y: 24 }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1 }
                : isRetryModal
                  ? { opacity: 1, scale: 1, x: [0, -7, 7, -4, 4, 0], y: 0 }
                  : { opacity: 1, scale: 1, x: 0, y: 0 }
            }
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 20 }}
            transition={
              isRetryModal
                ? { duration: 0.34, ease: "easeOut" }
                : { type: "spring", stiffness: 360, damping: 28 }
            }
            className={cn(
              "w-full max-w-md max-h-[85dvh] overflow-y-auto rounded-3xl border bg-card shadow-2xl",
              isRetryModal ? "border-destructive/45" : "border-border/80",
            )}
          >
            {/* Modal Header */}
            <div
              className={cn(
                "flex items-start justify-between gap-3 border-b px-5 py-4",
                isRetryModal ? "border-destructive/20 bg-destructive/8" : "border-border/60 bg-secondary/30",
              )}
            >
              <div className="flex items-start gap-3 min-w-0">
                <span
                  className={cn(
                    "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                    isRetryModal
                      ? "bg-destructive/15 text-destructive"
                      : "bg-primary/12 text-primary",
                  )}
                >
                  {modal.kind === "pdf-password" && <LockOpen className="h-4.5 w-4.5" />}
                  {modal.kind === "pdf-password-retry" && <AlertTriangle className="h-4.5 w-4.5" />}
                  {modal.kind === "pdf-encrypt-password" && <Lock className="h-4.5 w-4.5" />}
                  {modal.kind === "markdown-input" && <FileText className="h-4.5 w-4.5" />}
                  {(modal.kind === "json-input" || modal.kind === "json-retry") && (
                    <Braces className="h-4.5 w-4.5" />
                  )}
                  {modal.kind === "compress-mode" && <Shrink className="h-4.5 w-4.5" />}
                  {modal.kind === "attach-file" && <Upload className="h-4.5 w-4.5" />}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 id="hitl-modal-title" className="text-base font-semibold text-foreground">
                      {modal.kind === "pdf-password" && "Password required"}
                      {modal.kind === "pdf-password-retry" && "That password didn't work"}
                      {modal.kind === "pdf-encrypt-password" && "Set PDF password"}
                      {modal.kind === "markdown-input" && "Paste Markdown to print"}
                      {modal.kind === "json-input" && "Paste JSON to format"}
                      {modal.kind === "json-retry" && "Invalid JSON — fix and retry"}
                      {modal.kind === "compress-mode" && "Choose compression level"}
                      {modal.kind === "attach-file" && modal.title}
                    </h2>
                    {isRetryModal && (
                      <span className="rounded-full bg-destructive/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-destructive">
                        Retry modal
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">
                    {modal.kind === "pdf-password" &&
                      `Enter the password for ${modal.fileName}. Everything stays on your device.`}
                    {modal.kind === "pdf-password-retry" && modal.errorMessage}
                    {modal.kind === "pdf-encrypt-password" &&
                      `Choose an open password for ${modal.fileName}.`}
                    {modal.kind === "markdown-input" &&
                      "Type or paste markdown below — we'll render and open a print-ready PDF."}
                    {modal.kind === "json-input" &&
                      "Paste raw JSON to pretty-print and validate."}
                    {modal.kind === "json-retry" && modal.errorMessage}
                    {modal.kind === "compress-mode" &&
                      `${modal.fileName} (${formatBytes(modal.fileSize)})`}
                    {modal.kind === "attach-file" && modal.description}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 rounded-lg"
                aria-label="Close modal"
                disabled={busy}
                onClick={onClose}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            {/* Modal Body */}
            <div className="p-5">
              {(modal.kind === "pdf-password" ||
                modal.kind === "pdf-password-retry" ||
                modal.kind === "pdf-encrypt-password") && (
                <form
                  className="space-y-4"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (!textValue) return;
                    if (modal.kind === "pdf-encrypt-password") {
                      onSubmitEncryptPassword(modal.fileId, textValue);
                    } else {
                      const nextAttempt =
                        modal.kind === "pdf-password-retry" ? modal.attempt + 1 : 1;
                      onSubmitPdfPassword(modal.fileId, textValue, nextAttempt);
                    }
                  }}
                >
                  <div className="space-y-1.5">
                    <Label htmlFor="hitl-password-input">
                      {modal.kind === "pdf-password-retry"
                        ? `Try another password (attempt #${modal.attempt + 1})`
                        : "PDF password"}
                    </Label>
                    <div className="relative">
                      <Input
                        ref={inputRef}
                        id="hitl-password-input"
                        type={showPassword ? "text" : "password"}
                        autoComplete="off"
                        value={textValue}
                        onChange={(event) => setTextValue(event.target.value)}
                        placeholder={
                          modal.kind === "pdf-encrypt-password"
                            ? "Enter a password to lock this PDF"
                            : "Enter the PDF password"
                        }
                        className="pr-10"
                        disabled={busy}
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <ShieldCheck className="h-3.5 w-3.5 text-primary shrink-0" />
                      Held in memory only for this action. Nothing is uploaded.
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <Button type="button" variant="ghost" disabled={busy} onClick={onClose}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={busy || textValue.length === 0}>
                      {busy ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : modal.kind === "pdf-password-retry" ? (
                        <RotateCcw className="h-4 w-4" />
                      ) : modal.kind === "pdf-encrypt-password" ? (
                        <Lock className="h-4 w-4" />
                      ) : (
                        <LockOpen className="h-4 w-4" />
                      )}
                      {modal.kind === "pdf-password-retry"
                        ? "Try Again"
                        : modal.kind === "pdf-encrypt-password"
                          ? "Protect PDF"
                          : "Unlock PDF"}
                    </Button>
                  </div>
                </form>
              )}

              {modal.kind === "markdown-input" && (
                <form
                  className="space-y-4"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (!textValue.trim()) return;
                    onSubmitMarkdown(textValue);
                  }}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="hitl-md-input">Markdown content</Label>
                      <button
                        type="button"
                        onClick={() => setTextValue(SAMPLE_MARKDOWN)}
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        Load sample
                      </button>
                    </div>
                    <Textarea
                      ref={textareaRef}
                      id="hitl-md-input"
                      rows={8}
                      value={textValue}
                      onChange={(event) => setTextValue(event.target.value)}
                      placeholder="# Title&#10;&#10;Write or paste markdown here..."
                      className="font-mono text-xs sm:text-sm"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <Button type="button" variant="ghost" onClick={onClose}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={!textValue.trim()}>
                      Convert to PDF
                    </Button>
                  </div>
                </form>
              )}

              {(modal.kind === "json-input" || modal.kind === "json-retry") && (
                <form
                  className="space-y-4"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (!textValue.trim()) return;
                    const nextAttempt = modal.kind === "json-retry" ? modal.attempt + 1 : 1;
                    onSubmitJson(textValue, nextAttempt);
                  }}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="hitl-json-input">JSON payload</Label>
                      <button
                        type="button"
                        onClick={() =>
                          setTextValue('{"tool":"command-desk","aiUsed":false,"features":["openui","hitl"]}')
                        }
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        Load sample
                      </button>
                    </div>
                    <Textarea
                      ref={textareaRef}
                      id="hitl-json-input"
                      rows={7}
                      value={textValue}
                      onChange={(event) => setTextValue(event.target.value)}
                      placeholder='{"hello": "world"}'
                      className="font-mono text-xs sm:text-sm"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <Button type="button" variant="ghost" onClick={onClose}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={!textValue.trim()}>
                      {modal.kind === "json-retry" ? "Re-validate & Format" : "Format JSON"}
                    </Button>
                  </div>
                </form>
              )}

              {modal.kind === "compress-mode" && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    {(
                      [
                        {
                          id: "lossless",
                          title: "Lossless",
                          desc: "Recompresses object streams without touching text or resolution.",
                        },
                        {
                          id: "balanced",
                          title: "Balanced (150 DPI)",
                          desc: "Rasterizes pages cleanly at 150 DPI JPEG for big size savings.",
                        },
                        {
                          id: "strong",
                          title: "Strong (96 DPI)",
                          desc: "Maximum shrinkage for scanned or image-heavy PDFs.",
                        },
                      ] as const
                    ).map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setCompressionMode(option.id)}
                        className={cn(
                          "w-full rounded-xl border p-3 text-left transition-colors",
                          compressionMode === option.id
                            ? "border-primary bg-primary/8"
                            : "border-border/80 hover:bg-secondary/40",
                        )}
                      >
                        <div className="text-sm font-semibold text-foreground">{option.title}</div>
                        <div className="text-xs text-muted-foreground">{option.desc}</div>
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <Button type="button" variant="ghost" disabled={busy} onClick={onClose}>
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      disabled={busy}
                      onClick={() => onSubmitCompressMode(modal.fileId, compressionMode)}
                    >
                      {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                      Compress PDF
                    </Button>
                  </div>
                </div>
              )}

              {modal.kind === "attach-file" && (
                <div className="space-y-4">
                  <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border/80 bg-secondary/25 px-4 py-7 text-center transition-colors hover:border-primary/50 hover:bg-primary/5">
                    <Upload className="h-6 w-6 text-primary" aria-hidden="true" />
                    <span className="text-sm font-medium text-foreground">
                      Choose {modal.multiple ? "files" : "a file"} from your device
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Processed locally in your browser
                    </span>
                    <input
                      type="file"
                      accept={modal.accept}
                      multiple={modal.multiple}
                      className="sr-only"
                      onChange={async (event) => {
                        const rawFiles = Array.from(event.target.files ?? []);
                        event.target.value = "";
                        if (rawFiles.length === 0) return;
                        const classified = await Promise.all(rawFiles.map(classifyUploadedFile));
                        const expectedKind =
                          modal.targetIntent.startsWith("pdf-")
                            ? "pdf"
                            : modal.targetIntent === "docx-to-markdown"
                              ? "docx"
                              : modal.targetIntent === "image-to-pdf"
                                ? "image"
                                : null;
                        if (expectedKind) {
                          const invalid = classified.find((f) => f.kind !== expectedKind);
                          if (invalid) {
                            setLocalError(
                              `${invalid.name} is not a valid ${expectedKind.toUpperCase()} file.`,
                            );
                            return;
                          }
                        }
                        const next = modal.multiple
                          ? [...stagedFiles, ...classified]
                          : classified.slice(0, 1);
                        setLocalError(null);
                        setStagedFiles(next);
                        if (!modal.multiple && next.length >= modal.minFiles) {
                          onSubmitFiles(next, modal.targetIntent);
                        }
                      }}
                    />
                  </label>

                  {stagedFiles.length > 0 && (
                    <div className="space-y-1.5">
                      {stagedFiles.map((file) => (
                        <div
                          key={file.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-secondary/35 px-3 py-2 text-xs"
                        >
                          <span className="truncate font-medium">{file.name}</span>
                          <span className="shrink-0 text-muted-foreground tabular-nums">
                            {formatBytes(file.size)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {localError && (
                    <p role="alert" className="text-xs text-destructive">
                      {localError}
                    </p>
                  )}

                  <div className="flex items-center justify-end gap-2">
                    <Button type="button" variant="ghost" onClick={onClose}>
                      Cancel
                    </Button>
                    {modal.multiple && (
                      <Button
                        type="button"
                        disabled={stagedFiles.length < modal.minFiles}
                        onClick={() => {
                          if (stagedFiles.length < modal.minFiles) {
                            setLocalError(`Select at least ${modal.minFiles} files.`);
                            return;
                          }
                          onSubmitFiles(stagedFiles, modal.targetIntent);
                        }}
                      >
                        Continue ({stagedFiles.length})
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
