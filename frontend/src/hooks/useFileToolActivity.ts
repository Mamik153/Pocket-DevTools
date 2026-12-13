import { useCallback, useState } from "react";
import { tools, type ToolPath } from "@/config/tools";
import { trackToolUsed } from "@/lib/analytics";

// File panels report when they have accepted input, including drag-and-drop.
export function useFileToolActivity(path: ToolPath) {
  const [active, setActive] = useState(false);
  const onActiveChange = useCallback((next: boolean) => {
    setActive(next);
    if (!next) return;
    const tool = tools.find((entry) => entry.path === path);
    if (tool) trackToolUsed(tool.id);
  }, [path]);
  return [active, onActiveChange] as const;
}
