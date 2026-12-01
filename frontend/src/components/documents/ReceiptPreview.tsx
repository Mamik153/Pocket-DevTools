import { useEffect, useMemo, useState, type RefObject } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { play } from "cuelume";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatCurrencyValue } from "@/lib/billSplitter";
import { calculateReceiptTotals, type ReceiptData } from "@/lib/documentBuilder";
import { generateQrMatrix, renderQrSvgString } from "@/lib/qrAndBarcode";

interface ReceiptPreviewProps {
  data: ReceiptData;
  printAnimKey?: number;
  onReprint?: () => void;
  articleRef?: RefObject<HTMLElement | null>;
}

export function ReceiptPreview({
  data,
  printAnimKey = 0,
  onReprint,
  articleRef,
}: ReceiptPreviewProps) {
  const prefersReducedMotion = useReducedMotion();
  const totals = calculateReceiptTotals(data);
  const isThermal = data.template === "thermal";
  const [isPrintingAnim, setIsPrintingAnim] = useState(false);

  const qrSvg = useMemo(() => {
    if (!data.showVerificationQr) return "";
    try {
      const payload = `RECEIPT:${data.receiptNumber}|MERCHANT:${data.merchantName}|TOTAL:${formatCurrencyValue(totals.grandTotal, data.currency)}`;
      const matrix = generateQrMatrix(payload, "L");
      return renderQrSvgString({
        matrix,
        fgColor: isThermal ? "#111827" : data.accentColor,
        bgColor: "#ffffff",
        margin: 2,
        sizePx: 112,
      });
    } catch {
      return "";
    }
  }, [
    data.showVerificationQr,
    data.receiptNumber,
    data.merchantName,
    data.currency,
    data.accentColor,
    isThermal,
    totals.grandTotal,
  ]);

  useEffect(() => {
    if (prefersReducedMotion || printAnimKey === 0) {
      setIsPrintingAnim(false);
      return;
    }

    setIsPrintingAnim(true);
    const timers: number[] = [];

    // Rhythmic thermal head feed ticks using Cuelume's mech material
    [60, 220, 390, 560, 740].forEach((delayMs) => {
      timers.push(
        window.setTimeout(() => {
          play("type", { theme: "mech", emphasis: "subtle", volume: 0.45 });
        }, delayMs),
      );
    });
    timers.push(
      window.setTimeout(() => {
        play("ready", { theme: "mech", emphasis: "subtle", volume: 0.55 });
        setIsPrintingAnim(false);
      }, 980),
    );

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [printAnimKey, prefersReducedMotion]);

  return (
    <div className="mx-auto w-full max-w-[420px] space-y-0">
      {/* POS Thermal Printer Housing & Exit Slot */}
      <div className="relative z-10 rounded-t-2xl border border-slate-700/80 bg-gradient-to-b from-slate-800 via-slate-900 to-slate-950 px-4 pt-3 pb-2.5 text-white shadow-md">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${
                isPrintingAnim
                  ? "bg-amber-400 animate-pulse shadow-[0_0_8px_rgba(251,191,36,0.9)]"
                  : "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]"
              }`}
            />
            <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-slate-300">
              {isPrintingAnim ? "Feeding thermal paper…" : "POS Thermal Ready"}
            </span>
          </div>
          {onReprint ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={onReprint}
              className="h-7 rounded-full border border-white/15 bg-white/10 px-2.5 text-[11px] text-white hover:bg-white/20 hover:text-white"
            >
              <Printer className="h-3 w-3" />
              Reprint
            </Button>
          ) : null}
        </div>
        {/* Physical paper exit slot */}
        <div className="mt-2.5 h-2.5 w-full rounded-full bg-black/80 shadow-inner ring-1 ring-white/10" />
      </div>

      {/* Receipt Paper emerging from the POS slot */}
      <div className="relative -mt-1.5 overflow-hidden px-2 sm:px-3 pt-0 pb-3">
        <motion.div
          key={printAnimKey}
          initial={
            prefersReducedMotion
              ? false
              : {
                  clipPath: "inset(0 0 100% 0)",
                  y: -28,
                  opacity: 0.92,
                }
          }
          animate={{
            clipPath: "inset(0 0 0% 0)",
            y: 0,
            opacity: 1,
          }}
          transition={{
            duration: prefersReducedMotion ? 0 : 1.0,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="relative"
        >
          <article
            ref={articleRef as RefObject<HTMLElement>}
            className={
              isThermal
                ? "mx-auto max-w-[360px] rounded-t-sm border-x border-t border-slate-200 bg-white px-6 py-7 text-slate-900 shadow-lg font-mono"
                : "mx-auto max-w-md rounded-b-2xl border border-slate-200 bg-white overflow-hidden text-slate-900 shadow-lg"
            }
          >
            {!isThermal && (
              <div className="h-2 w-full" style={{ backgroundColor: data.accentColor }} />
            )}
            <div className={isThermal ? "space-y-4" : "p-6 space-y-5"}>
              {/* Merchant Header */}
              <header className="space-y-1 text-center">
                <h2
                  className={
                    isThermal
                      ? "text-base font-bold uppercase tracking-wider"
                      : "text-lg font-bold tracking-tight"
                  }
                  style={!isThermal ? { color: data.accentColor } : undefined}
                >
                  {data.merchantName || "MERCHANT NAME"}
                </h2>
                {data.merchantSubtitle && (
                  <p className="text-[11px] text-slate-500">{data.merchantSubtitle}</p>
                )}
                {data.merchantAddress && (
                  <p className="text-[11px] text-slate-500">{data.merchantAddress}</p>
                )}
                {data.merchantPhone && (
                  <p className="text-[11px] text-slate-500">{data.merchantPhone}</p>
                )}
              </header>

              <div
                className={
                  isThermal
                    ? "space-y-1 border-t border-dashed border-slate-300 pt-3 text-[11px]"
                    : "space-y-1 rounded-xl bg-slate-50 p-3 text-xs"
                }
              >
                <div className="flex justify-between">
                  <span className="text-slate-500">Receipt #</span>
                  <span className="font-semibold">{data.receiptNumber || "RCP-001"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Date</span>
                  <span>{data.dateTime || "—"}</span>
                </div>
                {data.cashier && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Staff</span>
                    <span>{data.cashier}</span>
                  </div>
                )}
                {data.paymentMethod && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Paid via</span>
                    <span>{data.paymentMethod}</span>
                  </div>
                )}
              </div>

              {/* Items */}
              <div
                className={
                  isThermal
                    ? "space-y-2 border-y border-dashed border-slate-300 py-3 text-xs"
                    : "space-y-2 border-y border-slate-200 py-3 text-xs"
                }
              >
                {data.items.map((item) => (
                  <div key={item.id} className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900">{item.name || "Item"}</p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {item.quantity} × {formatCurrencyValue(item.unitPrice, data.currency)}
                      </p>
                    </div>
                    <span className="shrink-0 font-semibold tabular-nums">
                      {formatCurrencyValue(item.quantity * item.unitPrice, data.currency)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Totals */}
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="tabular-nums">
                    {formatCurrencyValue(totals.subtotal, data.currency)}
                  </span>
                </div>
                {totals.taxAmount > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Tax ({data.taxPercent}%)</span>
                    <span className="tabular-nums">
                      {formatCurrencyValue(totals.taxAmount, data.currency)}
                    </span>
                  </div>
                )}
                {totals.tipAmount > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Tip / Service</span>
                    <span className="tabular-nums">
                      {formatCurrencyValue(totals.tipAmount, data.currency)}
                    </span>
                  </div>
                )}
                <div
                  className={
                    isThermal
                      ? "flex justify-between border-t border-dashed border-slate-400 pt-2 text-sm font-bold"
                      : "flex justify-between border-t border-slate-200 pt-2.5 text-base font-bold"
                  }
                >
                  <span>TOTAL</span>
                  <span
                    className="tabular-nums"
                    style={!isThermal ? { color: data.accentColor } : undefined}
                  >
                    {formatCurrencyValue(totals.grandTotal, data.currency)}
                  </span>
                </div>
              </div>

              {/* Verification QR */}
              {qrSvg && (
                <div className="flex flex-col items-center gap-1.5 pt-2">
                  <div
                    className="h-24 w-24 overflow-hidden rounded-lg border border-slate-100 [&>svg]:h-full [&>svg]:w-full"
                    dangerouslySetInnerHTML={{ __html: qrSvg }}
                  />
                  <span className="text-[10px] uppercase tracking-wider text-slate-400">
                    Digital Receipt Verification
                  </span>
                </div>
              )}

              {data.footerNote && (
                <p className="pt-1 text-center text-[11px] leading-relaxed text-slate-500">
                  {data.footerNote}
                </p>
              )}
            </div>
          </article>

          {/* Serrated thermal tear-off edge */}
          {isThermal && (
            <svg
              aria-hidden="true"
              viewBox="0 0 360 14"
              preserveAspectRatio="none"
              className="mx-auto block h-3.5 w-full max-w-[360px] drop-shadow-sm"
            >
              <polygon
                fill="#ffffff"
                points={Array.from({ length: 37 }, (_, i) => {
                  const x = i * 10;
                  const y = i % 2 === 0 ? 0 : 12;
                  return `${x},${y}`;
                })
                  .concat(["360,0", "0,0"])
                  .join(" ")}
              />
            </svg>
          )}
        </motion.div>
      </div>
    </div>
  );
}
