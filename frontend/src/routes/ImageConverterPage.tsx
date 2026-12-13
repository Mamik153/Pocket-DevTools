import { useFileToolActivity } from "@/hooks/useFileToolActivity";
import { useEffect, useRef } from "react";
import { ToolLinks } from "@/components/home/ToolCard";
import { ShieldCheck } from "lucide-react";
import { ToolPageLayout } from "@/components/layout/ToolPageLayout";
import { ConvertPanel } from "@/components/image/ConvertPanel";
import type { ConvertTarget } from "@/lib/image";

interface ImageMode {
  target: ConvertTarget;
  slug: string;
  label: string;
  description: string;
}

export const IMAGE_MODES: ImageMode[] = [
  {
    target: "jpeg",
    slug: "to-jpeg",
    label: "To JPEG",
    description: "From PNG, WebP, AVIF, GIF, BMP or SVG. Smallest files for photos.",
  },
  {
    target: "png",
    slug: "to-png",
    label: "To PNG",
    description: "From JPEG, WebP, AVIF, GIF, BMP or SVG. Keeps transparency, lossless.",
  },
  {
    target: "webp",
    slug: "to-webp",
    label: "To WebP",
    description: "From any supported image. Smaller than JPEG or PNG for the web.",
  },
  {
    target: "ico",
    slug: "to-ico",
    label: "To ICO",
    description: "Build a multi-size favicon.ico from any image, 16px through 256px.",
  },
];

const PrivacyNote = () => (
  <p className="flex items-start gap-2 rounded-2xl md:rounded-xl border border-border bg-card px-4 py-3 text-xs sm:text-sm">
    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
    <span>
      Every conversion and compression runs entirely inside your browser. Your files are never
      uploaded, never stored, and never seen by us or anyone else.
    </span>
  </p>
);

export function ImageConverterIndex() {
  return (
    <ToolPageLayout
      title="Image Toolkit"
      description="Resize, compress or convert images directly in your browser."
      shouldScroll
      className="max-w-7xl mx-auto w-full"
    >
      <div className="space-y-6">
        <div className="space-y-2.5 md:space-y-3">
          <h2 className="text-xl font-bold tracking-tight">
            Resize &amp; Compression
          </h2>
          <ToolLinks ids={["image-resize-compress"]} />
        </div>

        <div className="space-y-2.5 md:space-y-3">
          <h2 className="text-xl font-bold tracking-tight">
            Format Converters
          </h2>
          <ToolLinks ids={["image-to-jpeg", "image-to-png", "image-to-webp", "image-to-ico"]} />
        </div>
      </div>
    </ToolPageLayout>
  );
}

// One thin export per sub-route so router.tsx can lazy-import every component
// it needs from this module. Importing IMAGE_MODES statically instead would
// pull the whole page — panels and lib/image.ts — into the main bundle.
export const ToJpegPage = () => <ImageConvertRoute mode={IMAGE_MODES[0]} />;
export const ToPngPage = () => <ImageConvertRoute mode={IMAGE_MODES[1]} />;
export const ToWebpPage = () => <ImageConvertRoute mode={IMAGE_MODES[2]} />;
export const ToIcoPage = () => <ImageConvertRoute mode={IMAGE_MODES[3]} />;

function ImageConvertRoute({ mode }: { mode: ImageMode }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [hasFiles, setHasFiles] = useFileToolActivity(`/image-converter/to-${mode.target}`);

  // Arriving here unmounts the card that was clicked, which drops focus to
  // <body> and sends the next Tab to the top of the document. Move it
  // deliberately instead. Browser Back lands here too, so this matters more
  // under routing than it did with in-place state.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <ToolPageLayout
      title={`Image Toolkit — ${mode.label}`}
      description={mode.description}
      shouldScroll
      className="max-w-7xl mx-auto w-full"
    >
      <div className="space-y-5">
        {!hasFiles && <PrivacyNote />}
        {/* No back link here — ToolPageLayout's own one already goes up a level. */}
        {!hasFiles && (
          <h2 ref={headingRef} tabIndex={-1} className="text-lg font-semibold">
            {mode.label}
          </h2>
        )}
        {/*
          Do NOT wrap this in AnimatePresence. ConvertPanel relies on unmount to
          abandon an in-flight batch; an exit animation holds it mounted past
          the state change. Same reasoning as PdfToolkit.tsx:107-114.
        */}
        <ConvertPanel key={mode.target} target={mode.target} onActiveChange={setHasFiles} />
      </div>
    </ToolPageLayout>
  );
}
