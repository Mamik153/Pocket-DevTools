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
import { cn } from "@/lib/utils";
import type { ToolDefinition } from "@/config/tools";
import { motion, useReducedMotion } from "framer-motion";

interface ToolCardProps {
  tool: ToolDefinition;
  icon: LucideIcon;
  index?: number;
}

export function ToolCard({ tool, icon: Icon, index = 0 }: ToolCardProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <Link
      to={tool.path}
      data-cuelume-navigate=""
    >
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        //whileHover={prefersReducedMotion ? undefined : { y: -4 }}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
        transition={{
          type: "spring",
          stiffness: 320,
          damping: 22,
          delay: prefersReducedMotion ? 0 : Math.min(index * 0.04, 0.32),
        }}
        className="h-full cursor-pointer"
      >
        <Card className="group relative flex h-full flex-col overflow-hidden border-border/70 bg-card/85 hover:border-primary/40 hover:shadow-card-hover">
          {/* Subtle accent glow on card top */}
          <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-primary/10 blur-2xl transition-opacity duration-300 group-hover:opacity-100 opacity-40" />

          <CardHeader className="p-5 pb-3">
            <div className="flex items-start justify-between gap-3 mb-1">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/15 via-blue-500/10 to-violet-500/10 text-primary border border-primary/20 shadow-xs transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
            </div>
            <CardTitle className="text-lg font-semibold tracking-tight text-foreground transition-colors group-hover:text-primary">
              {tool.name}
            </CardTitle>
            <CardDescription className="text-sm leading-relaxed text-muted-foreground">
              {tool.description}
            </CardDescription>
          </CardHeader>

          <CardContent className="flex-1 p-5 pt-0" />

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
        </Card>
      </motion.div>
    </Link>
  );
}

