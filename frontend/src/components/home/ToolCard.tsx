import { Link } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { SQUIRCLE_GRADIENTS, type ToolAccentTone } from "@/config/toolVisuals";
import { cn } from "@/lib/utils";
import type { ToolDefinition } from "@/config/tools";
import { motion, useReducedMotion } from "framer-motion";

export type { ToolAccentTone };

interface ToolCardProps {
  tool: ToolDefinition;
  icon: LucideIcon;
  index?: number;
  variant?: "default" | "mobile" | "row" | "grid";
  categoryLabel?: string;
  tone?: ToolAccentTone;
  showDivider?: boolean;
  onSelect?: () => void;
}

export function ToolCard({
  tool,
  icon: Icon,
  index = 0,
  variant = "default",
  categoryLabel,
  tone = "blue",
  showDivider = false,
  onSelect,
}: ToolCardProps) {
  const prefersReducedMotion = useReducedMotion();

  if (variant === "row") {
    return (
      <Link
        to={tool.path}
        onClick={onSelect}
        data-cuelume-navigate=""
        className="group block rounded-2xl transition-colors active:bg-secondary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div
          className={cn(
            "flex items-center gap-3 py-2.5",
            showDivider && "border-b border-border/50",
          )}
        >
          <div
            className={cn(
              "flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-gradient-to-br shadow-sm transition-transform duration-150 group-active:scale-95",
              SQUIRCLE_GRADIENTS[tone],
            )}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold tracking-tight text-foreground group-hover:text-primary">
              {tool.name}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {tool.description}
            </p>
          </div>

          <span className="shrink-0 rounded-full bg-secondary/90 px-4 py-1.5 text-xs font-bold text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
            {tool.ctaLabel}
          </span>
        </div>
      </Link>
    );
  }

  if (variant === "grid") {
    return (
      <Link
        to={tool.path}
        onClick={onSelect}
        data-cuelume-navigate=""
        className="group block h-full"
      >
        <Card className="flex h-full flex-col justify-between rounded-2xl border-border/70 bg-card/90 p-3.5 shadow-xs transition-all duration-150 active:scale-[0.97] hover:border-primary/40">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div
                className={cn(
                  "flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-gradient-to-br shadow-sm",
                  SQUIRCLE_GRADIENTS[tone],
                )}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="rounded-full bg-secondary/90 px-3 py-1 text-[11px] font-bold text-primary">
                {tool.ctaLabel}
              </span>
            </div>
            <div>
              <h3 className="text-[14px] font-semibold leading-snug tracking-tight text-foreground line-clamp-2 group-hover:text-primary">
                {tool.name}
              </h3>
              <p className="mt-1 text-[11px] leading-snug text-muted-foreground line-clamp-2">
                {tool.description}
              </p>
            </div>
          </div>
          {categoryLabel ? (
            <p className="mt-2.5 text-[10px] font-medium text-muted-foreground">
              {categoryLabel}
            </p>
          ) : null}
        </Card>
      </Link>
    );
  }

  const isMobile = variant === "mobile";

  return (
    <Link
      to={tool.path}
      onClick={onSelect}
      data-cuelume-navigate=""
      className="block h-full"
    >
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.975 }}
        transition={{
          type: "spring",
          stiffness: 320,
          damping: 24,
          delay: prefersReducedMotion ? 0 : Math.min(index * 0.035, 0.24),
        }}
        className="h-full cursor-pointer"
      >
        <Card
          className={cn(
            "group relative flex h-full flex-col overflow-hidden border-border/70 bg-card/90 transition-colors duration-150 hover:border-primary/40",
            isMobile ? "rounded-2xl shadow-xs" : "",
          )}
        >
          {/* Subtle accent glow on card top */}
          <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-primary/10 blur-2xl transition-opacity duration-300 group-hover:opacity-100 opacity-40" />

          <CardHeader className={cn(isMobile ? "p-3.5 pb-2" : "p-5 pb-3")}>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              {isMobile ? (
                <div
                  className={cn(
                    "flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-gradient-to-br shadow-sm transition-transform duration-200 group-hover:scale-105",
                    SQUIRCLE_GRADIENTS[tone],
                  )}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
              ) : (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/15 via-blue-500/10 to-violet-500/10 text-primary border border-primary/20 shadow-xs transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
              )}

              {isMobile ? (
                <span className="rounded-full bg-secondary/90 px-3.5 py-1 text-xs font-bold text-primary">
                  {tool.ctaLabel}
                </span>
              ) : null}
            </div>
            <CardTitle
              as={isMobile ? "h3" : "h2"}
              className={cn(
                "font-semibold tracking-tight text-foreground transition-colors group-hover:text-primary",
                isMobile ? "text-[15px] leading-snug" : "text-lg",
              )}
            >
              {tool.name}
            </CardTitle>
            <CardDescription
              className={cn(
                "text-muted-foreground",
                isMobile ? "text-xs leading-relaxed line-clamp-2" : "text-sm leading-relaxed",
              )}
            >
              {tool.description}
            </CardDescription>
          </CardHeader>

          {!isMobile && <CardContent className="flex-1 p-5 pt-0" />}

          {isMobile ? (
            <CardFooter className="mt-auto px-3.5 pb-3 pt-0.5 flex items-center justify-between">
              <span className="text-[11px] font-medium text-muted-foreground">
                {categoryLabel ?? "On-device"}
              </span>
              <span className="text-[11px] font-medium text-muted-foreground">
                100% Private
              </span>
            </CardFooter>
          ) : (
            <CardFooter className="p-5 pt-0 flex justify-end">
              <Button
                className={cn(
                  buttonVariants({ variant: "gradient", size: "default" }),
                  "w-full sm:w-auto gap-1.5 shadow-sm group-hover:shadow-glow transition-all duration-200",
                )}
              >
                <span>{tool.ctaLabel}</span>
                <span className="transition-transform duration-200 group-hover:translate-x-0.5">→</span>
              </Button>
            </CardFooter>
          )}
        </Card>
      </motion.div>
    </Link>
  );
}
