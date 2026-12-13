import { cn, parentPath } from "@/lib/utils";
import { Link, useLocation, useRouter } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { tools } from "@/config/tools";
import { ToolIcon } from "@/components/home/ToolIcon";
import { MobileInstallActionButton } from "@/components/common/InstallAppButton";

interface ToolPageLayoutProps {
  title: string;
  description: string;
  children: ReactNode;
  className?: string;
  shouldScroll?: boolean;
}

export function ToolPageLayout({ title, description, children, className }: ToolPageLayoutProps) {
  const { pathname, state } = useLocation();
  const router = useRouter();
  const current = tools.find((tool) => tool.path === pathname);
  const parent = tools.find((tool) => tool.path === parentPath(pathname));
  const canReturn = state.toolOrigin && router.history.canGoBack();
  const backClass = "inline-flex min-h-11 items-center text-sm font-medium text-primary";
  const backLabel = state.toolOrigin === "/" ? "Back" : parent?.name ?? "Tools";

  return (
    <section key={pathname} className={cn("tool-page min-w-0 w-full mx-auto px-3.5 sm:px-6 md:px-10 pt-2 md:pt-5 pb-12", className)}>
      <div className="max-w-5xl w-full min-w-0 mx-auto">
        <div className="flex min-h-11 items-center gap-2 pr-24 md:pr-0">
          {canReturn ? (
            <button className={backClass} onClick={() => router.history.back()} data-cuelume-navigate="">
              <ChevronLeft aria-hidden="true" />{backLabel}
            </button>
          ) : (
            <Link className={backClass} to={parent?.path ?? "/"} data-cuelume-navigate="">
              <ChevronLeft aria-hidden="true" />{backLabel}
            </Link>
          )}
          <MobileInstallActionButton expanded={false} className="md:hidden" />
        </div>
        <header className="my-4 flex items-start gap-3.5 border-b border-border/60 pb-5 md:my-6 md:gap-5">
          {current && <ToolIcon id={current.id} className="size-14 md:size-16" />}
          <div>
            <h1 className="text-xl font-bold leading-tight tracking-tight md:pr-48 md:text-3xl">{title}</h1>
            <p className="mt-1 max-w-3xl text-sm text-muted-foreground md:text-base">{description}</p>
          </div>
        </header>
        {children}
      </div>
    </section>
  );
}
