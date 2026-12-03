import { lazy, Suspense, useState, type ComponentType } from "react";
import { ToolPageLayout } from "@/components/layout/ToolPageLayout";
import { PdfToolGuide } from "@/components/pdf/PdfToolGuide";
import { PdfToolkit } from "@/components/pdf/PdfToolkit";
import { PanelSkeleton } from "@/components/ui/skeleton";
import type { PdfToolSlug } from "@/config/pdfToolGuides";

export function PdfToolkitPage() {
  return (
    <ToolPageLayout
      title="PDF Toolkit"
      description="Redact PII, sign, fill & lock forms, encrypt, watermark, edit metadata, merge, compress, and convert handwriting or images. Every file stays in your browser."
      // ToolPageLayout defaults to overflow-hidden; without this the page clips
      // instead of scrolling. Same opt-in JsonToolkit and PromptImprover use.
      shouldScroll
      className="max-w-7xl mx-auto w-full"
    >
      <PdfToolkit />
    </ToolPageLayout>
  );
}

interface PdfPanelProps {
  onActiveChange?: (active: boolean) => void;
}

interface PdfSubRouteProps {
  slug: Exclude<PdfToolSlug, "text-to-handwriting" | "handwriting-to-pdf">;
  title: string;
  description: string;
  Panel: ComponentType<PdfPanelProps>;
}

function PdfSubRoutePage({ slug, title, description, Panel }: PdfSubRouteProps) {
  const [isActive, setIsActive] = useState(false);

  return (
    <ToolPageLayout
      title={title}
      description={description}
      shouldScroll
      className="max-w-7xl mx-auto w-full"
    >
      <div className="space-y-10">
        <Suspense fallback={<PanelSkeleton className="py-2" />}>
          <Panel onActiveChange={setIsActive} />
        </Suspense>
        {!isActive && <PdfToolGuide slug={slug} />}
      </div>
    </ToolPageLayout>
  );
}

const LazyMergePanel = lazy(() =>
  import("@/components/pdf/MergePanel").then((m) => ({ default: m.MergePanel })),
);
const LazySplitPanel = lazy(() =>
  import("@/components/pdf/SplitPanel").then((m) => ({ default: m.SplitPanel })),
);
const LazyRedactPanel = lazy(() =>
  import("@/components/pdf/RedactPanel").then((m) => ({ default: m.RedactPanel })),
);
const LazySignPanel = lazy(() =>
  import("@/components/pdf/SignPanel").then((m) => ({ default: m.SignPanel })),
);
const LazyFillPanel = lazy(() =>
  import("@/components/pdf/FillPanel").then((m) => ({ default: m.FillPanel })),
);
const LazyEncryptPanel = lazy(() =>
  import("@/components/pdf/EncryptPanel").then((m) => ({ default: m.EncryptPanel })),
);
const LazyUnlockPanel = lazy(() =>
  import("@/components/pdf/UnlockPanel").then((m) => ({ default: m.UnlockPanel })),
);
const LazyWatermarkPanel = lazy(() =>
  import("@/components/pdf/WatermarkPanel").then((m) => ({ default: m.WatermarkPanel })),
);
const LazyMetadataPanel = lazy(() =>
  import("@/components/pdf/MetadataPanel").then((m) => ({ default: m.MetadataPanel })),
);
const LazyCompressPanel = lazy(() =>
  import("@/components/pdf/CompressPanel").then((m) => ({ default: m.CompressPanel })),
);
const LazyToImagePanel = lazy(() =>
  import("@/components/pdf/ToImagePanel").then((m) => ({ default: m.ToImagePanel })),
);
const LazyImageToPdfPanel = lazy(() =>
  import("@/components/pdf/ImageToPdfPanel").then((m) => ({ default: m.ImageToPdfPanel })),
);

export const MergePdfPage = () => (
  <PdfSubRoutePage
    slug="merge-pdf"
    title="Merge PDFs"
    description="Combine multiple PDF files into one document directly in your browser. Nothing is uploaded."
    Panel={LazyMergePanel}
  />
);

export const SplitPdfPage = () => (
  <PdfSubRoutePage
    slug="split-pdf"
    title="Split PDF"
    description="Split PDFs by custom ranges, single pages, intervals, MB size limits, bookmarks, or two-page scan middle cuts—with page cleanup, previews, and ZIP export."
    Panel={LazySplitPanel}
  />
);

export const RedactPdfPage = () => (
  <PdfSubRoutePage
    slug="redact-pdf"
    title="Auto-Redact PII"
    description="Detect Aadhaar, PAN, cards, emails, IFSC, hidden metadata & invisible text — download a pixel-perfect redacted PDF, fully client-side."
    Panel={LazyRedactPanel}
  />
);

export const SignPdfPage = () => (
  <PdfSubRoutePage
    slug="sign-pdf"
    title="Sign PDF"
    description="Draw, type or photograph your signature — then place, move, and resize it anywhere on your PDF."
    Panel={LazySignPanel}
  />
);

export const FillPdfPage = () => (
  <PdfSubRoutePage
    slug="fill-pdf"
    title="Fill PDF"
    description="Fill in a fillable PDF right in your browser and lock the answers so they always show."
    Panel={LazyFillPanel}
  />
);

export const EncryptPdfPage = () => (
  <PdfSubRoutePage
    slug="encrypt-pdf"
    title="Encrypt PDF"
    description="Add open password protection and granular printing, copying, or editing permissions to any PDF."
    Panel={LazyEncryptPanel}
  />
);

export const UnlockPdfPage = () => (
  <PdfSubRoutePage
    slug="unlock-pdf"
    title="Unlock PDF"
    description="Remove a known password or copy/print restrictions from a PDF completely inside your browser."
    Panel={LazyUnlockPanel}
  />
);

export const WatermarkPdfPage = () => (
  <PdfSubRoutePage
    slug="watermark-pdf"
    title="Add Watermark to PDF"
    description="Stamp custom text across your PDF pages with patterns, rotation angles, opacity & colours."
    Panel={LazyWatermarkPanel}
  />
);

export const EditMetadataPage = () => (
  <PdfSubRoutePage
    slug="edit-metadata"
    title="Edit PDF Metadata"
    description="Inspect, edit, or completely scrub hidden PDF document properties and XMP metadata."
    Panel={LazyMetadataPanel}
  />
);

export const CompressPdfPage = () => (
  <PdfSubRoutePage
    slug="compress-pdf"
    title="Compress PDF"
    description="Shrink a PDF losslessly, or rasterise scanned pages for much bigger size savings."
    Panel={LazyCompressPanel}
  />
);

export const PdfToImagePage = () => (
  <PdfSubRoutePage
    slug="pdf-to-image"
    title="PDF to Image"
    description="Turn each PDF page into a PNG or JPEG image, downloaded individually or bundled as a ZIP."
    Panel={LazyToImagePanel}
  />
);

export const ImageToPdfPage = () => (
  <PdfSubRoutePage
    slug="image-to-pdf"
    title="Image to PDF"
    description="Combine JPEG, PNG, GIF, BMP or WebP images into a single ordered PDF in your browser."
    Panel={LazyImageToPdfPanel}
  />
);
