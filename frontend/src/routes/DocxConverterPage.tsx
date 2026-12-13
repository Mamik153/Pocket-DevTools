import { useFileToolActivity } from "@/hooks/useFileToolActivity";
import { useEffect, useRef } from "react";
import { ToolLinks } from "@/components/home/ToolCard";
import { ShieldCheck } from "lucide-react";
import { ToolPageLayout } from "@/components/layout/ToolPageLayout";
import { DocxToMarkdownPanel } from "@/components/docx/DocxToMarkdownPanel";
import { DocxToPdfPanel } from "@/components/docx/DocxToPdfPanel";

interface DocxMode {
  slug: "to-pdf" | "to-markdown";
  label: string;
  description: string;
  Panel: ({ onActiveChange }: { onActiveChange?: (active: boolean) => void }) => React.JSX.Element;
}

const MODES: DocxMode[] = [
  {
    slug: "to-pdf",
    label: "To PDF",
    description: "Keeps the document's own fonts, margins and page breaks.",
    Panel: DocxToPdfPanel,
  },
  {
    slug: "to-markdown",
    label: "To Markdown",
    description: "Headings, lists, tables and links preserved. Images exported alongside.",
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
      <ToolLinks ids={["docx-to-pdf", "docx-to-markdown"]} />
    </ToolPageLayout>
  );
}

function DocxRoute({ mode }: { mode: DocxMode }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [hasDocument, setHasDocument] = useFileToolActivity(`/docx-converter/${mode.slug}`);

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
