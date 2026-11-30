import { Link } from "@tanstack/react-router";
import {
  ChevronRight,
  EyeOff,
  FileCheck2,
  FileImage,
  FilePenLine,
  FileStack,
  Image as ImageIcon,
  Lock,
  PenLine,
  ScanText,
  ShieldCheck,
  Shrink,
  Stamp,
  Tags,
  Unlock,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { PdfToolSlug } from "@/config/pdfToolGuides";

interface PdfToolCardItem {
  slug: PdfToolSlug;
  to: `/pdf-toolkit/${PdfToolSlug}`;
  label: string;
  description: string;
  icon: LucideIcon;
}

const CONVERTER_TOOLS: PdfToolCardItem[] = [
  {
    slug: "text-to-handwriting",
    to: "/pdf-toolkit/text-to-handwriting",
    label: "Text to Handwriting",
    description:
      "Type or paste anything, or upload a PDF, and get it back as handwritten pages for notes and assignments.",
    icon: FilePenLine,
  },
  {
    slug: "handwriting-to-pdf",
    to: "/pdf-toolkit/handwriting-to-pdf",
    label: "Handwriting to PDF",
    description:
      "Upload a handwritten PDF or photos to read and re-typeset into clean computer fonts, or clean up the scan.",
    icon: ScanText,
  },
];

const UTILITY_TOOLS: PdfToolCardItem[] = [
  {
    slug: "redact-pdf",
    to: "/pdf-toolkit/redact-pdf",
    label: "Auto-Redact PII",
    description:
      "Detect Aadhaar, PAN, cards, emails, IFSC, hidden metadata & invisible text — download a pixel-perfect redacted PDF.",
    icon: EyeOff,
  },
  {
    slug: "sign-pdf",
    to: "/pdf-toolkit/sign-pdf",
    label: "Sign PDF",
    description: "Draw, type or photograph your signature — then place it anywhere.",
    icon: PenLine,
  },
  {
    slug: "fill-pdf",
    to: "/pdf-toolkit/fill-pdf",
    label: "Fill PDF",
    description: "Fill in a fillable PDF and lock the answers so they always show.",
    icon: FileCheck2,
  },
  {
    slug: "encrypt-pdf",
    to: "/pdf-toolkit/encrypt-pdf",
    label: "Encrypt PDF",
    description: "Add open password protection and lock printing, copying, or editing permissions.",
    icon: Lock,
  },
  {
    slug: "unlock-pdf",
    to: "/pdf-toolkit/unlock-pdf",
    label: "Unlock PDF",
    description: "Remove a password or copy/print restrictions from a PDF you can open.",
    icon: Unlock,
  },
  {
    slug: "watermark-pdf",
    to: "/pdf-toolkit/watermark-pdf",
    label: "Add Watermark to PDF",
    description: "Stamp custom text across pages with patterns, angles, opacity & colours.",
    icon: Stamp,
  },
  {
    slug: "edit-metadata",
    to: "/pdf-toolkit/edit-metadata",
    label: "Edit PDF Metadata",
    description: "View, change, or scrub hidden author, title, dates, and XMP metadata.",
    icon: Tags,
  },
  {
    slug: "merge-pdf",
    to: "/pdf-toolkit/merge-pdf",
    label: "Merge PDFs",
    description: "Combine several PDFs into one, in any order you like.",
    icon: FileStack,
  },
  {
    slug: "compress-pdf",
    to: "/pdf-toolkit/compress-pdf",
    label: "Compress PDF",
    description: "Shrink a PDF losslessly, or rasterise it for much bigger savings.",
    icon: Shrink,
  },
  {
    slug: "pdf-to-image",
    to: "/pdf-toolkit/pdf-to-image",
    label: "PDF to Image",
    description: "Turn each page into a PNG or JPEG, downloaded singly or as a ZIP.",
    icon: ImageIcon,
  },
  {
    slug: "image-to-pdf",
    to: "/pdf-toolkit/image-to-pdf",
    label: "Image to PDF",
    description: "Combine JPEG, PNG, GIF, BMP or WebP images into a single PDF.",
    icon: FileImage,
  },
];

function ToolLinkGrid({ items }: { items: readonly PdfToolCardItem[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 stagger-list">
      {items.map(({ slug, to, label, description, icon: Icon }) => (
        <li key={slug}>
          <Link
            data-cuelume-navigate=""
            to={to}
            className="group interactive-lift flex h-full w-full items-start gap-3 rounded-xl border border-border bg-card px-4 py-4 text-left hover:border-primary/40 hover:bg-secondary/30 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
  );
}

export function PdfToolkit() {
  return (
    <div className="space-y-6">
      <p className="flex items-start gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <span>
          Every one of these tools runs entirely inside your browser. Your files are never
          uploaded, never stored, and never seen by us or anyone else.
        </span>
      </p>

      <div className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Handwriting &amp; Scan Converters
        </h2>
        <ToolLinkGrid items={CONVERTER_TOOLS} />
      </div>

      <div className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          PDF Utilities
        </h2>
        <ToolLinkGrid items={UTILITY_TOOLS} />
      </div>
    </div>
  );
}
