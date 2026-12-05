import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Renderer } from "@openuidev/react-lang";
import { Link, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowUp,
  ChevronLeft,
  Code2,
  Cpu,
  FileUp,
  FolderOpen,
  Laptop,
  Loader2,
  Paperclip,
  Plus,
  RotateCcw,
  ShieldCheck,
  Slash,
  Sparkles,
  Terminal,
  X,
} from "lucide-react";
import { MarkdownPreview } from "@/components/MarkdownPreview";
import {
  classifyUploadedFile,
  HumanLoopModal,
  type AttachedCommandFile,
  type HumanLoopModalState,
} from "@/components/poc/HumanLoopModal";
import { commandOpenUILibrary } from "@/components/poc/openuiLibrary";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ALL_QUICK_ACTIONS,
  buildCodePreviewOpenUI,
  buildDisambiguationOpenUI,
  buildModalPromptOpenUI,
  buildNoticeOpenUI,
  buildResultOpenUI,
  openuiStr,
  resolveCommandIntent,
  type CommandIntentId,
  type CompressionMode,
} from "@/lib/commandRouter";
import { docxToMarkdown } from "@/lib/docx";
import {
  exportMarkdownPreviewToPdf,
  extractMarkdownPdfTitle,
} from "@/lib/markdownPdf";
import {
  compressAggressive,
  compressLossless,
  decryptPdf,
  downloadBytes,
  encryptPdf,
  formatBytes,
  imagesToPdf,
  inspectPdf,
  mergePdfs,
} from "@/lib/pdf";
import { cn } from "@/lib/utils";

type StoredArtifact =
  | {
      kind: "binary";
      id: string;
      filename: string;
      mimeType: string;
      bytes: Uint8Array;
    }
  | {
      kind: "markdown";
      id: string;
      title: string;
      markdown: string;
    };

interface ThreadMessage {
  id: string;
  role: "user" | "assistant";
  text?: string;
  files?: Array<{ id: string; name: string; size: number; kind: string }>;
  openuiSource?: string;
  routeBadge?: string;
}

const isPasswordError = (error: unknown): boolean =>
  error instanceof Error &&
  (error.message.includes("NEEDS PASSWORD") || error.message.includes("Password incorrect"));

function generateStrongPassword(length = 20): string {
  const charset =
    "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*-_=+";
  const values = new Uint32Array(length);
  crypto.getRandomValues(values);
  return Array.from(values, (val) => charset[val % charset.length]).join("");
}

export function CommandPocPage() {
  const prefersReducedMotion = useReducedMotion();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<ThreadMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [composerFiles, setComposerFiles] = useState<AttachedCommandFile[]>([]);
  const [sessionFileCount, setSessionFileCount] = useState(0);
  const [activeModal, setActiveModal] = useState<HumanLoopModalState | null>(null);
  const [modalBusy, setModalBusy] = useState(false);
  const [isWorking, setIsWorking] = useState(false);
  const [showOpenUISource, setShowOpenUISource] = useState(false);
  const [slashMenuOpen, setSlashMenuOpen] = useState(false);
  const [slashIndex, setSlashIndex] = useState(0);
  const [toastNotice, setToastNotice] = useState<string | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [pendingPrint, setPendingPrint] = useState<{
    artifactId: string;
    markdown: string;
  } | null>(null);

  const filesByIdRef = useRef<Map<string, AttachedCommandFile>>(new Map());
  const sessionFileIdsRef = useRef<string[]>([]);
  const artifactsRef = useRef<Map<string, StoredArtifact>>(new Map());
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const printRootRef = useRef<HTMLDivElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastNotice(msg);
  }, []);

  useEffect(() => {
    if (!toastNotice) return;
    const timer = window.setTimeout(() => setToastNotice(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toastNotice]);

  useEffect(() => {
    if (messages.length === 0 && !isWorking) return;
    threadEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, isWorking]);

  // Auto-grow bottom textarea up to ~144px
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [inputText]);

  const slashQuery = useMemo(() => {
    if (!inputText.startsWith("/")) return null;
    return inputText.slice(1).trim().toLowerCase();
  }, [inputText]);

  const filteredSlashActions = useMemo(() => {
    if (slashQuery === null && !slashMenuOpen) return [];
    const q = slashQuery ?? "";
    if (!q) return ALL_QUICK_ACTIONS;
    return ALL_QUICK_ACTIONS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.hint.toLowerCase().includes(q) ||
        item.badge.toLowerCase().includes(q) ||
        item.intent.toLowerCase().includes(q),
    );
  }, [slashQuery, slashMenuOpen]);

  const isSlashVisible =
    (slashMenuOpen || slashQuery !== null) && filteredSlashActions.length > 0;

  useEffect(() => {
    setSlashIndex(0);
  }, [slashQuery, slashMenuOpen]);

  const appendAssistantOpenUI = useCallback(
    (openuiSource: string, routeBadge?: string) => {
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          openuiSource,
          routeBadge,
        },
      ]);
    },
    [],
  );

  // Render hidden MarkdownPreview -> wait one frame -> trigger print-to-PDF
  useEffect(() => {
    if (!pendingPrint) return;
    let cancelled = false;

    const frameId = window.requestAnimationFrame(() => {
      if (cancelled || !printRootRef.current) return;
      void exportMarkdownPreviewToPdf(printRootRef.current, pendingPrint.markdown)
        .catch((err) => {
          if (cancelled) return;
          const msg =
            err instanceof Error
              ? err.message
              : "Could not open the print window. Try clicking Print / Save PDF again.";
          appendAssistantOpenUI(
            buildNoticeOpenUI({
              tone: "warning",
              title: "Print dialog blocked",
              message: msg,
            }),
            "Markdown -> PDF",
          );
        })
        .finally(() => {
          if (!cancelled) setPendingPrint(null);
        });
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frameId);
    };
  }, [pendingPrint, appendAssistantOpenUI]);

  const registerFiles = useCallback((files: AttachedCommandFile[]) => {
    for (const file of files) {
      filesByIdRef.current.set(file.id, file);
      sessionFileIdsRef.current.push(file.id);
    }
    if (files.length > 0) {
      setSessionFileCount(sessionFileIdsRef.current.length);
    }
  }, []);

  const getRecentFilesByKind = useCallback(
    (kind: AttachedCommandFile["kind"], currentBatch: AttachedCommandFile[]) => {
      const fromBatch = currentBatch.filter((f) => f.kind === kind);
      if (fromBatch.length > 0) return fromBatch;
      const allSession = sessionFileIdsRef.current
        .map((id) => filesByIdRef.current.get(id))
        .filter((f): f is AttachedCommandFile => Boolean(f && f.kind === kind));
      return allSession.length > 0 ? [allSession[allSession.length - 1]] : [];
    },
    [],
  );

  const runMarkdownToPdf = useCallback(
    (markdown: string, sourceLabel: string) => {
      const title = extractMarkdownPdfTitle(markdown);
      const wordCount = markdown.trim().split(/\s+/).filter(Boolean).length;
      const artifactId = crypto.randomUUID();
      artifactsRef.current.set(artifactId, {
        kind: "markdown",
        id: artifactId,
        title,
        markdown,
      });

      setPendingPrint({ artifactId, markdown });
      appendAssistantOpenUI(
        buildResultOpenUI({
          title,
          subtitle: `${wordCount} words • ${sourceLabel}`,
          badge: "Print-Ready PDF",
          summary:
            "Rendered with Pocket DevTools print stylesheet (fonts, code wrapping, and GFM tables). Use Save as PDF in the print view.",
          primaryLabel: "Print / Save PDF",
          primaryActionExpr: `@PrintMarkdown(${openuiStr(artifactId)})`,
        }),
        "markdown-to-pdf",
      );
    },
    [appendAssistantOpenUI],
  );

  const startUnlockPdf = useCallback(
    async (file: AttachedCommandFile) => {
      setIsWorking(true);
      try {
        const info = await inspectPdf(file.bytes);
        if (!info.isEncrypted) {
          appendAssistantOpenUI(
            buildNoticeOpenUI({
              tone: "info",
              title: "No password to remove",
              message: `${file.name} (${info.pageCount} pages) is not encrypted or restricted.`,
            }),
            "pdf-unlock",
          );
          return;
        }

        // Permission-only restrictions clear with an empty password.
        try {
          const result = await decryptPdf(file.bytes, "");
          const artifactId = crypto.randomUUID();
          artifactsRef.current.set(artifactId, {
            kind: "binary",
            id: artifactId,
            filename: `unlocked-${file.name}`,
            mimeType: "application/pdf",
            bytes: result.bytes,
          });
          appendAssistantOpenUI(
            buildResultOpenUI({
              title: `unlocked-${file.name}`,
              subtitle: `${formatBytes(result.bytes.length)} • Cleared restrictions`,
              badge: "Unlocked",
              summary: result.rebuilt
                ? "Restrictions removed using a page-level rebuild."
                : "Restrictions removed locally without re-encoding pages.",
              primaryLabel: "Download unlocked PDF",
              primaryActionExpr: `@DownloadArtifact(${openuiStr(artifactId)})`,
            }),
            "pdf-unlock",
          );
          return;
        } catch (err) {
          if (!isPasswordError(err)) {
            appendAssistantOpenUI(
              buildNoticeOpenUI({
                tone: "error",
                title: "Could not read PDF",
                message: `${file.name} appears to be corrupt or uses an unsupported format.`,
              }),
              "pdf-unlock",
            );
            return;
          }
        }

        // Needs user password -> open primary Human-in-the-Loop modal!
        setActiveModal({
          kind: "pdf-password",
          fileId: file.id,
          fileName: file.name,
        });
        appendAssistantOpenUI(
          buildModalPromptOpenUI({
            tone: "info",
            title: `Password needed for ${file.name}`,
            message:
              "Enter the password in the popup modal to unlock this PDF locally.",
            buttonLabel: "Enter Password",
            modalKind: "pdf-password",
            artifactId: file.id,
          }),
          "HITL • Primary Modal",
        );
      } catch {
        appendAssistantOpenUI(
          buildNoticeOpenUI({
            tone: "error",
            title: "Could not inspect PDF",
            message: `${file.name} could not be read. It may be corrupt.`,
          }),
          "pdf-unlock",
        );
      } finally {
        setIsWorking(false);
      }
    },
    [appendAssistantOpenUI],
  );

  const runCompressPdf = useCallback(
    async (file: AttachedCommandFile, mode: CompressionMode) => {
      setIsWorking(true);
      setModalBusy(true);
      try {
        const result =
          mode === "lossless"
            ? await compressLossless(file.bytes)
            : await compressAggressive(file.bytes, {
                dpi: mode === "strong" ? 96 : 150,
                quality: mode === "strong" ? 0.6 : 0.78,
              });
        const artifactId = crypto.randomUUID();
        artifactsRef.current.set(artifactId, {
          kind: "binary",
          id: artifactId,
          filename: `compressed-${file.name}`,
          mimeType: "application/pdf",
          bytes: result.bytes,
        });
        const pct =
          file.size > 0
            ? Math.max(0, Math.round((result.saved / file.size) * 100))
            : 0;
        setActiveModal(null);
        appendAssistantOpenUI(
          buildResultOpenUI({
            title: `compressed-${file.name}`,
            subtitle: `${formatBytes(file.size)} → ${formatBytes(result.bytes.length)} (${pct}% saved)`,
            badge: mode.toUpperCase(),
            summary:
              result.saved > 0
                ? `Saved ${formatBytes(result.saved)} locally in your browser.`
                : "File is already compact; kept original smaller bytes.",
            primaryLabel: "Download compressed PDF",
            primaryActionExpr: `@DownloadArtifact(${openuiStr(artifactId)})`,
          }),
          "pdf-compress",
        );
      } catch (err) {
        setActiveModal(null);
        appendAssistantOpenUI(
          buildNoticeOpenUI({
            tone: "error",
            title: "Compression failed",
            message:
              err instanceof Error
                ? err.message
                : `Could not compress ${file.name}. Encrypted PDFs must be unlocked first.`,
          }),
          "pdf-compress",
        );
      } finally {
        setIsWorking(false);
        setModalBusy(false);
      }
    },
    [appendAssistantOpenUI],
  );

  const runMergePdfs = useCallback(
    async (files: AttachedCommandFile[]) => {
      setIsWorking(true);
      try {
        const bytes = await mergePdfs(files.map((f) => f.bytes));
        const artifactId = crypto.randomUUID();
        artifactsRef.current.set(artifactId, {
          kind: "binary",
          id: artifactId,
          filename: "merged.pdf",
          mimeType: "application/pdf",
          bytes,
        });
        appendAssistantOpenUI(
          buildResultOpenUI({
            title: "merged.pdf",
            subtitle: `${files.length} PDFs combined • ${formatBytes(bytes.length)}`,
            badge: "Merged",
            summary: `Combined ${files.map((f) => f.name).join(", ")} into one PDF.`,
            primaryLabel: "Download merged PDF",
            primaryActionExpr: `@DownloadArtifact(${openuiStr(artifactId)})`,
          }),
          "pdf-merge",
        );
      } catch (err) {
        appendAssistantOpenUI(
          buildNoticeOpenUI({
            tone: "error",
            title: "Merge failed",
            message:
              err instanceof Error
                ? err.message
                : "Could not merge those PDFs. Ensure none are password-locked.",
          }),
          "pdf-merge",
        );
      } finally {
        setIsWorking(false);
      }
    },
    [appendAssistantOpenUI],
  );

  const runDocxToMarkdown = useCallback(
    async (file: AttachedCommandFile) => {
      setIsWorking(true);
      try {
        const result = await docxToMarkdown(file.bytes);
        const artifactId = crypto.randomUUID();
        artifactsRef.current.set(artifactId, {
          kind: "markdown",
          id: artifactId,
          title: file.name.replace(/\.docx$/i, ""),
          markdown: result.markdown,
        });
        appendAssistantOpenUI(
          buildCodePreviewOpenUI({
            title: `${file.name} → Markdown`,
            language: "markdown",
            code: result.markdown || "(Empty document)",
            copyLabel: "Copy Markdown",
            followUpLabel: "Convert to PDF",
            followUpActionExpr: `@ChainMarkdownToPdf(${openuiStr(artifactId)})`,
          }),
          "docx-to-markdown",
        );
      } catch (err) {
        appendAssistantOpenUI(
          buildNoticeOpenUI({
            tone: "error",
            title: "Word conversion failed",
            message: err instanceof Error ? err.message : "Could not read .docx file.",
          }),
          "docx-to-markdown",
        );
      } finally {
        setIsWorking(false);
      }
    },
    [appendAssistantOpenUI],
  );

  const runImageToPdf = useCallback(
    async (files: AttachedCommandFile[]) => {
      setIsWorking(true);
      try {
        const bytes = await imagesToPdf(files.map((f) => f.bytes));
        const artifactId = crypto.randomUUID();
        artifactsRef.current.set(artifactId, {
          kind: "binary",
          id: artifactId,
          filename: "images.pdf",
          mimeType: "application/pdf",
          bytes,
        });
        appendAssistantOpenUI(
          buildResultOpenUI({
            title: "images.pdf",
            subtitle: `${files.length} image${files.length === 1 ? "" : "s"} • ${formatBytes(bytes.length)}`,
            badge: "Image → PDF",
            summary: "Each image was placed onto a sized PDF page locally.",
            primaryLabel: "Download PDF",
            primaryActionExpr: `@DownloadArtifact(${openuiStr(artifactId)})`,
          }),
          "image-to-pdf",
        );
      } catch (err) {
        appendAssistantOpenUI(
          buildNoticeOpenUI({
            tone: "error",
            title: "Image to PDF failed",
            message: err instanceof Error ? err.message : "Could not convert images.",
          }),
          "image-to-pdf",
        );
      } finally {
        setIsWorking(false);
      }
    },
    [appendAssistantOpenUI],
  );

  const runJsonFormat = useCallback(
    (jsonText: string, attempt: number) => {
      try {
        const parsed = JSON.parse(jsonText);
        const formatted = JSON.stringify(parsed, null, 2);
        setActiveModal(null);
        appendAssistantOpenUI(
          buildCodePreviewOpenUI({
            title: "Formatted JSON",
            language: "json",
            code: formatted,
            copyLabel: "Copy JSON",
          }),
          "json-format",
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Invalid JSON syntax.";
        setActiveModal({
          kind: "json-retry",
          initialText: jsonText,
          errorMessage: `${msg} Fix the syntax below and retry.`,
          attempt,
        });
      }
    },
    [appendAssistantOpenUI],
  );

  const executeIntent = useCallback(
    async (
      intent: CommandIntentId,
      rawText: string,
      batchFiles: AttachedCommandFile[],
      extractedParams: ReturnType<typeof resolveCommandIntent>["extractedParams"],
      matchedVia: string,
    ) => {
      switch (intent) {
        case "markdown-to-pdf": {
          const mdFile =
            getRecentFilesByKind("markdown", batchFiles)[0] ??
            getRecentFilesByKind("text", batchFiles)[0];
          if (extractedParams.markdown) {
            runMarkdownToPdf(extractedParams.markdown, "inline markdown");
            return;
          }
          if (mdFile) {
            const text = new TextDecoder().decode(mdFile.bytes);
            runMarkdownToPdf(text, mdFile.name);
            return;
          }
          setActiveModal({ kind: "markdown-input" });
          appendAssistantOpenUI(
            buildModalPromptOpenUI({
              tone: "info",
              title: "Markdown input needed",
              message: "Paste your markdown in the modal to generate a print-ready PDF.",
              buttonLabel: "Open Markdown Editor",
              modalKind: "markdown-input",
            }),
            `HITL • ${matchedVia}`,
          );
          return;
        }

        case "pdf-unlock": {
          const pdfFile = getRecentFilesByKind("pdf", batchFiles)[0];
          if (!pdfFile) {
            setActiveModal({
              kind: "attach-file",
              targetIntent: "pdf-unlock",
              title: "Select a PDF to unlock",
              description: "Choose the password-protected or restricted PDF.",
              accept: "application/pdf,.pdf",
              multiple: false,
              minFiles: 1,
            });
            appendAssistantOpenUI(
              buildModalPromptOpenUI({
                tone: "info",
                title: "Attach a PDF to remove its password",
                message: "Select a locked PDF in the modal to begin.",
                buttonLabel: "Choose PDF",
                modalKind: "attach-pdf-unlock",
              }),
              `HITL • ${matchedVia}`,
            );
            return;
          }
          await startUnlockPdf(pdfFile);
          return;
        }

        case "pdf-encrypt": {
          const pdfFile = getRecentFilesByKind("pdf", batchFiles)[0];
          if (!pdfFile) {
            setActiveModal({
              kind: "attach-file",
              targetIntent: "pdf-encrypt",
              title: "Select a PDF to protect",
              description: "Choose the PDF you want to lock with a password.",
              accept: "application/pdf,.pdf",
              multiple: false,
              minFiles: 1,
            });
            appendAssistantOpenUI(
              buildModalPromptOpenUI({
                tone: "info",
                title: "Attach a PDF to protect",
                message: "Select a PDF in the modal to set an open password.",
                buttonLabel: "Choose PDF",
                modalKind: "attach-pdf-encrypt",
              }),
              `HITL • ${matchedVia}`,
            );
            return;
          }
          setActiveModal({
            kind: "pdf-encrypt-password",
            fileId: pdfFile.id,
            fileName: pdfFile.name,
          });
          appendAssistantOpenUI(
            buildModalPromptOpenUI({
              tone: "info",
              title: `Set password for ${pdfFile.name}`,
              message: "Enter the open password in the popup modal.",
              buttonLabel: "Set Password",
              modalKind: "pdf-encrypt-password",
              artifactId: pdfFile.id,
            }),
            "HITL • Primary Modal",
          );
          return;
        }

        case "pdf-compress": {
          const pdfFile = getRecentFilesByKind("pdf", batchFiles)[0];
          if (!pdfFile) {
            setActiveModal({
              kind: "attach-file",
              targetIntent: "pdf-compress",
              title: "Select a PDF to compress",
              description: "Choose the PDF you want to shrink.",
              accept: "application/pdf,.pdf",
              multiple: false,
              minFiles: 1,
            });
            appendAssistantOpenUI(
              buildModalPromptOpenUI({
                tone: "info",
                title: "Attach a PDF to compress",
                message: "Select a PDF in the modal to choose a compression level.",
                buttonLabel: "Choose PDF",
                modalKind: "attach-pdf-compress",
              }),
              `HITL • ${matchedVia}`,
            );
            return;
          }
          if (extractedParams.compressionMode) {
            await runCompressPdf(pdfFile, extractedParams.compressionMode);
            return;
          }
          setActiveModal({
            kind: "compress-mode",
            fileId: pdfFile.id,
            fileName: pdfFile.name,
            fileSize: pdfFile.size,
          });
          appendAssistantOpenUI(
            buildModalPromptOpenUI({
              tone: "info",
              title: `Compression level for ${pdfFile.name}`,
              message: "Pick Lossless, Balanced, or Strong in the popup modal.",
              buttonLabel: "Choose Compression Level",
              modalKind: "compress-mode",
              artifactId: pdfFile.id,
            }),
            "HITL • Primary Modal",
          );
          return;
        }

        case "pdf-merge": {
          const batchPdfs = batchFiles.filter((f) => f.kind === "pdf");
          const sessionPdfs = sessionFileIdsRef.current
            .map((id) => filesByIdRef.current.get(id))
            .filter((f): f is AttachedCommandFile => Boolean(f && f.kind === "pdf"));
          const candidates = batchPdfs.length >= 2 ? batchPdfs : sessionPdfs;
          if (candidates.length < 2) {
            setActiveModal({
              kind: "attach-file",
              targetIntent: "pdf-merge",
              title: "Select 2 or more PDFs to merge",
              description: "Choose multiple PDF files to combine into one document.",
              accept: "application/pdf,.pdf",
              multiple: true,
              minFiles: 2,
            });
            appendAssistantOpenUI(
              buildModalPromptOpenUI({
                tone: "info",
                title: "Attach 2 or more PDFs to merge",
                message: "Select multiple PDF files in the modal to combine them.",
                buttonLabel: "Choose PDFs",
                modalKind: "attach-pdf-merge",
              }),
              `HITL • ${matchedVia}`,
            );
            return;
          }
          await runMergePdfs(candidates);
          return;
        }

        case "docx-to-markdown": {
          const docxFile = getRecentFilesByKind("docx", batchFiles)[0];
          if (!docxFile) {
            setActiveModal({
              kind: "attach-file",
              targetIntent: "docx-to-markdown",
              title: "Select a Word (.docx) file",
              description: "Choose a .docx document to extract clean Markdown.",
              accept:
                ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document",
              multiple: false,
              minFiles: 1,
            });
            appendAssistantOpenUI(
              buildModalPromptOpenUI({
                tone: "info",
                title: "Attach a Word (.docx) file",
                message: "Select a .docx file in the modal to extract clean Markdown.",
                buttonLabel: "Choose Word File",
                modalKind: "attach-docx",
              }),
              `HITL • ${matchedVia}`,
            );
            return;
          }
          await runDocxToMarkdown(docxFile);
          return;
        }

        case "image-to-pdf": {
          const imgs = batchFiles.filter((f) => f.kind === "image");
          const targetImgs =
            imgs.length > 0 ? imgs : getRecentFilesByKind("image", batchFiles);
          if (targetImgs.length === 0) {
            setActiveModal({
              kind: "attach-file",
              targetIntent: "image-to-pdf",
              title: "Select images to bundle into PDF",
              description: "Supports PNG, JPEG, WebP, GIF, and BMP.",
              accept: "image/*",
              multiple: true,
              minFiles: 1,
            });
            appendAssistantOpenUI(
              buildModalPromptOpenUI({
                tone: "info",
                title: "Attach images to convert",
                message: "Select one or more images in the modal to create a PDF.",
                buttonLabel: "Choose Images",
                modalKind: "attach-images",
              }),
              `HITL • ${matchedVia}`,
            );
            return;
          }
          await runImageToPdf(targetImgs);
          return;
        }

        case "json-format": {
          const jsonFile = getRecentFilesByKind("json", batchFiles)[0];
          if (extractedParams.jsonText) {
            runJsonFormat(extractedParams.jsonText, 1);
            return;
          }
          if (jsonFile) {
            runJsonFormat(new TextDecoder().decode(jsonFile.bytes), 1);
            return;
          }
          setActiveModal({ kind: "json-input" });
          appendAssistantOpenUI(
            buildModalPromptOpenUI({
              tone: "info",
              title: "JSON input needed",
              message: "Paste raw JSON in the modal to validate and format it.",
              buttonLabel: "Open JSON Editor",
              modalKind: "json-input",
            }),
            `HITL • ${matchedVia}`,
          );
          return;
        }

        case "password-gen": {
          const generated = generateStrongPassword(20);
          appendAssistantOpenUI(
            buildCodePreviewOpenUI({
              title: "Generated 20-char Password",
              language: "secret",
              code: generated,
              copyLabel: "Copy Password",
            }),
            "password-gen",
          );
          return;
        }

        case "uuid-gen": {
          const uuid = crypto.randomUUID();
          appendAssistantOpenUI(
            buildCodePreviewOpenUI({
              title: "Generated UUID v4",
              language: "uuid",
              code: uuid,
              copyLabel: "Copy UUID",
            }),
            "uuid-gen",
          );
          return;
        }

        case "base64": {
          const mode = extractedParams.base64Mode ?? "encode";
          const source = extractedParams.base64Text;
          if (!source) {
            appendAssistantOpenUI(
              buildNoticeOpenUI({
                tone: "info",
                title: "Provide text to encode or decode",
                message: 'Example: "base64 encode hello world" or "base64 decode aGVsbG8=".',
              }),
              "base64",
            );
            return;
          }
          try {
            const output =
              mode === "decode"
                ? new TextDecoder().decode(
                    Uint8Array.from(atob(source), (ch) => ch.charCodeAt(0)),
                  )
                : btoa(String.fromCharCode(...new TextEncoder().encode(source)));
            appendAssistantOpenUI(
              buildCodePreviewOpenUI({
                title: mode === "decode" ? "Base64 Decoded" : "Base64 Encoded",
                language: "text",
                code: output,
                copyLabel: "Copy Result",
              }),
              "base64",
            );
          } catch {
            appendAssistantOpenUI(
              buildNoticeOpenUI({
                tone: "error",
                title: "Invalid Base64 input",
                message: "That string could not be decoded as valid Base64.",
              }),
              "base64",
            );
          }
          return;
        }

        default: {
          const fallbackSuggestions = resolveCommandIntent(
            rawText,
            batchFiles.map(({ id, name, size, kind }) => ({ id, name, size, kind })),
          ).suggestions;
          appendAssistantOpenUI(
            buildDisambiguationOpenUI(
              batchFiles.length > 0
                ? "Pick an action for your attached file"
                : "Not sure which tool you meant",
              batchFiles.length > 0
                ? `Attached: ${batchFiles.map((f) => f.name).join(", ")}. Choose one of these local workflows:`
                : "No AI model is running here — choose a quick workflow below or type / to browse actions.",
              fallbackSuggestions,
            ),
            "Disambiguation",
          );
        }
      }
    },
    [
      appendAssistantOpenUI,
      getRecentFilesByKind,
      runCompressPdf,
      runDocxToMarkdown,
      runImageToPdf,
      runJsonFormat,
      runMarkdownToPdf,
      runMergePdfs,
      startUnlockPdf,
    ],
  );

  const handleSend = useCallback(
    async (
      overrideText?: string,
      intentOverride?: Exclude<CommandIntentId, "ambiguous" | "unknown">,
    ) => {
      const text = (overrideText ?? inputText).trim();
      const files = [...composerFiles];
      if (!text && files.length === 0 && !intentOverride) return;

      registerFiles(files);
      setInputText("");
      setComposerFiles([]);
      setSlashMenuOpen(false);

      const displayLabel =
        text ||
        (intentOverride
          ? ALL_QUICK_ACTIONS.find((q) => q.intent === intentOverride)?.label ??
            intentOverride
          : files.map((f) => f.name).join(", "));

      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "user",
          text: displayLabel,
          files: files.map(({ id, name, size, kind }) => ({ id, name, size, kind })),
        },
      ]);

      const resolution = resolveCommandIntent(
        text,
        files.map(({ id, name, size, kind }) => ({ id, name, size, kind })),
        intentOverride,
      );

      await executeIntent(
        resolution.intent,
        text,
        files,
        resolution.extractedParams,
        resolution.matchedVia,
      );
    },
    [composerFiles, executeIntent, inputText, registerFiles],
  );

  const handleOpenUIAction = useCallback(
    async (event: { type: string; params: Record<string, unknown> }) => {
      switch (event.type) {
        case "TriggerIntent": {
          const intent = event.params.intent as Exclude<
            CommandIntentId,
            "ambiguous" | "unknown"
          >;
          const label = typeof event.params.label === "string" ? event.params.label : undefined;
          await handleSend(label, intent);
          return;
        }
        case "OpenModal": {
          const modalKind = String(event.params.modalKind ?? "");
          const artifactId =
            typeof event.params.artifactId === "string" ? event.params.artifactId : undefined;
          if (modalKind === "pdf-password" && artifactId) {
            const file = filesByIdRef.current.get(artifactId);
            if (file) {
              setActiveModal({ kind: "pdf-password", fileId: file.id, fileName: file.name });
            }
          } else if (modalKind === "pdf-encrypt-password" && artifactId) {
            const file = filesByIdRef.current.get(artifactId);
            if (file) {
              setActiveModal({
                kind: "pdf-encrypt-password",
                fileId: file.id,
                fileName: file.name,
              });
            }
          } else if (modalKind === "markdown-input") {
            setActiveModal({ kind: "markdown-input" });
          } else if (modalKind === "json-input") {
            setActiveModal({ kind: "json-input" });
          } else if (modalKind === "compress-mode" && artifactId) {
            const file = filesByIdRef.current.get(artifactId);
            if (file) {
              setActiveModal({
                kind: "compress-mode",
                fileId: file.id,
                fileName: file.name,
                fileSize: file.size,
              });
            }
          } else if (modalKind === "attach-pdf-unlock") {
            setActiveModal({
              kind: "attach-file",
              targetIntent: "pdf-unlock",
              title: "Select a PDF to unlock",
              description: "Choose the password-protected or restricted PDF.",
              accept: "application/pdf,.pdf",
              multiple: false,
              minFiles: 1,
            });
          } else if (modalKind === "attach-pdf-encrypt") {
            setActiveModal({
              kind: "attach-file",
              targetIntent: "pdf-encrypt",
              title: "Select a PDF to protect",
              description: "Choose the PDF you want to lock with a password.",
              accept: "application/pdf,.pdf",
              multiple: false,
              minFiles: 1,
            });
          } else if (modalKind === "attach-pdf-compress") {
            setActiveModal({
              kind: "attach-file",
              targetIntent: "pdf-compress",
              title: "Select a PDF to compress",
              description: "Choose the PDF you want to shrink.",
              accept: "application/pdf,.pdf",
              multiple: false,
              minFiles: 1,
            });
          } else if (modalKind === "attach-pdf-merge") {
            setActiveModal({
              kind: "attach-file",
              targetIntent: "pdf-merge",
              title: "Select 2 or more PDFs to merge",
              description: "Choose multiple PDF files to combine into one document.",
              accept: "application/pdf,.pdf",
              multiple: true,
              minFiles: 2,
            });
          } else if (modalKind === "attach-docx") {
            setActiveModal({
              kind: "attach-file",
              targetIntent: "docx-to-markdown",
              title: "Select a Word (.docx) file",
              description: "Choose a .docx document to extract clean Markdown.",
              accept:
                ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document",
              multiple: false,
              minFiles: 1,
            });
          } else if (modalKind === "attach-images") {
            setActiveModal({
              kind: "attach-file",
              targetIntent: "image-to-pdf",
              title: "Select images to bundle into PDF",
              description: "Supports PNG, JPEG, WebP, GIF, and BMP.",
              accept: "image/*",
              multiple: true,
              minFiles: 1,
            });
          }
          return;
        }
        case "DownloadArtifact": {
          const artifactId = String(event.params.artifactId ?? "");
          const artifact = artifactsRef.current.get(artifactId);
          if (artifact?.kind === "binary") {
            downloadBytes(artifact.bytes, artifact.filename);
            showToast(`Downloaded ${artifact.filename}`);
          }
          return;
        }
        case "PrintMarkdown": {
          const artifactId = String(event.params.artifactId ?? "");
          const artifact = artifactsRef.current.get(artifactId);
          if (artifact?.kind === "markdown") {
            setPendingPrint({ artifactId: artifact.id, markdown: artifact.markdown });
          }
          return;
        }
        case "CopyText": {
          const text = String(event.params.text ?? "");
          if (text) {
            await navigator.clipboard.writeText(text);
            showToast("Copied to clipboard");
          }
          return;
        }
        case "ChainMarkdownToPdf": {
          const artifactId = String(event.params.artifactId ?? "");
          const artifact = artifactsRef.current.get(artifactId);
          if (artifact?.kind === "markdown") {
            runMarkdownToPdf(artifact.markdown, artifact.title || "extracted markdown");
          }
          return;
        }
        case "OpenToolRoute": {
          const path = String(event.params.path ?? "/");
          void navigate({ to: path as "/" });
          return;
        }
      }
    },
    [handleSend, navigate, runMarkdownToPdf, showToast],
  );

  const handleSubmitPdfPassword = useCallback(
    async (fileId: string, password: string, attempt: number) => {
      const file = filesByIdRef.current.get(fileId);
      if (!file) return;
      setModalBusy(true);
      try {
        const result = await decryptPdf(file.bytes, password);
        const artifactId = crypto.randomUUID();
        artifactsRef.current.set(artifactId, {
          kind: "binary",
          id: artifactId,
          filename: `unlocked-${file.name}`,
          mimeType: "application/pdf",
          bytes: result.bytes,
        });
        setActiveModal(null);
        appendAssistantOpenUI(
          buildResultOpenUI({
            title: `unlocked-${file.name}`,
            subtitle: `${formatBytes(result.bytes.length)} • Unlocked on attempt #${attempt}`,
            badge: "Unlocked",
            summary: result.rebuilt
              ? "Password removed locally using a page-level rebuild."
              : "Password removed locally. Bookmarks and form fields preserved.",
            primaryLabel: "Download unlocked PDF",
            primaryActionExpr: `@DownloadArtifact(${openuiStr(artifactId)})`,
          }),
          "HITL • Unlocked",
        );
      } catch (err) {
        if (isPasswordError(err)) {
          // Open the secondary retry modal!
          setActiveModal({
            kind: "pdf-password-retry",
            fileId: file.id,
            fileName: file.name,
            attempt,
            errorMessage: `Attempt #${attempt} failed for ${file.name}. That password didn't match — try again.`,
          });
        } else {
          setActiveModal(null);
          appendAssistantOpenUI(
            buildNoticeOpenUI({
              tone: "error",
              title: "Could not unlock PDF",
              message: `${file.name} could not be decoded. It may be corrupt.`,
            }),
            "pdf-unlock",
          );
        }
      } finally {
        setModalBusy(false);
      }
    },
    [appendAssistantOpenUI],
  );

  const handleSubmitEncryptPassword = useCallback(
    async (fileId: string, password: string) => {
      const file = filesByIdRef.current.get(fileId);
      if (!file) return;
      setModalBusy(true);
      try {
        const bytes = await encryptPdf(file.bytes, {
          userPassword: password,
          ownerPassword: password,
          permissions: {
            printing: "highResolution",
            copying: true,
            modifying: false,
            annotating: true,
            fillingForms: true,
            contentAccessibility: true,
            documentAssembly: false,
          },
        });
        const artifactId = crypto.randomUUID();
        artifactsRef.current.set(artifactId, {
          kind: "binary",
          id: artifactId,
          filename: `protected-${file.name}`,
          mimeType: "application/pdf",
          bytes,
        });
        setActiveModal(null);
        appendAssistantOpenUI(
          buildResultOpenUI({
            title: `protected-${file.name}`,
            subtitle: `${formatBytes(bytes.length)} • Password protected`,
            badge: "Encrypted",
            summary: "Open password applied locally in your browser.",
            primaryLabel: "Download protected PDF",
            primaryActionExpr: `@DownloadArtifact(${openuiStr(artifactId)})`,
          }),
          "HITL • Encrypted",
        );
      } catch (err) {
        setActiveModal(null);
        appendAssistantOpenUI(
          buildNoticeOpenUI({
            tone: "error",
            title: "Encryption failed",
            message:
              err instanceof Error
                ? err.message
                : `Could not encrypt ${file.name}. Already-locked PDFs must be unlocked first.`,
          }),
          "pdf-encrypt",
        );
      } finally {
        setModalBusy(false);
      }
    },
    [appendAssistantOpenUI],
  );

  const handleModalClose = useCallback(() => {
    if (activeModal?.kind === "pdf-password-retry") {
      appendAssistantOpenUI(
        buildModalPromptOpenUI({
          tone: "warning",
          title: `Still waiting on password for ${activeModal.fileName}`,
          message: `Attempt #${activeModal.attempt} failed. Open the modal whenever you're ready to try again.`,
          buttonLabel: "Try Another Password",
          modalKind: "pdf-password",
          artifactId: activeModal.fileId,
        }),
        "HITL • Paused",
      );
    }
    setActiveModal(null);
  }, [activeModal, appendAssistantOpenUI]);

  const handleAttachFiles = useCallback(async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const classified = await Promise.all(Array.from(fileList).map(classifyUploadedFile));
    setComposerFiles((prev) => [...prev, ...classified]);
    textareaRef.current?.focus();
  }, []);

  const canSend = !isWorking && (inputText.trim().length > 0 || composerFiles.length > 0);

  return (
    <div
      className="relative flex h-full min-h-0 flex-col"
      onDragEnter={(event) => {
        event.preventDefault();
        setIsDraggingOver(true);
      }}
      onDragOver={(event) => event.preventDefault()}
      onDragLeave={(event) => {
        if (event.currentTarget === event.target) setIsDraggingOver(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setIsDraggingOver(false);
        void handleAttachFiles(event.dataTransfer.files);
      }}
    >
      {/* Subtle fixed top workspace bar */}
      <motion.header
        initial={prefersReducedMotion ? false : { opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 320, damping: 28 }}
        className="flex shrink-0 items-center justify-between gap-3 border-b border-border/50 px-4 py-2.5 sm:px-6"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            to="/"
            data-cuelume-navigate=""
            className="group inline-flex h-8 items-center gap-1 rounded-full border border-border/70 bg-secondary/50 px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <ChevronLeft
              className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5"
              aria-hidden="true"
            />
            <span>Tools</span>
          </Link>
          <span className="truncate text-sm font-semibold tracking-tight text-foreground">
            Command Desk
          </span>
          <Badge variant="secondary" className="hidden sm:inline-flex text-[10px]">
            BETA • Zero AI
          </Badge>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={showOpenUISource ? "default" : "ghost"}
            className="h-8 px-2.5 text-xs"
            onClick={() => setShowOpenUISource((prev) => !prev)}
          >
            <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">
              {showOpenUISource ? "Hide OpenUI Lang" : "Inspect OpenUI"}
            </span>
          </Button>
          <AnimatePresence>
            {messages.length > 0 && (
              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.15 }}
              >
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-8 px-2.5 text-xs"
                  onClick={() => {
                    setMessages([]);
                    setComposerFiles([]);
                    setInputText("");
                    setSlashMenuOpen(false);
                    setActiveModal(null);
                    filesByIdRef.current.clear();
                    sessionFileIdsRef.current = [];
                    artifactsRef.current.clear();
                    setSessionFileCount(0);
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">New thread</span>
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.header>

      {/* Scrollable Content Area */}
      <div className="relative flex-1 min-h-0 overflow-y-auto px-4 sm:px-6">
        <AnimatePresence>
          {isDraggingOver && (
            <motion.div
              key="drag-overlay"
              initial={prefersReducedMotion ? false : { opacity: 0, y: -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 380, damping: 28 }}
              className="pointer-events-none sticky top-3 z-20 mx-auto max-w-md flex items-center justify-center gap-2 rounded-2xl border border-dashed border-primary/50 bg-card/95 px-4 py-2.5 text-xs font-semibold text-primary shadow-md backdrop-blur-sm"
            >
              <FileUp className="h-4 w-4" aria-hidden="true" />
              Drop PDF, Word (.docx), Markdown, JSON, or Images
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          {messages.length === 0 ? (
            /* Antigravity-style centered empty state */
            <motion.div
              key="empty-state"
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
              transition={{ duration: 0.2 }}
              className="mx-auto flex min-h-full max-w-2xl flex-col items-center justify-center py-8 text-center"
            >
              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.85, y: 10 }}
                animate={
                  prefersReducedMotion
                    ? { opacity: 1 }
                    : { opacity: 1, scale: 1, y: [0, -4, 0] }
                }
                transition={
                  prefersReducedMotion
                    ? { duration: 0.15 }
                    : {
                        opacity: { duration: 0.3 },
                        scale: { type: "spring", stiffness: 320, damping: 22 },
                        y: { repeat: Infinity, duration: 4.5, ease: "easeInOut", delay: 0.4 },
                      }
                }
                className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-border/70 bg-gradient-to-b from-card to-secondary/60 shadow-xs"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-6 w-6 text-foreground/80"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M5 19L10.4 5.5c.6-1.4 2.6-1.4 3.2 0L19 19" />
                  <path d="M8.5 14.5c2.1-1.3 4.9-1.3 7 0" />
                </svg>
              </motion.div>

              <motion.h1
                initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.06, type: "spring", stiffness: 300, damping: 26 }}
                className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground"
              >
                What should we get done today?
              </motion.h1>
              <motion.p
                initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.12, type: "spring", stiffness: 300, damping: 26 }}
                className="mt-2 max-w-md text-xs sm:text-sm text-muted-foreground"
              >
                Deterministic local tools with human-in-the-loop modals — no AI models, nothing leaves your browser.
              </motion.p>

              {/* Quiet predefined quick-start pills */}
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                {ALL_QUICK_ACTIONS.slice(0, 6).map((item, idx) => (
                  <motion.button
                    key={item.intent}
                    type="button"
                    data-cuelume-tap=""
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    whileHover={prefersReducedMotion ? undefined : { scale: 1.03 }}
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                    transition={{
                      delay: 0.16 + idx * 0.04,
                      type: "spring",
                      stiffness: 360,
                      damping: 26,
                    }}
                    onClick={() => void handleSend(item.label, item.intent)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-card/85 px-3.5 py-1.5 text-xs font-medium text-foreground shadow-2xs transition-colors hover:border-primary/45 hover:bg-primary/5 hover:text-primary"
                  >
                    <span>{item.label}</span>
                  </motion.button>
                ))}
              </div>
            </motion.div>
          ) : (
            /* Scrollable conversation turns */
            <motion.div
              key="thread-list"
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="mx-auto w-full max-w-3xl space-y-5 py-6"
            >
              {messages.map((msg) => (
                <motion.div
                  key={msg.id}
                  layout={prefersReducedMotion ? false : "position"}
                  initial={
                    prefersReducedMotion
                      ? false
                      : msg.role === "user"
                        ? { opacity: 0, y: 12, scale: 0.97 }
                        : { opacity: 0, y: 10 }
                  }
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ type: "spring", stiffness: 340, damping: 28 }}
                  className={cn(
                    "flex flex-col gap-1.5",
                    msg.role === "user" ? "items-end" : "items-start",
                  )}
                >
                  {msg.role === "user" ? (
                    <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-primary px-4 py-2.5 text-sm text-primary-foreground shadow-xs">
                      {msg.text && (
                        <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                      )}
                      {msg.files && msg.files.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {msg.files.map((f) => (
                            <span
                              key={f.id}
                              className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2 py-0.5 text-[11px] font-medium"
                            >
                              <Paperclip className="h-3 w-3" aria-hidden="true" />
                              {f.name}
                              <span className="opacity-75">({f.kind})</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="w-full space-y-2">
                      {msg.routeBadge && (
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                          <Terminal className="h-3 w-3 text-primary" aria-hidden="true" />
                          <span>{msg.routeBadge}</span>
                        </div>
                      )}
                      {msg.openuiSource && (
                        <Renderer
                          response={msg.openuiSource}
                          library={commandOpenUILibrary}
                          onAction={(event) => void handleOpenUIAction(event)}
                        />
                      )}
                      <AnimatePresence initial={false}>
                        {showOpenUISource && msg.openuiSource && (
                          <motion.pre
                            initial={prefersReducedMotion ? false : { opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                            transition={{ duration: 0.2 }}
                            className="overflow-x-auto overflow-y-hidden rounded-xl border border-border/70 bg-stone-950 p-3 font-mono text-[11px] leading-relaxed text-emerald-300"
                          >
                            <code>{msg.openuiSource}</code>
                          </motion.pre>
                        )}
                      </AnimatePresence>
                    </div>
                  )}
                </motion.div>
              ))}

              <AnimatePresence>
                {isWorking && (
                  <motion.div
                    key="working-pill"
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.96 }}
                    transition={{ duration: 0.16 }}
                    className="inline-flex items-center gap-2 rounded-xl border border-border/70 bg-card px-3 py-2 text-xs text-muted-foreground"
                  >
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" aria-hidden="true" />
                    Running local tool…
                  </motion.div>
                )}
              </AnimatePresence>

              <div ref={threadEndRef} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Fixed Bottom Antigravity-style Input Dock */}
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.08, type: "spring", stiffness: 300, damping: 28 }}
        className="shrink-0 px-3 pb-3 pt-2 sm:px-6 sm:pb-5"
      >
        <div className="relative mx-auto w-full max-w-3xl">
          {/* Slash "/" Quick-Actions Popover */}
          <AnimatePresence>
            {isSlashVisible && (
              <motion.div
                key="slash-menu"
                role="listbox"
                aria-label="Quick actions"
                initial={prefersReducedMotion ? false : { opacity: 0, y: 8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.98 }}
                transition={{ type: "spring", stiffness: 400, damping: 30 }}
                className="absolute bottom-full left-0 right-0 z-30 mb-2 max-h-64 overflow-y-auto rounded-2xl border border-border/85 bg-card/95 p-1.5 shadow-xl backdrop-blur-xl"
              >
                <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Deterministic Actions
                </div>
                {filteredSlashActions.map((item, idx) => (
                  <button
                    key={item.intent}
                    type="button"
                    role="option"
                    aria-selected={idx === slashIndex}
                    onClick={() => void handleSend(item.label, item.intent)}
                    className={cn(
                      "flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-xs transition-colors",
                      idx === slashIndex
                        ? "bg-primary/10 text-primary"
                        : "hover:bg-secondary/60 text-foreground",
                    )}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{item.label}</div>
                      <div className="text-[11px] text-muted-foreground truncate">
                        {item.hint}
                      </div>
                    </div>
                    <Badge variant="secondary" className="shrink-0 text-[10px]">
                      {item.badge}
                    </Badge>
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Outer Antigravity-style tray */}
          <div className="rounded-[24px] border border-border/80 bg-secondary/45 p-1.5 shadow-glass backdrop-blur-xl">
            {/* Top context bar inside dock */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-[11px] text-muted-foreground">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 font-medium text-foreground/80">
                  <Laptop className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  This Browser
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  {sessionFileCount > 0
                    ? `${sessionFileCount} file${sessionFileCount === 1 ? "" : "s"} in session`
                    : "pocket-devtools"}
                </span>
                <span className="hidden sm:inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  No uploads
                </span>
              </div>

              <button
                type="button"
                onClick={() => setSlashMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium text-foreground/75 transition-colors hover:bg-card/80 hover:text-foreground"
              >
                <Slash className="h-3 w-3" aria-hidden="true" />
                <span>actions</span>
              </button>
            </div>

            {/* Inner elevated textarea card */}
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (isSlashVisible && filteredSlashActions[slashIndex]) {
                  const chosen = filteredSlashActions[slashIndex];
                  void handleSend(chosen.label, chosen.intent);
                  return;
                }
                void handleSend();
              }}
              className="rounded-[18px] border border-border/80 bg-card/95 px-3.5 pt-3 pb-2.5 shadow-xs transition-all focus-within:border-primary/45 focus-within:ring-2 focus-within:ring-primary/15"
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.docx,.md,.markdown,.json,.txt,image/*,application/pdf"
                className="sr-only"
                onChange={(event) => {
                  void handleAttachFiles(event.target.files);
                  event.target.value = "";
                }}
              />

              <AnimatePresence initial={false}>
                {composerFiles.length > 0 && (
                  <motion.div
                    initial={prefersReducedMotion ? false : { opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                    className="mb-2 flex flex-wrap gap-1.5 overflow-hidden"
                  >
                    {composerFiles.map((file) => (
                      <motion.span
                        key={file.id}
                        layout={!prefersReducedMotion}
                        initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
                        transition={{ duration: 0.15 }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-secondary/60 px-2.5 py-1 text-xs"
                      >
                        <span className="max-w-[180px] truncate font-medium">
                          {file.name}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          {file.kind.toUpperCase()} • {formatBytes(file.size)}
                        </span>
                        <button
                          type="button"
                          aria-label={`Remove ${file.name}`}
                          onClick={() =>
                            setComposerFiles((prev) =>
                              prev.filter((item) => item.id !== file.id),
                            )
                          }
                          className="rounded p-0.5 text-muted-foreground hover:text-foreground"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </motion.span>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>

              <textarea
                ref={textareaRef}
                rows={1}
                value={inputText}
                onChange={(event) => setInputText(event.target.value)}
                onKeyDown={(event) => {
                  if (isSlashVisible) {
                    if (event.key === "ArrowDown") {
                      event.preventDefault();
                      setSlashIndex((prev) => (prev + 1) % filteredSlashActions.length);
                      return;
                    }
                    if (event.key === "ArrowUp") {
                      event.preventDefault();
                      setSlashIndex(
                        (prev) =>
                          (prev - 1 + filteredSlashActions.length) %
                          filteredSlashActions.length,
                      );
                      return;
                    }
                    if (event.key === "Escape") {
                      event.preventDefault();
                      setSlashMenuOpen(false);
                      if (inputText.startsWith("/")) setInputText("");
                      return;
                    }
                  }
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    if (isSlashVisible && filteredSlashActions[slashIndex]) {
                      const chosen = filteredSlashActions[slashIndex];
                      void handleSend(chosen.label, chosen.intent);
                      return;
                    }
                    if (canSend) void handleSend();
                  }
                }}
                placeholder="Ask anything — e.g. 'remove password', 'markdown to pdf', or / for actions"
                aria-label="Command input"
                className="max-h-36 w-full resize-none overflow-y-auto bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />

              {/* Bottom controls row inside textarea card */}
              <div className="mt-2 flex items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-1.5">
                  <motion.button
                    type="button"
                    aria-label="Attach file"
                    title="Attach PDF, Word (.docx), Markdown, JSON, or Image"
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.9 }}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </motion.button>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/65 px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                    <Sparkles className="h-3 w-3 text-primary" aria-hidden="true" />
                    <span>Deterministic Router</span>
                  </span>
                  <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-border/70 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                    <Cpu className="h-3 w-3" aria-hidden="true" />
                    OpenUI Lang
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <motion.button
                    type="submit"
                    aria-label="Run command"
                    disabled={!canSend && !isSlashVisible}
                    whileHover={
                      prefersReducedMotion || (!canSend && !isSlashVisible)
                        ? undefined
                        : { scale: 1.06 }
                    }
                    whileTap={
                      prefersReducedMotion || (!canSend && !isSlashVisible)
                        ? undefined
                        : { scale: 0.92 }
                    }
                    className={cn(
                      "inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      canSend || isSlashVisible
                        ? "bg-foreground text-background shadow-sm hover:opacity-90"
                        : "bg-secondary text-muted-foreground opacity-60 cursor-not-allowed",
                    )}
                  >
                    {isWorking ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    )}
                  </motion.button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </motion.div>

      <AnimatePresence>
        {toastNotice && (
          <motion.div
            key="toast-notice"
            role="status"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            className="fixed bottom-28 right-6 z-40 rounded-xl border border-border bg-card px-4 py-2 text-xs font-medium shadow-lg"
          >
            {toastNotice}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Offscreen Markdown renderer used by exportMarkdownPreviewToPdf */}
      {pendingPrint && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed -left-[9999px] top-0 w-[800px] opacity-0"
        >
          <div ref={printRootRef}>
            <MarkdownPreview markdown={pendingPrint.markdown} />
          </div>
        </div>
      )}

      {/* Human-in-the-loop Primary & Secondary Modals */}
      <HumanLoopModal
        modal={activeModal}
        busy={modalBusy}
        onClose={handleModalClose}
        onSubmitPdfPassword={(fileId, password, attempt) =>
          void handleSubmitPdfPassword(fileId, password, attempt)
        }
        onSubmitEncryptPassword={(fileId, password) =>
          void handleSubmitEncryptPassword(fileId, password)
        }
        onSubmitMarkdown={(markdown) => {
          setActiveModal(null);
          runMarkdownToPdf(markdown, "modal editor");
        }}
        onSubmitJson={(jsonText, attempt) => runJsonFormat(jsonText, attempt)}
        onSubmitCompressMode={(fileId, mode) => {
          const file = filesByIdRef.current.get(fileId);
          if (file) void runCompressPdf(file, mode);
        }}
        onSubmitFiles={(files, targetIntent) => {
          registerFiles(files);
          setActiveModal(null);
          void executeIntent(targetIntent, "", files, {}, "modal-file");
        }}
      />
    </div>
  );
}
