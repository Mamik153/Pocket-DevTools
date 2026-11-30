import { useState } from "react";
import { Check, Copy } from "lucide-react";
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
  const { frames, isScrambling } = useCipherReveal([value], {
    triggerKey,
    preservePattern,
  });
  const [copied, setCopied] = useState(false);
  const frame = frames[0] ?? { resolved: value, cipher: "" };

  const copyRealValue = async () => {
    if (!value) return;
    await navigator.clipboard.writeText(value);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div
      role="region"
      aria-label={ariaLabel}
      className={cn(
        "relative rounded-2xl border border-input bg-background/60 font-mono text-sm shadow-xs",
        singleLine
          ? "flex min-h-11 items-center justify-between gap-2 px-3 py-2 text-base"
          : "min-h-[260px] max-h-[380px] overflow-y-auto p-3 leading-relaxed",
        className,
      )}
    >
      {value ? (
        <div
          className={cn(
            "select-all min-w-0 flex-1",
            singleLine ? "truncate" : "whitespace-pre-wrap break-all pr-16",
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

      {value && (isScrambling || showCopyButton) && (
        <div
          className={cn(
            "flex items-center gap-1.5 shrink-0",
            !singleLine && "absolute right-2.5 top-2.5",
          )}
        >
          {isScrambling && (
            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
              {statusText}
            </span>
          )}
          {showCopyButton && value && (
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
      )}
    </div>
  );
}
