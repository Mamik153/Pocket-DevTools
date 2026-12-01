import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight, FileCode, FileType, ShieldCheck } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ToolPageLayout } from "@/components/layout/ToolPageLayout";
import { DocxToMarkdownPanel } from "@/components/docx/DocxToMarkdownPanel";
import { DocxToPdfPanel } from "@/components/docx/DocxToPdfPanel";
import { SQUIRCLE_GRADIENTS, type ToolAccentTone } from "@/config/toolVisuals";
import { cn } from "@/lib/utils";

interface DocxMode {
  slug: "to-pdf" | "to-markdown";
  label: string;
  description: string;
  icon: LucideIcon;
  tone: ToolAccentTone;
  Panel: ({ onActiveChange }: { onActiveChange?: (active: boolean) => void }) => React.JSX.Element;
}

const MODES: DocxMode[] = [
  {
    slug: "to-pdf",
    label: "To PDF",
    description: "Keeps the document's own fonts, margins and page breaks.",
    icon: FileType,
    tone: "blue",
    Panel: DocxToPdfPanel,
  },
  {
    slug: "to-markdown",
    label: "To Markdown",
    description: "Headings, lists, tables and links preserved. Images exported alongside.",
    icon: FileCode,
    tone: "violet",
    Panel: DocxToMarkdownPanel,
  },
];

const PrivacyNote = () => (
  <p className="flex items-start gap-2 rounded-2xl md:rounded-xl border border-border bg-card px-4 py-3 text-xs sm:text-sm">
    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
    <span>
      Every conversion runs entirely inside your browser. Your files are never uploaded, never
      stored, and never seen by us or anyone else.
    </span>
  </p>
);

export function DocxConverterIndex() {
  return (
    <ToolPageLayout
      title="DOCX Converter"
      description="Convert Word documents to PDF or Markdown. Every file is processed in your browser and never uploaded."
      shouldScroll
      className="max-w-7xl mx-auto w-full"
    >
      <div className="space-y-5">
        <PrivacyNote />
        <div className="md:hidden rounded-2xl border border-border/70 bg-card/90 px-3.5 py-1 shadow-xs">
          {MODES.map(({ slug, label, description, icon: Icon, tone }, idx) => (
            <Link
              key={slug}
              data-cuelume-navigate=""
              to={`/docx-converter/${slug}` as "/docx-converter/to-pdf"}
              className="group block rounded-xl transition-colors active:bg-secondary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div
                className={cn(
                  "flex items-center gap-3 py-2.5",
                  idx < MODES.length - 1 && "border-b border-border/50",
                )}
              >
                <span
                  className={cn(
                    "flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] bg-gradient-to-br shadow-sm",
                    SQUIRCLE_GRADIENTS[tone],
                  )}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold tracking-tight text-foreground group-hover:text-primary">
                    {label}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {description}
                  </span>
                </span>
                <span className="shrink-0 rounded-full bg-secondary/90 px-3.5 py-1 text-xs font-bold text-primary">
                  Open
                </span>
              </div>
            </Link>
          ))}
        </div>

        <ul className="hidden md:grid gap-4 sm:grid-cols-2 stagger-list">
          {MODES.map(({ slug, label, description, icon: Icon }) => (
            <li key={slug}>
              <Link
                data-cuelume-navigate=""
                to={`/docx-converter/${slug}` as "/docx-converter/to-pdf"}
                className="group flex w-full items-start gap-3 rounded-xl border border-border bg-card px-4 py-4 text-left transition-colors duration-150 hover:border-primary/40 hover:bg-secondary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3 motion-reduce:group-hover:scale-100 motion-reduce:group-hover:rotate-0">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium transition-colors group-hover:text-primary">{label}</span>
                  <span className="block text-sm text-muted-foreground">{description}</span>
                </span>
                <ChevronRight
                  className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary"
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </ToolPageLayout>
  );
}

function DocxRoute({ mode }: { mode: DocxMode }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [hasDocument, setHasDocument] = useState(false);

  // Arriving here unmounts the card that was clicked, dropping focus to <body>
  // and sending the next Tab to the top of the document. Move it deliberately.
  // ToolPageLayout's own back link already goes up one level, so there is no
  // second back link here.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <ToolPageLayout
      title={`DOCX Converter — ${mode.label}`}
      description={mode.description}
      shouldScroll
      className="max-w-7xl mx-auto w-full"
    >
      <div className="space-y-5">
        {!hasDocument && (
          <>
            <PrivacyNote />
            <h2 ref={headingRef} tabIndex={-1} className="text-lg font-semibold">
              {mode.label}
            </h2>
          </>
        )}
        {/*
          Do NOT wrap this in AnimatePresence. Both panels rely on unmount to
          abandon in-flight work; an exit animation holds them mounted past the
          state change. Same reasoning as PdfToolkit.tsx:107-114.
        */}
        <mode.Panel key={mode.slug} onActiveChange={setHasDocument} />
      </div>
    </ToolPageLayout>
  );
}

// One thin export per sub-route so router.tsx can lazy-import everything it
// needs from this module. A static import of MODES would pull both panels and
// all five libraries into the main bundle.
export const ToPdfPage = () => <DocxRoute mode={MODES[0]} />;
export const ToMarkdownPage = () => <DocxRoute mode={MODES[1]} />;
