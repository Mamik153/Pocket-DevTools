import type { LucideIcon } from "lucide-react";
import { ChevronRight } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { SQUIRCLE_GRADIENTS, type ToolAccentTone } from "@/config/toolVisuals";
import { cn } from "@/lib/utils";

export interface MobileOptionItem<T extends string = string> {
  id: T;
  title: string;
  description: string;
  badge?: string;
  icon: LucideIcon;
  tone: ToolAccentTone;
}

interface MobileOptionListProps<T extends string> {
  options: readonly MobileOptionItem<T>[];
  onSelect: (id: T) => void;
  heading?: string;
  ctaLabel?: string;
}

/**
 * App-Store-style options list shown on mobile for multi-mode tools, so users
 * pick a mode cleanly and open it in a dedicated full-screen drawer view.
 */
export function MobileOptionList<T extends string>({
  options,
  onSelect,
  heading,
  ctaLabel = "Open",
}: MobileOptionListProps<T>) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div className="space-y-3 md:hidden">
      {heading ? (
        <p className="px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {heading}
        </p>
      ) : null}
      <div className="divide-y divide-border/50 rounded-2xl border border-border/75 bg-card/95 px-3.5 py-1 shadow-xs">
        {options.map((option, idx) => {
          const Icon = option.icon;
          return (
            <motion.button
              key={option.id}
              type="button"
              data-cuelume-navigate=""
              initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
              transition={{
                duration: 0.22,
                delay: prefersReducedMotion ? 0 : idx * 0.04,
              }}
              onClick={() => onSelect(option.id)}
              className="group flex w-full items-center gap-3.5 py-3.5 text-left transition-colors active:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span
                className={cn(
                  "flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-gradient-to-br shadow-sm transition-transform duration-150 group-active:scale-95",
                  SQUIRCLE_GRADIENTS[option.tone],
                )}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate text-[15px] font-semibold tracking-tight text-foreground group-hover:text-primary">
                    {option.title}
                  </span>
                  {option.badge ? (
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                      {option.badge}
                    </span>
                  ) : null}
                </span>
                <span className="mt-0.5 block line-clamp-2 text-xs leading-snug text-muted-foreground">
                  {option.description}
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-secondary/90 px-3 py-1.5 text-xs font-bold text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                {ctaLabel}
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
