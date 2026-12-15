import { trackToolOpened, trackToolUsed } from "@/lib/analytics";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Copy,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Minimize2,
  PanelLeftOpen,
  Share2,
} from "lucide-react";
import { MarkdownPreview } from "@/components/MarkdownPreview";
import {
  MarkdownTtsButton,
  MarkdownTtsDynamicIsland,
} from "@/components/MarkdownTtsPlayer";
import { ToolPageLayout } from "@/components/layout/ToolPageLayout";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { MobileFullScreenDrawer } from "@/components/ui/mobile-drawer";
import { Textarea } from "@/components/ui/textarea";
import { useMarkdownTts } from "@/hooks/useMarkdownTts";
import { exportMarkdownPreviewToPdf } from "@/lib/markdownPdf";

const DEFAULT_MARKDOWN = `# Markdown to PDF

Write markdown on the left, watch it render on the right, then export a print-ready PDF.

## Why it works

- Exports with the same fonts you see on screen
- Tables keep visible borders and repeat their header on every page
- Long code lines wrap instead of getting clipped at the page edge

## Supported blocks

| Block | Renders | Exports |
| --- | --- | --- |
| Headings | Yes | Yes |
| Tables | Yes | Yes |
| Code fences | Yes | Yes |
| Mermaid diagrams | Yes | Yes |

> Blockquotes stay together across page breaks.

\`\`\`ts
const veryLongLine = "This line is deliberately long so you can confirm that code wraps onto the next line in the exported PDF instead of scrolling off the page.";
console.log(veryLongLine);
\`\`\`
`;

const API_BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
const SHARE_MARKDOWN_PARAM = "md";
const SHARE_SOURCE_PARAM = "via";
/** Legacy value. Already-published share links carry it, so it must keep matching. */
const SHARE_SOURCE_VALUE = "audioscribe-share";
const MAX_SHARE_MARKDOWN_LENGTH = 4000;

/** Legacy names, validated by a Literal in backend(legacy)/app/models.py. Renaming needs a backend deploy. */
type ShareEventName = "audioscribe_share_created" | "audioscribe_share_opened";

interface ApiErrorBody {
  detail?: string;
}

interface ShortLinkApiResponse {
  short_url: string;
}

const parseApiError = async (response: Response, fallbackMessage: string) => {
  try {
    const payload = (await response.json()) as ApiErrorBody;
    return payload.detail ?? fallbackMessage;
  } catch {
    return fallbackMessage;
  }
};

const toBase64Url = (value: string) =>
  value.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");

const fromBase64Url = (value: string) => {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padding = normalized.length % 4;
  if (padding === 0) return normalized;
  return normalized.padEnd(normalized.length + (4 - padding), "=");
};

const encodeMarkdownForShare = (markdown: string) => {
  const bytes = new TextEncoder().encode(markdown);
  let binary = "";
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    const chunk = bytes.subarray(index, index + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return toBase64Url(window.btoa(binary));
};

const decodeMarkdownFromShare = (payload: string) => {
  const binary = window.atob(fromBase64Url(payload));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
};

export function MarkdownToPdfPage() {
  const [markdown, setMarkdown] = useState(DEFAULT_MARKDOWN);
  const [isPreviewOnly, setIsPreviewOnly] = useState(false);
  const [isTtsPlayerOpen, setIsTtsPlayerOpen] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState("");
  const [shareError, setShareError] = useState<string | null>(null);
  const [shareNotice, setShareNotice] = useState<string | null>(null);
  const [isCreatingShareLink, setIsCreatingShareLink] = useState(false);
  const [hasCopiedShareLink, setHasCopiedShareLink] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);
  const mobilePreviewRef = useRef<HTMLDivElement>(null);
  const hasTrackedShareOpenRef = useRef(false);
  const copyStateTimeoutRef = useRef<number | null>(null);
  const tts = useMarkdownTts(markdown);
  const showTtsPlayer = isTtsPlayerOpen || tts.status !== "idle";
  const openTtsPlayer = useCallback(() => {
    if (!showTtsPlayer) trackToolOpened("markdown-tts");
    setIsTtsPlayerOpen(true);
  }, [showTtsPlayer]);

  useEffect(() => {
    if (tts.status === "playing") trackToolUsed("markdown-tts");
  }, [tts.status]);

  const trackEvent = useCallback(async (name: ShareEventName) => {
    try {
      await fetch(`${API_BASE_URL}/api/metrics/events`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name }),
      });
    } catch {
      // Tracking should never block the user flow.
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const params = new URLSearchParams(window.location.search);
    const encodedMarkdown = params.get(SHARE_MARKDOWN_PARAM);
    if (encodedMarkdown) {
      try {
        const decoded = decodeMarkdownFromShare(encodedMarkdown);
        if (decoded.trim()) {
          setMarkdown(decoded);
          setShareNotice("Loaded shared markdown snapshot.");
        }
      } catch {
        setShareError("This shared link is invalid.");
      }
    }

    const source = params.get(SHARE_SOURCE_PARAM);
    if (source === SHARE_SOURCE_VALUE && !hasTrackedShareOpenRef.current) {
      hasTrackedShareOpenRef.current = true;
      void trackEvent("audioscribe_share_opened");
    }
  }, [trackEvent]);

  useEffect(() => {
    return () => {
      if (copyStateTimeoutRef.current !== null) {
        window.clearTimeout(copyStateTimeoutRef.current);
      }
    };
  }, []);

  const wordCount = useMemo(() => {
    const clean = markdown.trim();
    if (!clean) return 0;
    return clean.split(/\s+/).length;
  }, [markdown]);

  const onCreateShareLink = async () => {
    if (!markdown.trim()) return;
    if (markdown.length > MAX_SHARE_MARKDOWN_LENGTH) {
      setShareError(
        `Keep markdown under ${MAX_SHARE_MARKDOWN_LENGTH.toLocaleString()} characters to share.`,
      );
      setShareNotice(null);
      return;
    }
    if (typeof window === "undefined") return;

    setIsCreatingShareLink(true);
    setShareError(null);
    setShareNotice(null);
    setHasCopiedShareLink(false);

    try {
      const destination = new URL("/markdown-to-pdf", window.location.origin);
      destination.searchParams.set(
        SHARE_MARKDOWN_PARAM,
        encodeMarkdownForShare(markdown),
      );
      destination.searchParams.set(SHARE_SOURCE_PARAM, SHARE_SOURCE_VALUE);

      const response = await fetch(`${API_BASE_URL}/api/short-links`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          long_url: destination.toString(),
        }),
      });
      if (!response.ok) {
        throw new Error(
          await parseApiError(response, "Unable to create a share link."),
        );
      }

      const payload = (await response.json()) as ShortLinkApiResponse;
      setShareUrl(payload.short_url);
      setShareNotice(
        "Share link ready. Send it to let others load this markdown instantly.",
      );
      void trackEvent("audioscribe_share_created");
    } catch (error) {
      setShareUrl("");
      setShareError(
        error instanceof Error
          ? error.message
          : "Unable to create a share link.",
      );
    } finally {
      setIsCreatingShareLink(false);
    }
  };

  const onCopyShareLink = async () => {
    if (!shareUrl || typeof window === "undefined") return;
    try {
      await window.navigator.clipboard.writeText(shareUrl);
      setHasCopiedShareLink(true);
      setShareError(null);
      if (copyStateTimeoutRef.current !== null) {
        window.clearTimeout(copyStateTimeoutRef.current);
      }
      copyStateTimeoutRef.current = window.setTimeout(
        () => setHasCopiedShareLink(false),
        1800,
      );
    } catch {
      setShareError("Unable to copy automatically. Copy the link manually.");
    }
  };

  const onDownloadPdf = async () => {
    if (typeof window === "undefined") return;
    const isCompactViewport = window.matchMedia("(max-width: 1023px)").matches;
    const previewNode =
      isCompactViewport && mobilePreviewRef.current
        ? mobilePreviewRef.current
        : previewRef.current;
    if (!previewNode) return;

    setExportError(null);
    setIsExportingPdf(true);
    trackToolUsed("markdown-to-pdf");

    try {
      await exportMarkdownPreviewToPdf(previewNode, markdown);
    } catch (error) {
      setExportError(
        error instanceof Error ? error.message : "Unable to open the print view. Try again.",
      );
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <ToolPageLayout
      title="Markdown to PDF"
      description="Write markdown, preview it live, and export a print-ready PDF with the same fonts, visible table borders, and wrapped code."
      shouldScroll
    >
      <section className="grid min-h-0 gap-4 lg:grid-cols-12 h-auto lg:h-[75dvh]">
        <motion.div
          initial={{ opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.3 }}
          className={isPreviewOnly ? "lg:hidden" : "lg:col-span-5"}
        >
          {/* h-[80dvh] is not redundant with the section: it is the definite height
              the inner overflow-y-auto scrolls against. Drop it and the row grows
              to fit content instead. */}
          <Card className="flex flex-col overflow-hidden h-auto lg:h-[72dvh]">
            <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-4 w-4" /> Input
                </CardTitle>
                <CardDescription>
                  Paste markdown content and preview it instantly.
                </CardDescription>
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Minimise input"
                title="Minimise input"
                onClick={() => setIsPreviewOnly(true)}
                className="hidden lg:inline-flex"
              >
                <Minimize2 className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col gap-4 overflow-y-auto">
              <Textarea
                value={markdown}
                onChange={(event) => {
                  setMarkdown(event.target.value);
                  trackToolUsed("markdown-to-pdf");
                  setShareNotice(null);
                }}
                placeholder="Paste markdown..."
                className="mt-1 h-56 lg:h-[90%] font-mono text-base md:text-sm"
                aria-label="Markdown input"
              />

              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">
                    {wordCount} words
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setMarkdown(DEFAULT_MARKDOWN)}
                    >
                      Reset
                    </Button>
                    <MarkdownTtsButton
                      tts={tts}
                      onActivate={() => {
                        openTtsPlayer();
                        if (tts.status !== "playing") setIsPreviewOnly(true);
                      }}
                      className="lg:hidden"
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      className="hidden lg:inline-flex"
                      onClick={() => void onCreateShareLink()}
                      disabled={isCreatingShareLink || !markdown.trim()}
                    >
                      {isCreatingShareLink ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Share2 className="h-4 w-4" />
                      )}
                      Share Snapshot
                    </Button>
                  </div>
                </div>

                {/* Mobile/tablet primary action row: secondary Share vs primary Render PDF */}
                <div className="grid grid-cols-2 gap-2 lg:hidden">
                  <Button
                    variant="secondary"
                    onClick={() => void onCreateShareLink()}
                    disabled={isCreatingShareLink || !markdown.trim()}
                  >
                    {isCreatingShareLink ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Share2 className="h-4 w-4" />
                    )}
                    Share Snapshot
                  </Button>
                  <Button
                    onClick={() => setIsPreviewOnly(true)}
                    disabled={!markdown.trim()}
                  >
                    <FileText className="h-4 w-4" />
                    Render PDF
                  </Button>
                </div>
              </div>

              {shareUrl ? (
                <div className="space-y-2 rounded-md border border-border/70 bg-background/70 p-2">
                  <Input
                    value={shareUrl}
                    readOnly
                    className="h-9 font-mono text-xs"
                    aria-label="Share URL"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void onCopyShareLink()}
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {hasCopiedShareLink ? "Copied" : "Copy Link"}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        window.open(shareUrl, "_blank", "noopener,noreferrer")
                      }
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open Link
                    </Button>
                  </div>
                </div>
              ) : null}

              {shareNotice ? (
                <p className="text-xs text-emerald-700 dark:text-emerald-400">{shareNotice}</p>
              ) : null}
              {shareError ? (
                <p className="text-xs text-rose-700 dark:text-rose-400">{shareError}</p>
              ) : null}
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.3, delay: 0.03 }}
          className={
            isPreviewOnly ? "hidden lg:block lg:col-span-12" : "hidden lg:block lg:col-span-7"
          }
        >
          <Card className="flex flex-col overflow-hidden h-[72dvh]">
            <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 flex-1">
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-4 w-4" /> Preview
                </CardTitle>
                <CardDescription className="truncate">
                  Rendered markdown with typography and code highlighting.
                </CardDescription>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {isPreviewOnly ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="hidden shrink-0 whitespace-nowrap lg:inline-flex"
                    onClick={() => setIsPreviewOnly(false)}
                  >
                    <PanelLeftOpen className="h-4 w-4" />
                    Show input
                  </Button>
                ) : null}
                <MarkdownTtsButton
                  tts={tts}
                  onActivate={openTtsPlayer}
                />
                <Button
                  size="sm"
                  className="shrink-0 whitespace-nowrap"
                  onClick={() => void onDownloadPdf()}
                  disabled={!markdown.trim() || isExportingPdf}
                >
                  {isExportingPdf ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  Download PDF
                </Button>
              </div>
            </CardHeader>
            <CardContent className="min-h-0 flex-1 overflow-y-auto">
              {exportError ? (
                <p className="mb-3 text-xs text-rose-700 dark:text-rose-400">{exportError}</p>
              ) : null}
              <div ref={previewRef} className="p-4 md:p-6">
                <MarkdownPreview
                  markdown={markdown || "_Nothing to render yet._"}
                  activeSources={tts.activeSources}
                />
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </section>

      <MobileFullScreenDrawer
        open={isPreviewOnly}
        onClose={() => setIsPreviewOnly(false)}
        title="PDF Preview"
        backLabel="Editor"
        desktopBreakpoint="lg"
        rightAction={
          <div className="flex items-center gap-1.5">
            <MarkdownTtsButton
              tts={tts}
              onActivate={openTtsPlayer}
              iconOnly
            />
            <Button
              size="sm"
              onClick={() => void onDownloadPdf()}
              disabled={!markdown.trim() || isExportingPdf}
              className="h-8 rounded-full px-3 text-xs"
            >
              {isExportingPdf ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              Export PDF
            </Button>
          </div>
        }
      >
        {exportError ? (
          <p className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            {exportError}
          </p>
        ) : null}
        <div
          ref={mobilePreviewRef}
          className={
            showTtsPlayer
              ? "mb-20 rounded-2xl border border-border/70 bg-card p-4 shadow-xs"
              : "rounded-2xl border border-border/70 bg-card p-4 shadow-xs"
          }
        >
          <MarkdownPreview
            markdown={markdown || "_Nothing to render yet._"}
            activeSources={tts.activeSources}
          />
        </div>
      </MobileFullScreenDrawer>

      <MarkdownTtsDynamicIsland
        tts={tts}
        open={showTtsPlayer}
        onClose={() => setIsTtsPlayerOpen(false)}
      />
    </ToolPageLayout>
  );
}
