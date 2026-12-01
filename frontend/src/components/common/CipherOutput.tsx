import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { useMobileDrawerState } from "@/components/ui/mobile-drawer";
import { useCipherReveal } from "@/hooks/useCipherReveal";
import { cn } from "@/lib/utils";

interface CipherOutputBoxProps {
  value: string;
  triggerKey: number;
  ariaLabel: string;
  placeholder?: string;
  className?: string;
  preservePattern?: RegExp;
  singleLine?: boolean;
  showCopyButton?: boolean;
  statusText?: "Encrypting" | "Decrypting";
}

/**
 * Read-only monospace display that animates new outputs with a left-to-right
 * cipher decryption effect while keeping Copy bound to the real `value`.
 */
export function CipherOutputBox({
  value,
  triggerKey,
  ariaLabel,
  placeholder = "Output will appear here…",
  className,
  preservePattern,
  singleLine = false,
  showCopyButton = true,
  statusText = "Decrypting",
}: CipherOutputBoxProps) {
  const { inDrawer, settled } = useMobileDrawerState();
  const { frames, isScrambling } = useCipherReveal([value], {
    triggerKey,
    preservePattern,
    ready: inDrawer ? settled : true,
    durationMs: inDrawer ? 580 : undefined,
  });
  const [copied, setCopied] = useState(false);
  const frame = frames[0] ?? { resolved: value, cipher: "" };

  const copyRealValue = async () => {
    if (!value) return;
    await navigator.clipboard.writeText(value);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const controls =
    value && (isScrambling || showCopyButton) ? (
      <div
        className={cn(
          "flex shrink-0 items-center gap-1.5",
          !singleLine && "mb-2 justify-end",
        )}
      >
        {isScrambling && (
          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
            {statusText}
          </span>
        )}
        {showCopyButton && (
          <button
            type="button"
            onClick={() => void copyRealValue()}
            aria-label={`Copy ${ariaLabel}`}
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-border/70 bg-card/90 px-2 text-[11px] font-sans font-medium text-muted-foreground shadow-2xs transition-colors hover:bg-secondary hover:text-foreground"
          >
            {copied ? (
              <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
            ) : (
              <Copy className="h-3 w-3" aria-hidden="true" />
            )}
            {copied ? "Copied" : "Copy"}
          </button>
        )}
      </div>
    ) : null;

  return (
    <div
      role="region"
      aria-label={ariaLabel}
      className={cn(
        "relative min-w-0 max-w-full overflow-hidden rounded-2xl border border-input bg-background/60 font-mono text-sm shadow-xs",
        singleLine
          ? "flex min-h-11 items-center justify-between gap-2 px-3 py-2 text-sm sm:text-base"
          : "flex min-h-[260px] max-h-[380px] flex-col overflow-y-auto p-3 leading-relaxed",
        className,
      )}
    >
      {!singleLine && controls}

      {value ? (
        <div
          className={cn(
            "select-all min-w-0 flex-1 [overflow-wrap:anywhere]",
            singleLine ? "break-all" : "whitespace-pre-wrap break-all",
          )}
        >
          <span className="text-foreground">{frame.resolved}</span>
          {frame.cipher && (
            <span className="font-semibold text-emerald-600">{frame.cipher}</span>
          )}
        </div>
      ) : (
        <span className="text-muted-foreground select-none">{placeholder}</span>
      )}

      {singleLine && controls}
    </div>
  );
}
