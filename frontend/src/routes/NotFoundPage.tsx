import { useRouter } from "@tanstack/react-router";
import { ArrowLeft, Compass, Home } from "lucide-react";
import { SafeNavLink, StatusPageShell } from "@/components/common/StatusPageShell";
import { Button, buttonVariants } from "@/components/ui/button";
import { NotFoundIllustration } from "@/components/ui/illustrations";
import { tools, type ToolId } from "@/config/tools";
import { getToolAccentTone, SQUIRCLE_GRADIENTS, toolIcons } from "@/config/toolVisuals";
import { cn } from "@/lib/utils";

const QUICK_TOOL_IDS: ToolId[] = [
  "pdf-toolkit",
  "json-beautifier",
  "markdown-to-pdf",
  "image-converter",
];

const QUICK_TOOLS = QUICK_TOOL_IDS.map((id) => tools.find((tool) => tool.id === id)).filter(
  (tool): tool is NonNullable<typeof tool> => Boolean(tool),
);

interface NotFoundPageProps {
  pathname?: string;
}

export function NotFoundPage({ pathname }: NotFoundPageProps) {
  const router = useRouter({ warn: false });
  const currentPath =
    pathname ??
    router?.state?.location?.pathname ??
    (typeof window !== "undefined" ? window.location.pathname : undefined);

  const handleGoBack = () => {
    if (typeof window === "undefined") return;
    if (window.history.length > 1) {
      window.history.back();
      return;
    }
    window.location.assign("/");
  };

  return (
    <StatusPageShell
      badge={
        <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 gradient-badge px-3.5 py-1 text-xs font-semibold text-primary">
          <Compass className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="font-mono">404</span>
          <span aria-hidden="true">•</span>
          <span>Route not found</span>
        </div>
      }
      illustration={<NotFoundIllustration />}
      title="Page not found"
      description="This route isn't in your Pocket DevTools workspace—it may have moved or the URL may have a typo."
      detail={
        currentPath && currentPath !== "/" ? (
          <div className="inline-flex max-w-full items-center gap-2 rounded-xl border border-border/70 bg-secondary/60 px-3 py-1.5 text-xs text-muted-foreground">
            <span className="shrink-0 font-medium text-foreground/80">Path:</span>
            <code className="font-mono break-all text-foreground">{currentPath}</code>
          </div>
        ) : null
      }
      actions={
        <>

          <Button type="button" variant="glass" size="lg" onClick={handleGoBack}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Go back</span>
          </Button>
          <SafeNavLink
            to="/"
            className={cn(buttonVariants({ variant: "gradient", size: "lg" }), "gap-2")}
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>Back to all tools</span>
          </SafeNavLink>
        </>
      }
      footer={
        <div className="space-y-3 text-left">
          <p className="text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Jump into a tool
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {QUICK_TOOLS.map((tool) => {
              const Icon = toolIcons[tool.id];
              const tone = getToolAccentTone(tool.id);
              return (
                <SafeNavLink
                  key={tool.id}
                  to={tool.path}
                  className="group flex items-center gap-3 rounded-2xl border border-border/60 bg-background/60 p-2.5 text-left transition-all duration-150 hover:border-primary/40 hover:bg-secondary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br shadow-sm",
                      SQUIRCLE_GRADIENTS[tone],
                    )}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-foreground group-hover:text-primary">
                      {tool.name}
                    </div>
                    <div className="truncate font-mono text-[11px] text-muted-foreground">
                      {tool.path}
                    </div>
                  </div>
                </SafeNavLink>
              );
            })}
          </div>
        </div>
      }
    />
  );
}
