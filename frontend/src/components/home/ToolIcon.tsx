import type { ToolId } from "@/config/tools";
import { getToolAccentTone, iconTints, toolIcons } from "@/config/toolVisuals";
import { cn } from "@/lib/utils";

export function ToolIcon({ id, className }: { id: ToolId; className?: string }) {
  const Icon = toolIcons[id];
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-grid size-11 shrink-0 place-items-center rounded-[27%] ring-1 ring-inset ring-black/5",
        iconTints[getToolAccentTone(id)],
        className,
      )}
    >
      <Icon className="size-[52%]" strokeWidth={1.65} />
    </span>
  );
}
