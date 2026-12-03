import type { LucideIcon } from "lucide-react";
import {
  Binary,
  Braces,
  Clock3,
  Download,
  EyeOff,
  FileCheck2,
  FileCode,
  FileDown,
  FileImage,
  FilePenLine,
  FileStack,
  FileType,
  Fingerprint,
  Image as ImageIcon,
  ImageDown,
  KeyRound,
  Landmark,
  Link2,
  Link2Off,
  Lock,
  Music2,
  PenLine,
  QrCode,
  Receipt,
  ScanSearch,
  ScanText,
  Scissors,
  ScrollText,
  Shrink,
  Stamp,
  Star,
  Tags,
  Unlock,
} from "lucide-react";
import type { ToolId } from "@/config/tools";

export type ToolAccentTone = "blue" | "orange" | "violet" | "emerald" | "sky";

export const SQUIRCLE_GRADIENTS: Record<ToolAccentTone, string> = {
  blue: "from-blue-500 to-indigo-600 text-white shadow-blue-500/20",
  orange: "from-orange-400 to-rose-500 text-white shadow-orange-500/20",
  violet: "from-violet-500 to-purple-600 text-white shadow-violet-500/20",
  emerald: "from-emerald-500 to-teal-600 text-white shadow-emerald-500/20",
  sky: "from-sky-500 to-cyan-600 text-white shadow-sky-500/20",
};

export const toolIcons: Record<ToolId, LucideIcon> = {
  "markdown-to-pdf": FileDown,
  "json-beautifier": Braces,
  "json-to-toon": Braces,
  "json-compare": Braces,
  "prompt-improver": ScanSearch,
  "url-encoder-decoder": Link2,
  "url-shortener": Link2Off,
  "jwt-decode": KeyRound,
  "uuid-generator": Fingerprint,
  "password-generator": KeyRound,
  base64: Binary,
  "regex-tester": ScanSearch,
  "timestamp-converter": Clock3,
  "pdf-toolkit": FileStack,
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
  "pdf-to-image": ImageIcon,
  "image-to-pdf": FileImage,
  "text-to-handwriting": FilePenLine,
  "handwriting-to-pdf": ScanText,
  downloader: Download,
  "image-converter": ImageIcon,
  "image-resize-compress": ImageDown,
  "image-to-jpeg": ImageIcon,
  "image-to-png": FileImage,
  "image-to-webp": ImageIcon,
  "image-to-ico": Star,
  "docx-converter": FileType,
  "docx-to-pdf": FileType,
  "docx-to-markdown": FileCode,
  "audio-converter": Music2,
  "media-trimmer": Scissors,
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
