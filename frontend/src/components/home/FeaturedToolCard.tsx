import { Link } from "@tanstack/react-router";
import { ToolIcon } from "./ToolIcon";
import { motion, useReducedMotion } from "framer-motion";
import type { ToolDefinition } from "@/config/tools";
import { cn } from "@/lib/utils";

export type FeaturedTheme = "pdf" | "markdown" | "image" | "json";

interface FeaturedToolCardProps {
  tool: ToolDefinition;
  tagline: string;
  subtitle: string;
  theme: FeaturedTheme;
  eyebrow?: string;
  index?: number;
}

const themeBackgrounds: Record<FeaturedTheme, string> = {
  pdf: "bg-[#bfdffa]",
  markdown: "bg-[#bdc9fa]",
  image: "bg-[#ffd5c6]",
  json: "bg-[#e2cafa]",
};

export function FeaturedToolCard({
  tool,
  tagline,
  subtitle,
  theme,
  eyebrow = "FEATURED",
  index = 0,
}: FeaturedToolCardProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <Link to={tool.path} state={{ toolOrigin: "/" }} data-cuelume-navigate="" className="block h-full">
      <motion.article
        initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
        transition={{
          duration: 0.25,
          delay: prefersReducedMotion ? 0 : Math.min(index * 0.05, 0.2),
        }}
        className="group space-y-2"
      >
        <div className="px-0.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-primary">
            {eyebrow}
          </p>
          <h3 className="truncate text-[18px] font-bold tracking-tight text-foreground leading-tight">
            {tool.name}
          </h3>
          <p className="truncate text-[13px] text-muted-foreground leading-snug">
            {tagline}
          </p>
        </div>

        <div
          className={cn(
            "overflow-hidden rounded-2xl border border-black/5 dark:border-white/10 shadow-sm",
            themeBackgrounds[theme],
          )}
        >
          <img
            src={`/featured/${theme}.webp`}
            alt=""
            width={740}
            height={374}
            loading="lazy"
            draggable={false}
            className="h-40 w-full select-none object-cover"
          />

          <div className="flex items-center justify-between gap-2.5 bg-white/55 dark:bg-slate-950/70 backdrop-blur-md px-3 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <ToolIcon id={tool.id} className="size-10" />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50">
                  {tool.name}
                </p>
                <p className="truncate text-[11px] text-slate-700 dark:text-slate-300">
                  {subtitle}
                </p>
              </div>
            </div>

            <span className="shrink-0 rounded-full bg-white text-slate-900 dark:bg-slate-900 dark:text-white dark:border dark:border-white/15 px-3.5 py-1 text-xs font-bold shadow-xs transition-transform duration-150 group-hover:scale-105">
              {tool.ctaLabel}
            </span>
          </div>
        </div>
      </motion.article>
    </Link>
  );
}
