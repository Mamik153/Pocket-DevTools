import type { ToolId } from "@/config/tools";

export type ToolAccentTone = "blue" | "orange" | "violet" | "amber" | "emerald" | "sky";

export const iconTints: Record<ToolAccentTone, string> = {
  blue: "bg-[#edf2fc] text-[#45649b]",
  orange: "bg-[#faf1e9] text-[#996442]",
  violet: "bg-[#f1eef9] text-[#70599d]",
  amber: "bg-[#fff3cd] text-[#895c0b]",
  emerald: "bg-[#e9f4f0] text-[#397363]",
  sky: "bg-[#eaf4f8] text-[#396f87]",
};

export function toolIconSrc(id: ToolId) {
  return `/icons/tools/${id}.webp`;
}
