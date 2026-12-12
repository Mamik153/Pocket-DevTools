import type { ReactNode } from "react";
import { Link, useRouter } from "@tanstack/react-router";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface SafeNavLinkProps {
  to: string;
  className?: string;
  standalone?: boolean;
  children: ReactNode;
}

export function SafeNavLink({ to, className, standalone = false, children }: SafeNavLinkProps) {
  const router = useRouter({ warn: false });
  if (standalone || !router) {
    return (
      <a href={to} className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link to={to as "/"} data-cuelume-navigate="" className={className}>
      {children}
    </Link>
  );
}

interface StatusPageShellProps {
  badge: ReactNode;
  illustration: ReactNode;
  title: string;
  description: string;
  detail?: ReactNode;
  actions: ReactNode;
  footer?: ReactNode;
  standalone?: boolean;
}

export function StatusPageShell({
  badge,
  illustration,
  title,
  description,
  detail,
  actions,
  footer,
  standalone = false,
}: StatusPageShellProps) {
  const content = (
    <section
      className={cn(
        "flex min-h-full w-full items-center justify-center px-4 py-8 sm:px-6 sm:py-12 animate-page-enter",
      )}
    >
      <Card className="glass-panel w-full max-w-2xl rounded-3xl border-border/70 p-6 text-center shadow-glass sm:p-8">
        <div className="mx-auto flex flex-col items-center space-y-5">
          {badge}
          <div className="w-full py-1">{illustration}</div>

          <div className="space-y-2.5 max-w-lg">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl gradient-heading">
              {title}
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              {description}
            </p>
          </div>

          {detail ? <div className="w-full max-w-lg">{detail}</div> : null}

          <div className="flex w-full flex-wrap items-center justify-center gap-2.5 pt-1">
            {actions}
          </div>

          {footer ? (
            <div className="w-full border-t border-border/60 pt-5">{footer}</div>
          ) : null}
        </div>
      </Card>
    </section>
  );

  if (!standalone) {
    return content;
  }

  return (
    <div className="relative min-h-dvh bg-background text-foreground overflow-x-hidden p-1.5 sm:p-2 md:p-3">
      <div className="pointer-events-none fixed -left-28 -top-28 h-96 w-96 rounded-full bg-sky-400/15 blur-3xl animate-drift" />
      <div className="pointer-events-none fixed -right-28 -bottom-28 h-96 w-96 rounded-full bg-violet-500/15 blur-3xl animate-drift" />
      <div className="pointer-events-none fixed left-1/3 top-1/2 h-80 w-80 -translate-y-1/2 rounded-full bg-indigo-400/10 blur-3xl" />

      <main className="relative z-10 mx-auto flex min-h-[calc(100dvh-1.5rem)] w-full items-center justify-center rounded-2xl border border-border/70 bg-card/65 backdrop-blur-md shadow-glass sm:rounded-3xl">
        {content}
      </main>
    </div>
  );
}
