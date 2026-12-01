import type { CurrencyCode } from "@/lib/billSplitter";

export type DocumentKind = "invoice" | "receipt" | "resume";

export type InvoiceTemplateStyle = "modern" | "classic" | "bold";
export type ReceiptTemplateStyle = "thermal" | "modern";
export type ResumeTemplateStyle = "tech" | "editorial" | "compact";

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  rate: number;
}

export interface InvoiceData {
  template: InvoiceTemplateStyle;
  accentColor: string;
  currency: CurrencyCode;
  status: "Due" | "Paid" | "Draft";
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  logoDataUrl: string;
  fromName: string;
  fromEmail: string;
  fromAddress: string;
  fromTaxId: string;
  toName: string;
  toEmail: string;
  toAddress: string;
  items: InvoiceLineItem[];
  discountPercent: number;
  taxPercent: number;
  shipping: number;
  notes: string;
  paymentDetails: string;
}

export interface InvoiceTotals {
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  taxAmount: number;
  shipping: number;
  grandTotal: number;
}

export interface ReceiptLineItem {
  id: string;
  name: string;
  quantity: number;
  unitPrice: number;
}

export interface ReceiptData {
  template: ReceiptTemplateStyle;
  accentColor: string;
  currency: CurrencyCode;
  merchantName: string;
  merchantSubtitle: string;
  merchantAddress: string;
  merchantPhone: string;
  receiptNumber: string;
  dateTime: string;
  cashier: string;
  paymentMethod: string;
  items: ReceiptLineItem[];
  taxPercent: number;
  tipAmount: number;
  footerNote: string;
  showVerificationQr: boolean;
}

export interface ReceiptTotals {
  subtotal: number;
  taxAmount: number;
  tipAmount: number;
  grandTotal: number;
}

export interface ResumeExperience {
  id: string;
  role: string;
  company: string;
  location: string;
  period: string;
  highlights: string;
}

export interface ResumeEducation {
  id: string;
  degree: string;
  school: string;
  period: string;
  details: string;
}

export interface ResumeProject {
  id: string;
  name: string;
  link: string;
  summary: string;
}

export interface ResumeData {
  template: ResumeTemplateStyle;
  accentColor: string;
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  summary: string;
  skills: string;
  experiences: ResumeExperience[];
  education: ResumeEducation[];
  projects: ResumeProject[];
}

export function calculateInvoiceTotals(invoice: InvoiceData): InvoiceTotals {
  const subtotal = invoice.items.reduce((sum, item) => {
    const qty = Math.max(0, Number.isFinite(item.quantity) ? item.quantity : 0);
    const rate = Math.max(0, Number.isFinite(item.rate) ? item.rate : 0);
    return sum + qty * rate;
  }, 0);

  const discountPct = Math.max(0, Math.min(100, invoice.discountPercent || 0));
  const discountAmount = (subtotal * discountPct) / 100;
  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const taxPct = Math.max(0, invoice.taxPercent || 0);
  const taxAmount = (taxableAmount * taxPct) / 100;
  const shipping = Math.max(0, invoice.shipping || 0);
  const grandTotal = taxableAmount + taxAmount + shipping;

  return {
    subtotal,
    discountAmount,
    taxableAmount,
    taxAmount,
    shipping,
    grandTotal,
  };
}

export function calculateReceiptTotals(receipt: ReceiptData): ReceiptTotals {
  const subtotal = receipt.items.reduce((sum, item) => {
    const qty = Math.max(0, Number.isFinite(item.quantity) ? item.quantity : 0);
    const price = Math.max(0, Number.isFinite(item.unitPrice) ? item.unitPrice : 0);
    return sum + qty * price;
  }, 0);

  const taxPct = Math.max(0, receipt.taxPercent || 0);
  const taxAmount = (subtotal * taxPct) / 100;
  const tipAmount = Math.max(0, receipt.tipAmount || 0);
  const grandTotal = subtotal + taxAmount + tipAmount;

  return {
    subtotal,
    taxAmount,
    tipAmount,
    grandTotal,
  };
}

export function parseSkillTags(skillsText: string): string[] {
  return skillsText
    .split(/[,\n]/)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

export function createSampleInvoice(): InvoiceData {
  const today = new Date().toISOString().slice(0, 10);
  const due = new Date(Date.now() + 14 * 86400 * 1000).toISOString().slice(0, 10);
  return {
    template: "modern",
    accentColor: "#2563eb",
    currency: "USD",
    status: "Due",
    invoiceNumber: "INV-2026-042",
    issueDate: today,
    dueDate: due,
    logoDataUrl: "",
    fromName: "Northstar Product Studio",
    fromEmail: "billing@northstar.studio",
    fromAddress: "548 Market St, Suite 410\nSan Francisco, CA 94104",
    fromTaxId: "TAX-ID: US-94-3829104",
    toName: "Acme Cloud Inc.",
    toEmail: "ap@acmecloud.io",
    toAddress: "210 King St, Floor 4\nSeattle, WA 98104",
    items: [
      { id: "inv-1", description: "Design System & Component Architecture", quantity: 1, rate: 2400 },
      { id: "inv-2", description: "Interactive Mobile Web Sprint (Hours)", quantity: 18, rate: 125 },
      { id: "inv-3", description: "Accessibility & Performance Audit", quantity: 1, rate: 650 },
    ],
    discountPercent: 5,
    taxPercent: 8.5,
    shipping: 0,
    notes: "Thank you for partnering with us! Please reference the invoice number on your transfer.",
    paymentDetails: "ACH / Wire: Routing 021000021 • Account •••• 8842 • Pay within 14 days",
  };
}

export function createSampleReceipt(): ReceiptData {
  return {
    template: "thermal",
    accentColor: "#0f172a",
    currency: "USD",
    merchantName: "DAYBREAK ROASTERS",
    merchantSubtitle: "Specialty Coffee & Bakery",
    merchantAddress: "412 Valencia St, San Francisco, CA",
    merchantPhone: "(415) 555-0194",
    receiptNumber: "RCP-80491",
    dateTime: new Date().toLocaleString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }),
    cashier: "Maya R.",
    paymentMethod: "Apple Pay • Visa •••• 4242",
    items: [
      { id: "rc-1", name: "Oat Flat White (12oz)", quantity: 2, unitPrice: 5.75 },
      { id: "rc-2", name: "Cardamom Morning Bun", quantity: 1, unitPrice: 4.95 },
      { id: "rc-3", name: "Single Origin Beans (250g)", quantity: 1, unitPrice: 18.5 },
    ],
    taxPercent: 8.625,
    tipAmount: 4.5,
    footerNote: "Thank you for visiting Daybreak! Bring your cup next time for $0.50 off.",
    showVerificationQr: true,
  };
}

export function createSampleResume(): ResumeData {
  return {
    template: "tech",
    accentColor: "#2563eb",
    fullName: "Elena Vance",
    headline: "Senior Frontend & Design Systems Engineer",
    email: "elena.vance@example.com",
    phone: "+1 (415) 555-0148",
    location: "San Francisco, CA",
    website: "github.com/elenavance",
    summary:
      "Product-minded frontend engineer with 7+ years crafting responsive web apps, accessible component libraries, and sub-100ms client-side media and PDF workflows.",
    skills:
      "TypeScript, React, Next.js, Tailwind CSS, Framer Motion, WebAssembly, Accessibility (WCAG AA), Design Systems, Node.js, Vitest",
    experiences: [
      {
        id: "exp-1",
        role: "Staff Frontend Engineer",
        company: "Lumen Works",
        location: "San Francisco, CA",
        period: "2023 – Present",
        highlights:
          "Led architecture of an offline-capable document editor serving 420k monthly active users.\nCut bundle size by 38% and improved Core Web Vitals LCP from 2.8s to 1.1s.\nBuilt shared accessible UI kit adopted across 6 product teams.",
      },
      {
        id: "exp-2",
        role: "Senior UI Engineer",
        company: "CanvasFlow",
        location: "Remote",
        period: "2020 – 2023",
        highlights:
          "Engineered real-time canvas inspector and keyboard-first command palette.\nIncreased mobile checkout completion by 19% through adaptive bottom-sheet UX.",
      },
    ],
    education: [
      {
        id: "edu-1",
        degree: "B.S. in Computer Science",
        school: "University of Washington",
        period: "2015 – 2019",
        details: "Focus in Human-Computer Interaction • Magna Cum Laude",
      },
    ],
    projects: [
      {
        id: "proj-1",
        name: "Pocket Media Studio",
        link: "pocketdevtools.app",
        summary: "Browser-native WASM audio/video trimmer and real-time waveform scrubber.",
      },
    ],
  };
}

export const DOCUMENT_PRINT_STYLES = `
  @page { margin: 12mm; size: auto; }
  html, body { margin: 0; padding: 0; background: #fff !important; }
  body {
    color: #0f172a;
    font-family: "Space Grotesk", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .doc-print-shell {
    width: 100%;
    max-width: 820px;
    margin: 0 auto;
    box-shadow: none !important;
    border: none !important;
    border-radius: 0 !important;
  }
  .doc-print-thermal {
    max-width: 360px !important;
    margin: 0 auto;
  }
  @media print {
    .doc-print-shell { padding: 0 !important; }
    tr, .break-avoid { break-inside: avoid; }
  }
`;

export async function printDocumentNode(
  node: HTMLElement,
  title: string,
  isThermal = false,
): Promise<void> {
  if (typeof window === "undefined") return;

  const printWindow = window.open("", "_blank", "width=1100,height=900");
  if (!printWindow) {
    throw new Error(
      "Your browser blocked the print window. Allow pop-ups for this site and try again.",
    );
  }

  const styles = Array.from(
    document.querySelectorAll<HTMLLinkElement | HTMLStyleElement>(
      'link[rel="stylesheet"], style',
    ),
  )
    .map((styleNode) => styleNode.outerHTML)
    .join("\n");

  const fontHref =
    "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600&family=Space+Grotesk:wght@400;500;600;700&display=swap";

  printWindow.document.open();
  printWindow.document.write(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <base href="${document.baseURI}" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title.replace(/</g, "&lt;")}</title>
    <link rel="stylesheet" href="${fontHref}" />
    ${styles}
    <style>${DOCUMENT_PRINT_STYLES}</style>
  </head>
  <body>
    <main class="doc-print-shell ${isThermal ? "doc-print-thermal" : ""}">
      ${node.outerHTML}
    </main>
  </body>
</html>`);
  printWindow.document.close();

  printWindow.addEventListener("afterprint", () => printWindow.close(), { once: true });

  if (printWindow.document.readyState !== "complete") {
    await new Promise<void>((resolve) => {
      printWindow.addEventListener("load", () => resolve(), { once: true });
    });
  }

  if ("fonts" in printWindow.document) {
    await printWindow.document.fonts.ready;
  }

  await Promise.all(
    Array.from(printWindow.document.images).map((img) => {
      if (img.complete) return Promise.resolve();
      return new Promise<void>((resolve) => {
        img.addEventListener("load", () => resolve(), { once: true });
        img.addEventListener("error", () => resolve(), { once: true });
      });
    }),
  );

  printWindow.focus();
  printWindow.print();
}
