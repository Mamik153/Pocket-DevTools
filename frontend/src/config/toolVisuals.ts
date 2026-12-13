import type { LucideIcon } from "lucide-react";
import {
  AudioLines,
  Binary,
  Braces,
  Clock3,
  Download,
  EyeOff,
  FileCheck2,
  FileCode,
  FileDown,
  FileImage,
  FileJson,
  FilePenLine,
  FileStack,
  FileText,
  FileType,
  Fingerprint,
  FolderOpen,
  GalleryHorizontal,
  Image as ImageIcon,
  ImageDown,
  ImagePlay,
  Images,
  KeyRound,
  Landmark,
  Link2,
  Link2Off,
  Lock,
  Mountain,
  Music2,
  PenLine,
  QrCode,
  Receipt,
  Regex,
  ScanText,
  Scissors,
  ScrollText,
  ShieldCheck,
  Shrink,
  Sparkles,
  Stamp,
  Star,
  Tags,
  Unlock,
  Workflow,
} from "lucide-react";
import type { ToolId } from "@/config/tools";

export type ToolAccentTone = "blue" | "orange" | "violet" | "emerald" | "sky";

export const iconTints: Record<ToolAccentTone, string> = {
  blue: "bg-[#edf2fc] text-[#45649b]",
  orange: "bg-[#faf1e9] text-[#996442]",
  violet: "bg-[#f1eef9] text-[#70599d]",
  emerald: "bg-[#e9f4f0] text-[#397363]",
  sky: "bg-[#eaf4f8] text-[#396f87]",
};

export const toolIcons: Record<ToolId, LucideIcon> = {
  "markdown-to-pdf": FileDown,
  "json-beautifier": FileJson,
  "json-to-toon": Workflow,
  "json-compare": Braces,
  "prompt-improver": Sparkles,
  "url-encoder-decoder": Link2,
  "url-shortener": Link2Off,
  "jwt-decode": ShieldCheck,
  "uuid-generator": Fingerprint,
  "password-generator": KeyRound,
  base64: Binary,
  "regex-tester": Regex,
  "timestamp-converter": Clock3,
  "pdf-toolkit": FolderOpen,
  "pdf-merge": FileStack,
  "pdf-split": Scissors,
  "pdf-redact": EyeOff,
  "pdf-sign": PenLine,
  "pdf-fill": FileCheck2,
  "pdf-encrypt": Lock,
  "pdf-unlock": Unlock,
  "pdf-watermark": Stamp,
  "pdf-metadata": Tags,
  "pdf-compress": Shrink,
  "pdf-to-image": Images,
  "image-to-pdf": FileImage,
  "text-to-handwriting": FilePenLine,
  "handwriting-to-pdf": ScanText,
  downloader: Download,
  "image-converter": ImageIcon,
  "image-resize-compress": ImageDown,
  "image-to-jpeg": Mountain,
  "image-to-png": GalleryHorizontal,
  "image-to-webp": ImagePlay,
  "image-to-ico": Star,
  "docx-converter": FileType,
  "docx-to-pdf": FileText,
  "docx-to-markdown": FileCode,
  "audio-converter": Music2,
  "media-trimmer": AudioLines,
  "bill-splitter": Receipt,
  "loan-emi-calculator": Landmark,
  "qr-barcode-generator": QrCode,
  "document-builder": ScrollText,
};

export function getToolAccentTone(id: ToolId): ToolAccentTone {
  if (
    id.includes("pdf") ||
    id.includes("markdown") ||
    id.includes("docx") ||
    id.includes("handwriting") ||
    id === "document-builder"
  ) {
    return "blue";
  }
  if (id.includes("image") || id.includes("audio") || id === "media-trimmer") {
    return "orange";
  }
  if (id.includes("json") || id.includes("prompt") || id.includes("regex")) {
    return "violet";
  }
  if (
    id.includes("jwt") ||
    id.includes("password") ||
    id.includes("uuid") ||
    id === "bill-splitter" ||
    id === "loan-emi-calculator"
  ) {
    return "emerald";
  }
  return "sky";
}
