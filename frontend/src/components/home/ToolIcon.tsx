import { toolIconSrc, type ToolIconId } from "@/config/toolVisuals";
import { cn } from "@/lib/utils";

export function ToolIcon({ id, className }: { id: ToolIconId; className?: string }) {
  return (
    <img
      src={toolIconSrc(id)}
      alt=""
      width={44}
      height={44}
      draggable={false}
      className={cn("size-11 shrink-0 select-none rounded-[27%] bg-secondary", className)}
    />
  );
}
