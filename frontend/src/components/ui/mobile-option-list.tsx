import type { LucideIcon } from "lucide-react";
import { ChevronRight } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { iconTints, type ToolAccentTone } from "@/config/toolVisuals";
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
  ctaLabel,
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
              className="group flex w-full items-center gap-3 py-3.5 text-left transition-colors active:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span
                className={cn(
                  "flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] ring-1 ring-inset ring-black/5 transition-transform duration-150 group-active:scale-95",
                  iconTints[option.tone],
                )}
              >
                <Icon strokeWidth={1.65} className="h-6 w-6" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-semibold leading-snug tracking-tight text-foreground">
                  {option.title}
                </span>
                <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">
                  {option.description}
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary">
                <span className="sr-only">{ctaLabel}</span>
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
