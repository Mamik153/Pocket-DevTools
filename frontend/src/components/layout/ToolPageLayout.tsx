import { cn, parentPath } from "@/lib/utils";
import { Link, useLocation } from "@tanstack/react-router";
import { ChevronLeft, ShieldCheck, Wrench } from "lucide-react";
import type { ReactNode } from "react";
import { tools } from "@/config/tools";
import {
  getToolAccentTone,
  SQUIRCLE_GRADIENTS,
  toolIcons,
} from "@/config/toolVisuals";

interface ToolPageLayoutProps {
  title: string;
  description: string;
  children: ReactNode;
  className?: string;
  shouldScroll?: boolean;
}

export function ToolPageLayout({
  title,
  description,
  children,
  className,
  shouldScroll = false,
}: ToolPageLayoutProps) {
  const pathname = useLocation().pathname;
  const parent = parentPath(pathname);
  // Name the destination when it is itself a registered tool, so a sub-route
  // reads "Back to Image Converter" rather than the generic "Back to tools".
  const parentName = tools.find((tool) => tool.path === parent)?.name;
  const currentTool = tools.find((tool) => tool.path === pathname);
  const Icon = currentTool ? toolIcons[currentTool.id] : Wrench;
  const tone = currentTool ? getToolAccentTone(currentTool.id) : "blue";

  return (
    <section
      key={pathname}
      className={cn(
        "space-y-4 sm:space-y-6 min-w-0 overflow-x-hidden max-w-full! px-3.5 sm:px-6 md:px-10 pt-3 sm:pt-6 pb-8 md:pb-12 animate-page-enter",
        className,
      )}
    >
      <div className="max-w-5xl w-full min-w-0 mx-auto">
        {/* Mobile App Store-style Header */}
        <div className={cn("md:hidden space-y-3 border-b border-border/50 pb-4 mb-4", shouldScroll && "max-w-7xl mx-auto")}>
          <div className="flex items-center justify-between pr-20">
            <Link
              to={parent as "/"}
              data-cuelume-navigate=""
              className="group inline-flex h-8 items-center gap-1 rounded-full border border-border/60 bg-secondary/75 px-3 text-xs font-semibold text-foreground transition-all duration-150 active:scale-95 hover:bg-secondary"
            >
              <ChevronLeft className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5" aria-hidden="true" />
              <span>{parentName ? parentName : "Tools"}</span>
            </Link>
          </div>

          <div className="flex items-start gap-3.5 py-8 md:pt-0.5">
            <div
              className={cn(
                "flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px] bg-gradient-to-br shadow-sm",
                SQUIRCLE_GRADIENTS[tone],
              )}
            >
              <Icon className="h-7 w-7" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <h1 className="text-xl font-bold tracking-tight text-foreground leading-tight">
                {title}
              </h1>
              <p className="text-xs leading-relaxed text-muted-foreground line-clamp-2">
                {description}
              </p>
              <div className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                <span>Private &amp; Local</span>
              </div>
            </div>
          </div>
        </div>

        {/* Desktop Header */}
        <div className={cn("hidden md:block space-y-2 border-b border-border/50 pb-4 mb-5", shouldScroll && "max-w-7xl mx-auto")}>
          <Link
            to={parent as "/"}
            data-cuelume-navigate=""
            className="group inline-flex items-center gap-1.5 rounded-xl border border-border/60 bg-secondary/50 px-3 py-1.5 text-xs font-medium text-muted-foreground transition-all duration-150 active:scale-95 hover:bg-secondary hover:text-foreground hover:border-primary/30"
          >
            <ChevronLeft className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5" aria-hidden="true" />
            <span>{parentName ? `Back to ${parentName}` : "Back to tools"}</span>
          </Link>
          <h1 className="text-3xl font-bold tracking-tight text-foreground lg:text-4xl pt-1">
            {title}
          </h1>
          <p className="max-w-3xl text-base leading-relaxed text-muted-foreground">
            {description}
          </p>
        </div>

        {children}
      </div>
    </section>
  );
}
