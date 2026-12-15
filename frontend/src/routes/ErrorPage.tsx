import { Component, useState, type ErrorInfo, type ReactNode } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Copy,
  Home,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { SafeNavLink, StatusPageShell } from "@/components/common/StatusPageShell";
import { Button, buttonVariants } from "@/components/ui/button";
import { ErrorStateIllustration } from "@/components/ui/illustrations";
import { cn } from "@/lib/utils";

const ASSET_ERROR_PATTERN =
  /unable to preload css|failed to fetch dynamically imported module|importing a module script failed|loading chunk|error loading dynamically imported module/i;

export function formatErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  if (typeof error === "string" && error.trim()) {
    return error;
  }
  return "An unexpected error occurred while rendering this view.";
}

export function isAssetLoadError(message: string): boolean {
  return ASSET_ERROR_PATTERN.test(message);
}

export interface ErrorPageProps {
  error?: unknown;
  reset?: () => void;
  standalone?: boolean;
}

export function ErrorPage({ error, reset, standalone = false }: ErrorPageProps) {
  const errorMessage = formatErrorMessage(error);
  const assetError = isAssetLoadError(errorMessage);
  const [showDetails, setShowDetails] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleReload = () => {
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  };

  const handleTryAgain = () => {
    if (reset) {
      reset();
      return;
    }
    handleReload();
  };

  const handleCopy = () => {
    if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) return;
    const details =
      error instanceof Error && error.stack ? `${error.message}\n\n${error.stack}` : errorMessage;
    void navigator.clipboard.writeText(details).then(
      () => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      },
      () => undefined,
    );
  };

  return (
    <StatusPageShell
      standalone={standalone}
      badge={
        <div className="inline-flex items-center gap-2 rounded-full border border-destructive/25 bg-destructive/10 px-3.5 py-1 text-xs font-semibold text-destructive">
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{assetError ? "Asset Load Error" : "Unexpected Error"}</span>
        </div>
      }
      illustration={<ErrorStateIllustration />}
      title={assetError ? "Couldn't load this tool's files" : "Something went wrong"}
      description={
        assetError
          ? "A stale cached page or brief network hiccup prevented part of this tool from loading. Reloading fetches the latest files."
          : "This tool ran into an unexpected snag. Retry the view, reload the page, or return to the tools directory."
      }
      detail={
        <div className="space-y-2.5">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Your files and inputs stay local in your browser</span>
          </div>

          <div>
            <button
              type="button"
              aria-expanded={showDetails}
              onClick={() => setShowDetails((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border/70 bg-secondary/50 px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>{showDetails ? "Hide error details" : "Show error details"}</span>
              <ChevronDown
                className={cn("h-3.5 w-3.5 transition-transform duration-150", showDetails && "rotate-180")}
                aria-hidden="true"
              />
            </button>
          </div>

          {showDetails ? (
            <div className="rounded-2xl border border-destructive/25 bg-destructive/5 p-3.5 text-left">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-destructive">
                  Diagnostic message
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 rounded-lg border border-border/70 bg-background/80 px-2 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="max-h-36 overflow-auto whitespace-pre-wrap break-words font-mono text-xs text-destructive">
                <code>{errorMessage}</code>
              </pre>
            </div>
          ) : null}
        </div>
      }
      actions={
        <>
          {assetError ? (
            <>
              <Button type="button" variant="gradient" size="lg" onClick={handleReload}>
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Reload page</span>
              </Button>
              {reset ? (
                <Button type="button" variant="outline" size="lg" onClick={handleTryAgain}>
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Try again</span>
                </Button>
              ) : null}
            </>
          ) : (
            <>
              <Button type="button" variant="gradient" size="lg" onClick={handleTryAgain}>
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Try again</span>
              </Button>
              <Button type="button" variant="outline" size="lg" onClick={handleReload}>
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Reload page</span>
              </Button>
            </>
          )}

          <SafeNavLink
            to="/"
            standalone={standalone}
            className={cn(buttonVariants({ variant: "glass", size: "lg" }), "gap-2")}
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>Back to all tools</span>
          </SafeNavLink>
        </>
      }
    />
  );
}

export function RootErrorPage(props: ErrorPageProps) {
  return <ErrorPage error={props.error} reset={props.reset} standalone />;
}

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  error: Error | null;
}

export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return { error };
  }

  componentDidCatch(_error: Error, _errorInfo: ErrorInfo) {
    // Error is rendered in the fallback UI; no external telemetry is sent.
  }

  private handleReset = () => {
    this.setState({ error: null });
  };

  render() {
    if (this.state.error) {
      return <ErrorPage error={this.state.error} reset={this.handleReset} standalone />;
    }
    return this.props.children;
  }
}
