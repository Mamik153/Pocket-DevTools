import { formatCurrencyValue } from "@/lib/billSplitter";
import { calculateInvoiceTotals, type InvoiceData } from "@/lib/documentBuilder";

export function InvoicePreview({ data }: { data: InvoiceData }) {
  const totals = calculateInvoiceTotals(data);
  const isClassic = data.template === "classic";
  const isBold = data.template === "bold";

  return (
    <article
      className="bg-white text-slate-900 rounded-xl border border-slate-200 shadow-sm overflow-hidden"
      style={{ fontFamily: isClassic ? 'Georgia, "Times New Roman", serif' : '"Space Grotesk", sans-serif' }}
    >
      {/* Header Band */}
      <div
        className="px-6 py-6 sm:px-8"
        style={
          isBold
            ? { backgroundColor: data.accentColor, color: "#ffffff" }
            : { borderTop: `5px solid ${data.accentColor}` }
        }
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            {data.logoDataUrl ? (
              <img
                src={data.logoDataUrl}
                alt="Company logo"
                className="h-12 w-12 rounded-lg object-contain bg-white p-1 border border-slate-200 shrink-0"
              />
            ) : null}
            <div className="min-w-0">
              <h2 className="text-xl font-bold tracking-tight">
                {data.fromName || "Your Business Name"}
              </h2>
              {data.fromEmail && (
                <p className={`text-xs ${isBold ? "text-white/85" : "text-slate-500"}`}>
                  {data.fromEmail}
                </p>
              )}
              {data.fromAddress && (
                <p className={`mt-1 whitespace-pre-line text-xs leading-relaxed ${isBold ? "text-white/85" : "text-slate-600"}`}>
                  {data.fromAddress}
                </p>
              )}
              {data.fromTaxId && (
                <p className={`mt-1 font-mono text-[11px] ${isBold ? "text-white/80" : "text-slate-500"}`}>
                  {data.fromTaxId}
                </p>
              )}
            </div>
          </div>

          <div className="text-left sm:text-right">
            <div className="inline-flex items-center gap-2">
              <span
                className="text-2xl font-bold uppercase tracking-wider"
                style={{ color: isBold ? "#ffffff" : data.accentColor }}
              >
                Invoice
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                  data.status === "Paid"
                    ? "bg-emerald-100 text-emerald-800"
                    : data.status === "Due"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-slate-200 text-slate-700"
                }`}
              >
                {data.status}
              </span>
            </div>
            <p className={`mt-1 font-mono text-xs ${isBold ? "text-white/90" : "text-slate-600"}`}>
              #{data.invoiceNumber || "INV-001"}
            </p>
            <div className={`mt-2 space-y-0.5 text-xs ${isBold ? "text-white/85" : "text-slate-500"}`}>
              <p>Issued: {data.issueDate || "—"}</p>
              <p>Due: {data.dueDate || "—"}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="px-6 py-6 sm:px-8 space-y-6">
        <div className="rounded-lg bg-slate-50 p-4 border border-slate-100">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Bill To</p>
          <p className="mt-1 text-sm font-bold text-slate-900">{data.toName || "Client Name"}</p>
          {data.toEmail && <p className="text-xs text-slate-500">{data.toEmail}</p>}
          {data.toAddress && (
            <p className="mt-1 whitespace-pre-line text-xs text-slate-600 leading-relaxed">
              {data.toAddress}
            </p>
          )}
        </div>

        {/* Line Items Table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr
                className="border-b-2 text-[11px] uppercase tracking-wider text-slate-500"
                style={{ borderColor: data.accentColor }}
              >
                <th className="py-2.5 pr-3 font-semibold">Description</th>
                <th className="py-2.5 px-2 font-semibold text-right w-16">Qty</th>
                <th className="py-2.5 px-2 font-semibold text-right w-24">Rate</th>
                <th className="py-2.5 pl-2 font-semibold text-right w-28">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.items.map((item) => (
                <tr key={item.id}>
                  <td className="py-3 pr-3 text-slate-800 font-medium">
                    {item.description || "Line item"}
                  </td>
                  <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-600">
                    {item.quantity}
                  </td>
                  <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-600">
                    {formatCurrencyValue(item.rate, data.currency)}
                  </td>
                  <td className="py-3 pl-2 text-right font-mono font-semibold tabular-nums text-slate-900">
                    {formatCurrencyValue(item.quantity * item.rate, data.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="flex justify-end">
          <div className="w-full max-w-xs space-y-2 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">
                {formatCurrencyValue(totals.subtotal, data.currency)}
              </span>
            </div>
            {totals.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount ({data.discountPercent}%)</span>
                <span className="font-mono tabular-nums">
                  −{formatCurrencyValue(totals.discountAmount, data.currency)}
                </span>
              </div>
            )}
            {totals.taxAmount > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Tax ({data.taxPercent}%)</span>
                <span className="font-mono tabular-nums">
                  {formatCurrencyValue(totals.taxAmount, data.currency)}
                </span>
              </div>
            )}
            {totals.shipping > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Shipping / Fees</span>
                <span className="font-mono tabular-nums">
                  {formatCurrencyValue(totals.shipping, data.currency)}
                </span>
              </div>
            )}
            <div
              className="flex justify-between border-t-2 pt-2.5 text-sm font-bold"
              style={{ borderColor: data.accentColor }}
            >
              <span>Total</span>
              <span className="font-mono tabular-nums" style={{ color: data.accentColor }}>
                {formatCurrencyValue(totals.grandTotal, data.currency)}
              </span>
            </div>
          </div>
        </div>

        {/* Footer Notes & Payment Details */}
        {(data.paymentDetails || data.notes) && (
          <div className="grid gap-4 border-t border-slate-200 pt-5 text-xs text-slate-600 sm:grid-cols-2">
            {data.paymentDetails && (
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Payment Instructions
                </p>
                <p className="mt-1 whitespace-pre-line leading-relaxed">{data.paymentDetails}</p>
              </div>
            )}
            {data.notes && (
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Notes
                </p>
                <p className="mt-1 whitespace-pre-line leading-relaxed">{data.notes}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
