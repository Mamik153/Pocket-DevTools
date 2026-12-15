import type { Category } from "@/config/catalog";
import type { ToolId } from "@/config/tools";

export type ToolAccentTone = "blue" | "orange" | "violet" | "amber" | "emerald" | "sky";

export const iconTints: Record<ToolAccentTone, string> = {
  blue: "bg-[#edf2fc] text-[#45649b] dark:bg-blue-950/70 dark:text-blue-300",
  orange: "bg-[#faf1e9] text-[#996442] dark:bg-orange-950/70 dark:text-orange-300",
  violet: "bg-[#f1eef9] text-[#70599d] dark:bg-violet-950/70 dark:text-violet-300",
  amber: "bg-[#fff3cd] text-[#895c0b] dark:bg-amber-950/70 dark:text-amber-300",
  emerald: "bg-[#e9f4f0] text-[#397363] dark:bg-emerald-950/70 dark:text-emerald-300",
  sky: "bg-[#eaf4f8] text-[#396f87] dark:bg-sky-950/70 dark:text-sky-300",
};

export const actionIconIds = [
  "equal-split",
  "itemized-split",
  "loan",
  "compound",
  "qr-link",
  "wifi",
  "contact",
  "upi",
  "barcode",
  "extract-pages",
  "page-interval",
  "file-size",
  "bookmarks",
  "middle-split",
  "type-text",
  "pdf-file",
  "retypeset",
  "clean-scan",
  "invoice",
  "receipt",
  "resume",
  "compare-json",
  "scaffold",
  "upload",
  "audio-note",
  "upload-media",
  "audio-file",
] as const;

export type ResourceIconId = "resource-ui" | "resource-ai" | "resource-compilers" | "resource-reading";

export type ToolIconId =
  | ToolId
  | (typeof actionIconIds)[number]
  | `category-${Category["id"] | "all"}`
  | ResourceIconId;

export function toolIconSrc(id: ToolIconId) {
  return `/icons/tools/${id}.webp`;
}
