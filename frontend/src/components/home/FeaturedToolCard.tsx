import { Link } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import type { ToolDefinition } from "@/config/tools";
import { cn } from "@/lib/utils";

export type FeaturedTheme = "pdf" | "markdown" | "image" | "json";

interface FeaturedToolCardProps {
  tool: ToolDefinition;
  icon: LucideIcon;
  tagline: string;
  subtitle: string;
  theme: FeaturedTheme;
  eyebrow?: string;
  index?: number;
}

const THEME_STYLES: Record<
  FeaturedTheme,
  {
    bg: string;
    iconBg: string;
    iconColor: string;
    footerBg: string;
  }
> = {
  pdf: {
    bg: "bg-gradient-to-br from-lime-300 via-emerald-300 to-teal-300",
    iconBg: "bg-gradient-to-br from-blue-600 to-indigo-600 text-white",
    iconColor: "text-white",
    footerBg: "bg-slate-950/35",
  },
  markdown: {
    bg: "bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600",
    iconBg: "bg-gradient-to-br from-sky-500 to-blue-600 text-white",
    iconColor: "text-white",
    footerBg: "bg-slate-950/35",
  },
  image: {
    bg: "bg-gradient-to-br from-amber-300 via-orange-400 to-rose-500",
    iconBg: "bg-gradient-to-br from-orange-500 to-rose-500 text-white",
    iconColor: "text-white",
    footerBg: "bg-slate-950/35",
  },
  json: {
    bg: "bg-gradient-to-br from-violet-500 via-purple-600 to-indigo-700",
    iconBg: "bg-gradient-to-br from-violet-500 to-indigo-600 text-white",
    iconColor: "text-white",
    footerBg: "bg-slate-950/35",
  },
};

function FeaturedArtwork({ theme }: { theme: FeaturedTheme }) {
  if (theme === "pdf") {
    return (
      <div className="relative flex h-full w-full items-center justify-center overflow-hidden">
        {/* Subtle geometric diamond accents */}
        <div className="absolute -left-6 -top-6 h-24 w-24 rotate-45 rounded-2xl bg-white/30" />
        <div className="absolute right-4 top-2 h-14 w-14 rotate-45 rounded-xl bg-white/25" />
        <div className="absolute bottom-2 left-8 h-12 w-12 rotate-45 rounded-xl bg-white/25" />
        {/* Layered document sheets */}
        <div className="relative flex items-center justify-center">
          <div className="h-28 w-20 -rotate-12 rounded-lg bg-indigo-400/90 shadow-md -mr-5 translate-y-1" />
          <div className="relative z-10 flex h-32 w-24 rotate-3 flex-col justify-between rounded-lg bg-blue-600 p-2.5 shadow-xl">
            <div className="space-y-1.5">
              <div className="h-2 w-12 rounded-full bg-white/85" />
              <div className="h-1.5 w-16 rounded-full bg-white/55" />
              <div className="h-1.5 w-10 rounded-full bg-white/55" />
            </div>
            <div className="space-y-1.5">
              <div className="h-2 w-14 rounded bg-emerald-300/90" />
              <div className="flex gap-1">
                <div className="h-4 w-1 rounded-full bg-white/85" />
                <div className="h-4 w-0.5 rounded-full bg-white/70" />
                <div className="h-4 w-1.5 rounded-full bg-white/85" />
                <div className="h-4 w-0.5 rounded-full bg-white/70" />
                <div className="h-4 w-1 rounded-full bg-white/85" />
                <div className="h-4 w-1.5 rounded-full bg-white/70" />
                <div className="h-4 w-1 rounded-full bg-white/85" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (theme === "markdown") {
    return (
      <div className="relative flex h-full w-full items-center justify-center overflow-hidden">
        <div className="absolute -right-6 -top-6 h-28 w-28 rounded-full bg-white/15" />
        <div className="absolute -left-6 bottom-0 h-20 w-20 rounded-full bg-cyan-300/20" />
        <div className="relative z-10 flex w-52 flex-col gap-2 rounded-xl border border-white/30 bg-white/95 p-3 shadow-xl">
          <div className="flex items-center justify-between">
            <span className="rounded bg-blue-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-blue-700">
              # MD → PDF
            </span>
            <div className="flex gap-1">
              <span className="h-2 w-2 rounded-full bg-rose-400" />
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
            </div>
          </div>
          <div className="space-y-1.5 pt-0.5">
            <div className="h-2 w-3/4 rounded-full bg-slate-800/80" />
            <div className="h-1.5 w-full rounded-full bg-slate-300" />
            <div className="h-1.5 w-5/6 rounded-full bg-slate-300" />
          </div>
          <div className="grid grid-cols-3 gap-1 rounded-md bg-slate-100 p-1.5">
            <div className="h-3 rounded bg-blue-200/80" />
            <div className="h-3 rounded bg-indigo-200/80" />
            <div className="h-3 rounded bg-sky-200/80" />
          </div>
        </div>
      </div>
    );
  }

  if (theme === "image") {
    return (
      <div className="relative flex h-full w-full items-center justify-center overflow-hidden">
        <div className="absolute left-4 top-3 h-16 w-16 rounded-full bg-yellow-200/40" />
        <div className="absolute right-6 bottom-2 h-20 w-20 rounded-full bg-white/20" />
        <div className="relative z-10 flex items-center gap-2">
          <div className="flex h-24 w-28 -rotate-6 flex-col justify-between rounded-xl border border-white/40 bg-white/95 p-2.5 shadow-xl">
            <div className="h-12 w-full rounded-lg bg-gradient-to-tr from-rose-400 via-orange-300 to-amber-200" />
            <div className="flex items-center justify-between">
              <span className="font-mono text-[9px] font-bold text-slate-700">WEBP</span>
              <span className="h-2 w-8 rounded-full bg-slate-200" />
            </div>
          </div>
          <div className="-ml-6 flex h-24 w-24 rotate-6 flex-col justify-between rounded-xl border border-white/50 bg-slate-900 p-2.5 text-white shadow-xl">
            <div className="flex gap-1">
              <span className="rounded bg-amber-400/20 px-1 py-0.5 font-mono text-[8px] font-semibold text-amber-300">
                PNG
              </span>
              <span className="rounded bg-rose-400/20 px-1 py-0.5 font-mono text-[8px] font-semibold text-rose-300">
                ICO
              </span>
            </div>
            <div className="space-y-1">
              <div className="h-1.5 w-14 rounded-full bg-white/75" />
              <div className="h-1.5 w-10 rounded-full bg-white/45" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden">
      <div className="absolute -left-4 top-2 h-24 w-24 rounded-full bg-cyan-400/20 blur-md" />
      <div className="absolute right-2 bottom-2 h-20 w-20 rounded-full bg-fuchsia-400/20 blur-md" />
      <div className="relative z-10 w-56 rounded-xl border border-white/25 bg-slate-950/85 p-3 font-mono text-[10px] text-white shadow-xl backdrop-blur-sm">
        <div className="mb-1.5 flex items-center justify-between text-white/60">
          <span>diff.json</span>
          <span className="rounded bg-emerald-500/25 px-1.5 py-0.5 text-[8px] font-semibold text-emerald-300">
            VALID
          </span>
        </div>
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-violet-300">
            <span>{"{"}</span>
            <span className="h-1.5 w-14 rounded-full bg-violet-400/60" />
          </div>
          <div className="ml-3 flex items-center gap-1.5 rounded bg-emerald-500/20 px-1 py-0.5">
            <span className="text-emerald-300">+</span>
            <span className="h-1.5 w-24 rounded-full bg-emerald-300/80" />
          </div>
          <div className="ml-3 flex items-center gap-1.5 rounded bg-rose-500/20 px-1 py-0.5">
            <span className="text-rose-300">-</span>
            <span className="h-1.5 w-20 rounded-full bg-rose-300/80" />
          </div>
          <div className="text-violet-300">{"}"}</div>
        </div>
      </div>
    </div>
  );
}

export function FeaturedToolCard({
  tool,
  icon: Icon,
  tagline,
  subtitle,
  theme,
  eyebrow = "FEATURED",
  index = 0,
}: FeaturedToolCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const styles = THEME_STYLES[theme];

  return (
    <Link to={tool.path} data-cuelume-navigate="" className="block h-full">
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
            "relative overflow-hidden rounded-2xl border border-black/5 shadow-sm transition-transform duration-200",
            styles.bg,
          )}
        >
          <div className="h-40 w-full">
            <FeaturedArtwork theme={theme} />
          </div>

          <div
            className={cn(
              "flex items-center justify-between gap-2.5 px-3 py-2.5 backdrop-blur-md",
              styles.footerBg,
            )}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm ring-1 ring-white/25",
                  styles.iconBg,
                )}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">
                  {tool.name}
                </p>
                <p className="truncate text-[11px] text-white/80">
                  {subtitle}
                </p>
              </div>
            </div>

            <span className="shrink-0 rounded-full bg-white/95 px-3.5 py-1 text-xs font-bold text-slate-900 shadow-xs transition-transform duration-150 group-hover:scale-105">
              {tool.ctaLabel}
            </span>
          </div>
        </div>
      </motion.article>
    </Link>
  );
}
