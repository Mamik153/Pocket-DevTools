import { trackToolOpened, trackToolUsed } from "@/lib/analytics";
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { play } from "cuelume";
import {
  Eye,
  FileText,
  ImagePlus,
  Loader2,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { InvoicePreview } from "@/components/documents/InvoicePreview";
import { ReceiptPreview } from "@/components/documents/ReceiptPreview";
import { ResumePreview } from "@/components/documents/ResumePreview";
import { ToolPageLayout } from "@/components/layout/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { isMobileViewport, MobileFullScreenDrawer } from "@/components/ui/mobile-drawer";
import { ToolIcon } from "@/components/home/ToolIcon";
import { MobileOptionList, type MobileOptionItem } from "@/components/ui/mobile-option-list";
import { NumberInput } from "@/components/ui/number-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { CURRENCIES, type CurrencyCode } from "@/lib/billSplitter";
import {
  createSampleInvoice,
  createSampleReceipt,
  createSampleResume,
  printDocumentNode,
  type DocumentKind,
  type InvoiceData,
  type InvoiceTemplateStyle,
  type ReceiptData,
  type ReceiptTemplateStyle,
  type ResumeData,
  type ResumeTemplateStyle,
} from "@/lib/documentBuilder";
import { cn } from "@/lib/utils";

const DRAFT_STORAGE_KEY = "pocket-devtools:doc-builder:v1";
const ACCENT_SWATCHES = ["#2563eb", "#0f172a", "#7c3aed", "#059669", "#e11d48", "#d97706"];

const DOC_OPTIONS: readonly MobileOptionItem<DocumentKind>[] = [
  {
    id: "invoice",
    title: "Invoice Builder",
    description: "Create branded client invoices with line items, discounts, taxes, and payment info.",
    badge: "Business",
    shortTitle: "Invoice",
    icon: "invoice",
  },
  {
    id: "receipt",
    title: "POS Receipt Builder",
    description: "Design thermal POS or modern digital receipts with live print-out & verification QR.",
    badge: "Thermal",
    shortTitle: "Receipt",
    icon: "receipt",
  },
  {
    id: "resume",
    title: "Resume Builder",
    description: "Fill out clean ATS-friendly resume templates for experience, skills, and education.",
    badge: "ATS Ready",
    shortTitle: "Resume",
    icon: "resume",
  },
];

interface StoredDrafts {
  invoice?: InvoiceData;
  receipt?: ReceiptData;
  resume?: ResumeData;
}

function loadDrafts(): StoredDrafts {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredDrafts) : {};
  } catch {
    return {};
  }
}

export function DocumentBuilderPage() {
  const prefersReducedMotion = useReducedMotion();
  const [kind, setKind] = useState<DocumentKind>("invoice");
  const [mobileOpenKind, setMobileOpenKind] = useState<DocumentKind | null>(null);
  const [receiptAnimKey, setReceiptAnimKey] = useState(0);
  const initialDrafts = useState<StoredDrafts>(() => loadDrafts())[0];

  const [invoice, setInvoice] = useState<InvoiceData>(
    () => initialDrafts.invoice ?? createSampleInvoice(),
  );
  const [receipt, setReceipt] = useState<ReceiptData>(
    () => initialDrafts.receipt ?? createSampleReceipt(),
  );
  const [resume, setResume] = useState<ResumeData>(
    () => initialDrafts.resume ?? createSampleResume(),
  );

  const [isMobilePreviewOpen, setIsMobilePreviewOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const desktopPreviewRef = useRef<HTMLDivElement>(null);
  const desktopReceiptArticleRef = useRef<HTMLElement>(null);
  const mobilePreviewRef = useRef<HTMLDivElement>(null);
  const mobileReceiptArticleRef = useRef<HTMLElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({ invoice, receipt, resume }),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [invoice, receipt, resume]);

  const effectiveKind = mobileOpenKind ?? kind;

  const activeAccent =
    effectiveKind === "invoice"
      ? invoice.accentColor
      : effectiveKind === "receipt"
        ? receipt.accentColor
        : resume.accentColor;

  const setActiveAccent = (color: string) => {
    if (effectiveKind === "invoice") setInvoice((prev) => ({ ...prev, accentColor: color }));
    else if (effectiveKind === "receipt") setReceipt((prev) => ({ ...prev, accentColor: color }));
    else setResume((prev) => ({ ...prev, accentColor: color }));
    play("select", { theme: "bubble", emphasis: "subtle" });
  };

  const resetActiveTemplate = () => {
    if (effectiveKind === "invoice") setInvoice(createSampleInvoice());
    else if (effectiveKind === "receipt") setReceipt(createSampleReceipt());
    else setResume(createSampleResume());
    play("close", { emphasis: "subtle" });
  };

  const handleDesktopKindChange = (next: DocumentKind) => {
    if (next !== kind) trackToolOpened(`document-${next}`);
    setKind(next);
    if (next === "receipt") {
      setReceiptAnimKey((k) => k + 1);
    }
  };

  const handleLogoUpload = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setInvoice((prev) => ({ ...prev, logoDataUrl: reader.result as string }));
        play("success", { emphasis: "subtle" });
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePrintPdf = async () => {
    const isMobile = isMobileViewport();
    let node: HTMLElement | null = null;
    if (effectiveKind === "receipt") {
      node =
        isMobile && isMobilePreviewOpen
          ? mobileReceiptArticleRef.current
          : desktopReceiptArticleRef.current ?? mobileReceiptArticleRef.current;
    } else {
      node =
        isMobile && isMobilePreviewOpen && mobilePreviewRef.current
          ? mobilePreviewRef.current
          : desktopPreviewRef.current ?? mobilePreviewRef.current;
    }
    if (!node) return;

    setExportError(null);
    trackToolUsed(`document-${effectiveKind}`);
    setIsExporting(true);
    play("loading", { emphasis: "subtle" });

    const docTitle =
      effectiveKind === "invoice"
        ? `Invoice ${invoice.invoiceNumber}`
        : effectiveKind === "receipt"
          ? `Receipt ${receipt.receiptNumber}`
          : `${resume.fullName || "Resume"} - Resume`;

    try {
      await printDocumentNode(
        node,
        docTitle,
        effectiveKind === "receipt" && receipt.template === "thermal",
      );
      play("success", { emphasis: "subtle" });
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "Unable to open print preview.");
      play("error");
    } finally {
      setIsExporting(false);
    }
  };

  const openMobilePreview = () => {
    setIsMobilePreviewOpen(true);
    if (effectiveKind === "receipt") {
      setReceiptAnimKey((k) => k + 1);
    } else {
      play("open", { emphasis: "subtle" });
    }
  };

  const renderPreview = (targetKind: DocumentKind, isMobileDrawer: boolean) => {
    if (targetKind === "invoice") return <InvoicePreview data={invoice} />;
    if (targetKind === "receipt") {
      return (
        <ReceiptPreview
          data={receipt}
          printAnimKey={receiptAnimKey}
          onReprint={() => setReceiptAnimKey((k) => k + 1)}
          articleRef={isMobileDrawer ? mobileReceiptArticleRef : desktopReceiptArticleRef}
        />
      );
    }
    return <ResumePreview data={resume} />;
  };

  const renderFormEditor = (targetKind: DocumentKind) => (
    <div className="space-y-4" onChangeCapture={() => trackToolUsed(`document-${targetKind}`)}>
      {/* Template Style & Accent Card */}
      <Card className="border-border/80 bg-card/90 shadow-sm">
        <CardHeader className="pb-3 flex-row items-center justify-between gap-2">
          <CardTitle className="text-sm font-semibold">Template &amp; Accent</CardTitle>
          <Button type="button" variant="ghost" size="sm" onClick={resetActiveTemplate} className="h-8 rounded-full text-xs">
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Sample
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Style</label>
              {targetKind === "invoice" && (
                <Select
                  value={invoice.template}
                  onValueChange={(v) =>
                    setInvoice((p) => ({ ...p, template: v as InvoiceTemplateStyle }))
                  }
                >
                  <SelectTrigger aria-label="Invoice template style" className="h-9 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="modern">Modern Minimal</SelectItem>
                    <SelectItem value="classic">Classic Serif</SelectItem>
                    <SelectItem value="bold">Bold Header</SelectItem>
                  </SelectContent>
                </Select>
              )}
              {targetKind === "receipt" && (
                <Select
                  value={receipt.template}
                  onValueChange={(v) => {
                    setReceipt((p) => ({ ...p, template: v as ReceiptTemplateStyle }));
                    setReceiptAnimKey((k) => k + 1);
                  }}
                >
                  <SelectTrigger aria-label="Receipt template style" className="h-9 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="thermal">Thermal POS</SelectItem>
                    <SelectItem value="modern">Modern Digital</SelectItem>
                  </SelectContent>
                </Select>
              )}
              {targetKind === "resume" && (
                <Select
                  value={resume.template}
                  onValueChange={(v) =>
                    setResume((p) => ({ ...p, template: v as ResumeTemplateStyle }))
                  }
                >
                  <SelectTrigger aria-label="Resume template style" className="h-9 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="tech">Clean Tech</SelectItem>
                    <SelectItem value="editorial">Editorial Serif</SelectItem>
                    <SelectItem value="compact">Compact Two-Column</SelectItem>
                  </SelectContent>
                </Select>
              )}
            </div>

            {targetKind !== "resume" && (
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Currency</label>
                <Select
                  value={targetKind === "invoice" ? invoice.currency : receipt.currency}
                  onValueChange={(v) => {
                    const code = v as CurrencyCode;
                    if (targetKind === "invoice") setInvoice((p) => ({ ...p, currency: code }));
                    else setReceipt((p) => ({ ...p, currency: code }));
                  }}
                >
                  <SelectTrigger aria-label="Document currency" className="h-9 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.values(CURRENCIES).map((c) => (
                      <SelectItem key={c.code} value={c.code}>
                        {c.code} ({c.symbol})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="mr-1 text-xs font-medium text-muted-foreground">Accent:</span>
            {ACCENT_SWATCHES.map((swatch) => (
              <button
                key={swatch}
                type="button"
                aria-label={`Select accent color ${swatch}`}
                onClick={() => setActiveAccent(swatch)}
                className={cn(
                  "h-6 w-6 rounded-full border transition-transform active:scale-90",
                  activeAccent === swatch
                    ? "scale-110 ring-2 ring-primary ring-offset-2"
                    : "border-black/15",
                )}
                style={{ backgroundColor: swatch }}
              />
            ))}
            <input
              type="color"
              aria-label="Custom accent color"
              value={activeAccent}
              onChange={(e) => setActiveAccent(e.target.value)}
              className="h-6 w-7 cursor-pointer rounded border border-border bg-transparent p-0"
            />
          </div>
        </CardContent>
      </Card>

      {/* INVOICE FORM */}
      {targetKind === "invoice" && (
        <div className="space-y-4">
          <Card className="border-border/80 bg-card/90 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">Invoice Metadata &amp; Logo</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <Input
                  value={invoice.invoiceNumber}
                  onChange={(e) => setInvoice((p) => ({ ...p, invoiceNumber: e.target.value }))}
                  placeholder="INV-2026-001"
                  aria-label="Invoice number"
                  className="h-10 rounded-xl font-mono text-base md:text-sm"
                />
                <Select
                  value={invoice.status}
                  onValueChange={(v) =>
                    setInvoice((p) => ({ ...p, status: v as InvoiceData["status"] }))
                  }
                >
                  <SelectTrigger aria-label="Invoice status" className="h-10 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Due">Due</SelectItem>
                    <SelectItem value="Paid">Paid</SelectItem>
                    <SelectItem value="Draft">Draft</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  type="date"
                  value={invoice.issueDate}
                  onChange={(e) => setInvoice((p) => ({ ...p, issueDate: e.target.value }))}
                  aria-label="Issue date"
                  className="h-10 rounded-xl text-base md:text-sm"
                />
                <Input
                  type="date"
                  value={invoice.dueDate}
                  onChange={(e) => setInvoice((p) => ({ ...p, dueDate: e.target.value }))}
                  aria-label="Due date"
                  className="h-10 rounded-xl text-base md:text-sm"
                />
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => logoInputRef.current?.click()}
                  className="rounded-xl"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  {invoice.logoDataUrl ? "Change Logo" : "Add Logo"}
                </Button>
                {invoice.logoDataUrl && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setInvoice((p) => ({ ...p, logoDataUrl: "" }))}
                  >
                    Remove Logo
                  </Button>
                )}
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => handleLogoUpload(e.target.files?.[0])}
                />
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/80 bg-card/90 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">From &amp; Bill To</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-muted-foreground">Sender</p>
                <Input
                  value={invoice.fromName}
                  onChange={(e) => setInvoice((p) => ({ ...p, fromName: e.target.value }))}
                  placeholder="Business or your name"
                  className="h-9 rounded-xl text-base md:text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    value={invoice.fromEmail}
                    onChange={(e) => setInvoice((p) => ({ ...p, fromEmail: e.target.value }))}
                    placeholder="Email"
                    className="h-9 rounded-xl text-base md:text-sm"
                  />
                  <Input
                    value={invoice.fromTaxId}
                    onChange={(e) => setInvoice((p) => ({ ...p, fromTaxId: e.target.value }))}
                    placeholder="Tax / GST ID"
                    className="h-9 rounded-xl text-base md:text-sm"
                  />
                </div>
                <Textarea
                  value={invoice.fromAddress}
                  onChange={(e) => setInvoice((p) => ({ ...p, fromAddress: e.target.value }))}
                  style={{ height: "5rem" }}
                  placeholder="Business address"
                  className="rounded-xl text-base md:text-sm"
                />
              </div>

              <div className="space-y-2 border-t border-border/60 pt-3">
                <p className="text-xs font-semibold text-muted-foreground">Client (Bill To)</p>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    value={invoice.toName}
                    onChange={(e) => setInvoice((p) => ({ ...p, toName: e.target.value }))}
                    placeholder="Client name"
                    className="h-9 rounded-xl text-base md:text-sm"
                  />
                  <Input
                    value={invoice.toEmail}
                    onChange={(e) => setInvoice((p) => ({ ...p, toEmail: e.target.value }))}
                    placeholder="Client email"
                    className="h-9 rounded-xl text-base md:text-sm"
                  />
                </div>
                <Textarea
                  value={invoice.toAddress}
                  onChange={(e) => setInvoice((p) => ({ ...p, toAddress: e.target.value }))}
                  style={{ height: "5rem" }}
                  placeholder="Client address"
                  className="rounded-xl text-base md:text-sm"
                />
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/80 bg-card/90 shadow-sm">
            <CardHeader className="flex-row items-center justify-between pb-3">
              <CardTitle className="text-sm font-semibold">Line Items &amp; Taxes</CardTitle>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setInvoice((p) => ({
                    ...p,
                    items: [
                      ...p.items,
                      {
                        id: `inv-${Date.now()}`,
                        description: "New service",
                        quantity: 1,
                        rate: 100,
                      },
                    ],
                  }));
                  play("tap", { theme: "bubble" });
                }}
                className="rounded-full"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {invoice.items.map((item) => (
                <div
                  key={item.id}
                  className="grid gap-2 rounded-xl border border-border/70 bg-secondary/20 p-2.5 sm:grid-cols-[1fr_68px_90px_auto]"
                >
                  <Input
                    value={item.description}
                    onChange={(e) =>
                      setInvoice((p) => ({
                        ...p,
                        items: p.items.map((row) =>
                          row.id === item.id ? { ...row, description: e.target.value } : row,
                        ),
                      }))
                    }
                    placeholder="Description"
                    className="h-9 rounded-lg bg-background text-base md:text-sm"
                  />
                  <NumberInput
                    min={0}
                    value={item.quantity}
                    onValueChange={(val) =>
                      setInvoice((p) => ({
                        ...p,
                        items: p.items.map((row) =>
                          row.id === item.id ? { ...row, quantity: val } : row,
                        ),
                      }))
                    }
                    aria-label="Qty"
                    className="h-9 rounded-lg bg-background font-mono text-base md:text-sm"
                  />
                  <NumberInput
                    min={0}
                    value={item.rate}
                    onValueChange={(val) =>
                      setInvoice((p) => ({
                        ...p,
                        items: p.items.map((row) =>
                          row.id === item.id ? { ...row, rate: val } : row,
                        ),
                      }))
                    }
                    aria-label="Rate"
                    className="h-9 rounded-lg bg-background font-mono text-base md:text-sm"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Remove line item"
                    onClick={() => {
                      setInvoice((p) => ({
                        ...p,
                        items: p.items.filter((row) => row.id !== item.id),
                      }));
                      play("close", { emphasis: "subtle" });
                    }}
                    className="h-9 w-9 text-muted-foreground hover:text-rose-600 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}

              <div className="grid grid-cols-3 gap-2 pt-2">
                <label className="space-y-1 text-[11px] font-medium">
                  Discount %
                  <NumberInput
                    min={0}
                    max={100}
                    value={invoice.discountPercent}
                    onValueChange={(val) =>
                      setInvoice((p) => ({ ...p, discountPercent: val }))
                    }
                    className="h-9 rounded-xl font-mono text-base md:text-sm"
                  />
                </label>
                <label className="space-y-1 text-[11px] font-medium">
                  Tax %
                  <NumberInput
                    min={0}
                    value={invoice.taxPercent}
                    onValueChange={(val) =>
                      setInvoice((p) => ({ ...p, taxPercent: val }))
                    }
                    className="h-9 rounded-xl font-mono text-base md:text-sm"
                  />
                </label>
                <label className="space-y-1 text-[11px] font-medium">
                  Shipping
                  <NumberInput
                    min={0}
                    value={invoice.shipping}
                    onValueChange={(val) =>
                      setInvoice((p) => ({ ...p, shipping: val }))
                    }
                    className="h-9 rounded-xl font-mono text-base md:text-sm"
                  />
                </label>
              </div>

              <Textarea
                value={invoice.paymentDetails}
                onChange={(e) => setInvoice((p) => ({ ...p, paymentDetails: e.target.value }))}
                style={{ height: "5rem" }}
                placeholder="Payment instructions (ACH, wire, UPI...)"
                className="rounded-xl text-base md:text-sm"
              />
              <Textarea
                value={invoice.notes}
                onChange={(e) => setInvoice((p) => ({ ...p, notes: e.target.value }))}
                style={{ height: "5rem" }}
                placeholder="Footer note"
                className="rounded-xl text-base md:text-sm"
              />
            </CardContent>
          </Card>
        </div>
      )}

      {/* RECEIPT FORM */}
      {targetKind === "receipt" && (
        <div className="space-y-4">
          <Card className="border-border/80 bg-card/90 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">Merchant &amp; Transaction</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              <Input
                value={receipt.merchantName}
                onChange={(e) => setReceipt((p) => ({ ...p, merchantName: e.target.value }))}
                placeholder="Merchant Name"
                className="h-9 rounded-xl text-base md:text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <Input
                  value={receipt.merchantSubtitle}
                  onChange={(e) => setReceipt((p) => ({ ...p, merchantSubtitle: e.target.value }))}
                  placeholder="Subtitle / Tagline"
                  className="h-9 rounded-xl text-base md:text-sm"
                />
                <Input
                  value={receipt.merchantPhone}
                  onChange={(e) => setReceipt((p) => ({ ...p, merchantPhone: e.target.value }))}
                  placeholder="Phone"
                  className="h-9 rounded-xl text-base md:text-sm"
                />
              </div>
              <Input
                value={receipt.merchantAddress}
                onChange={(e) => setReceipt((p) => ({ ...p, merchantAddress: e.target.value }))}
                placeholder="Address"
                className="h-9 rounded-xl text-base md:text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <Input
                  value={receipt.receiptNumber}
                  onChange={(e) => setReceipt((p) => ({ ...p, receiptNumber: e.target.value }))}
                  placeholder="Receipt #"
                  className="h-9 rounded-xl font-mono text-base md:text-sm"
                />
                <Input
                  value={receipt.dateTime}
                  onChange={(e) => setReceipt((p) => ({ ...p, dateTime: e.target.value }))}
                  placeholder="Date & Time"
                  className="h-9 rounded-xl text-base md:text-sm"
                />
                <Input
                  value={receipt.cashier}
                  onChange={(e) => setReceipt((p) => ({ ...p, cashier: e.target.value }))}
                  placeholder="Cashier / Ref"
                  className="h-9 rounded-xl text-base md:text-sm"
                />
                <Input
                  value={receipt.paymentMethod}
                  onChange={(e) => setReceipt((p) => ({ ...p, paymentMethod: e.target.value }))}
                  placeholder="Payment method"
                  className="h-9 rounded-xl text-base md:text-sm"
                />
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/80 bg-card/90 shadow-sm">
            <CardHeader className="flex-row items-center justify-between pb-3">
              <CardTitle className="text-sm font-semibold">Items, Tax &amp; Tip</CardTitle>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setReceipt((p) => ({
                    ...p,
                    items: [
                      ...p.items,
                      { id: `rc-${Date.now()}`, name: "New item", quantity: 1, unitPrice: 10 },
                    ],
                  }));
                  play("tap", { theme: "bubble" });
                }}
                className="rounded-full"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {receipt.items.map((item) => (
                <div
                  key={item.id}
                  className="grid gap-2 rounded-xl border border-border/70 bg-secondary/20 p-2.5 sm:grid-cols-[1fr_64px_86px_auto]"
                >
                  <Input
                    value={item.name}
                    onChange={(e) =>
                      setReceipt((p) => ({
                        ...p,
                        items: p.items.map((r) => (r.id === item.id ? { ...r, name: e.target.value } : r)),
                      }))
                    }
                    className="h-9 rounded-lg bg-background text-base md:text-sm"
                  />
                  <NumberInput
                    min={0}
                    value={item.quantity}
                    onValueChange={(val) =>
                      setReceipt((p) => ({
                        ...p,
                        items: p.items.map((r) =>
                          r.id === item.id ? { ...r, quantity: val } : r,
                        ),
                      }))
                    }
                    aria-label="Receipt quantity"
                    className="h-9 rounded-lg bg-background font-mono text-base md:text-sm"
                  />
                  <NumberInput
                    min={0}
                    value={item.unitPrice}
                    onValueChange={(val) =>
                      setReceipt((p) => ({
                        ...p,
                        items: p.items.map((r) =>
                          r.id === item.id ? { ...r, unitPrice: val } : r,
                        ),
                      }))
                    }
                    aria-label="Receipt unit price"
                    className="h-9 rounded-lg bg-background font-mono text-base md:text-sm"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Remove receipt item"
                    onClick={() => {
                      setReceipt((p) => ({
                        ...p,
                        items: p.items.filter((r) => r.id !== item.id),
                      }));
                      play("close", { emphasis: "subtle" });
                    }}
                    className="h-9 w-9 text-muted-foreground hover:text-rose-600 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}

              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1 text-[11px] font-medium">
                  Tax %
                  <NumberInput
                    min={0}
                    value={receipt.taxPercent}
                    onValueChange={(val) =>
                      setReceipt((p) => ({ ...p, taxPercent: val }))
                    }
                    className="h-9 rounded-xl font-mono text-base md:text-sm"
                  />
                </label>
                <label className="space-y-1 text-[11px] font-medium">
                  Tip / Service
                  <NumberInput
                    min={0}
                    value={receipt.tipAmount}
                    onValueChange={(val) =>
                      setReceipt((p) => ({ ...p, tipAmount: val }))
                    }
                    className="h-9 rounded-xl font-mono text-base md:text-sm"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-border/70 bg-secondary/20 px-3 py-2">
                <label htmlFor={`receipt-qr-${targetKind}`} className="cursor-pointer text-xs font-medium">
                  Include scannable verification QR
                </label>
                <Switch
                  id={`receipt-qr-${targetKind}`}
                  checked={receipt.showVerificationQr}
                  onCheckedChange={(checked) =>
                    setReceipt((p) => ({ ...p, showVerificationQr: checked }))
                  }
                />
              </div>

              <Textarea
                value={receipt.footerNote}
                onChange={(e) => setReceipt((p) => ({ ...p, footerNote: e.target.value }))}
                style={{ height: "5rem" }}
                placeholder="Thank you note"
                className="rounded-xl text-base md:text-sm"
              />
            </CardContent>
          </Card>
        </div>
      )}

      {/* RESUME FORM */}
      {targetKind === "resume" && (
        <div className="space-y-4">
          <Card className="border-border/80 bg-card/90 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">Profile &amp; Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <Input
                  value={resume.fullName}
                  onChange={(e) => setResume((p) => ({ ...p, fullName: e.target.value }))}
                  placeholder="Full Name"
                  className="h-9 rounded-xl text-base md:text-sm"
                />
                <Input
                  value={resume.headline}
                  onChange={(e) => setResume((p) => ({ ...p, headline: e.target.value }))}
                  placeholder="Title / Role"
                  className="h-9 rounded-xl text-base md:text-sm"
                />
                <Input
                  value={resume.email}
                  onChange={(e) => setResume((p) => ({ ...p, email: e.target.value }))}
                  placeholder="Email"
                  className="h-9 rounded-xl text-base md:text-sm"
                />
                <Input
                  value={resume.phone}
                  onChange={(e) => setResume((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="Phone"
                  className="h-9 rounded-xl text-base md:text-sm"
                />
                <Input
                  value={resume.location}
                  onChange={(e) => setResume((p) => ({ ...p, location: e.target.value }))}
                  placeholder="City, Country"
                  className="h-9 rounded-xl text-base md:text-sm"
                />
                <Input
                  value={resume.website}
                  onChange={(e) => setResume((p) => ({ ...p, website: e.target.value }))}
                  placeholder="GitHub / Portfolio"
                  className="h-9 rounded-xl text-base md:text-sm"
                />
              </div>
              <Textarea
                value={resume.summary}
                onChange={(e) => setResume((p) => ({ ...p, summary: e.target.value }))}
                style={{ height: "6rem" }}
                placeholder="Brief professional summary..."
                className="rounded-xl text-base md:text-sm"
              />
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-muted-foreground">
                  Skills (comma-separated)
                </label>
                <Textarea
                  value={resume.skills}
                  onChange={(e) => setResume((p) => ({ ...p, skills: e.target.value }))}
                  style={{ height: "5rem" }}
                  className="rounded-xl text-base md:text-sm"
                />
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/80 bg-card/90 shadow-sm">
            <CardHeader className="flex-row items-center justify-between pb-3">
              <CardTitle className="text-sm font-semibold">Experience</CardTitle>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setResume((p) => ({
                    ...p,
                    experiences: [
                      ...p.experiences,
                      {
                        id: `exp-${Date.now()}`,
                        role: "Software Engineer",
                        company: "Company",
                        location: "Remote",
                        period: "2024 – Present",
                        highlights: "Shipped key product improvements.",
                      },
                    ],
                  }));
                  play("tap", { theme: "bubble" });
                }}
                className="rounded-full"
              >
                <Plus className="h-3.5 w-3.5" /> Add Role
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {resume.experiences.map((exp) => (
                <div
                  key={exp.id}
                  className="space-y-2 rounded-xl border border-border/70 bg-secondary/20 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Input
                      value={exp.role}
                      onChange={(e) =>
                        setResume((p) => ({
                          ...p,
                          experiences: p.experiences.map((row) =>
                            row.id === exp.id ? { ...row, role: e.target.value } : row,
                          ),
                        }))
                      }
                      placeholder="Job title"
                      className="h-9 rounded-lg bg-background text-base md:text-sm"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Remove experience"
                      onClick={() => {
                        setResume((p) => ({
                          ...p,
                          experiences: p.experiences.filter((row) => row.id !== exp.id),
                        }));
                        play("close", { emphasis: "subtle" });
                      }}
                      className="h-9 w-9 text-muted-foreground hover:text-rose-600 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <Input
                      value={exp.company}
                      onChange={(e) =>
                        setResume((p) => ({
                          ...p,
                          experiences: p.experiences.map((row) =>
                            row.id === exp.id ? { ...row, company: e.target.value } : row,
                          ),
                        }))
                      }
                      placeholder="Company"
                      className="h-8 rounded-lg bg-background text-xs"
                    />
                    <Input
                      value={exp.location}
                      onChange={(e) =>
                        setResume((p) => ({
                          ...p,
                          experiences: p.experiences.map((row) =>
                            row.id === exp.id ? { ...row, location: e.target.value } : row,
                          ),
                        }))
                      }
                      placeholder="Location"
                      className="h-8 rounded-lg bg-background text-xs"
                    />
                    <Input
                      value={exp.period}
                      onChange={(e) =>
                        setResume((p) => ({
                          ...p,
                          experiences: p.experiences.map((row) =>
                            row.id === exp.id ? { ...row, period: e.target.value } : row,
                          ),
                        }))
                      }
                      placeholder="Period"
                      className="h-8 rounded-lg bg-background text-xs"
                    />
                  </div>
                  <Textarea
                    value={exp.highlights}
                    onChange={(e) =>
                      setResume((p) => ({
                        ...p,
                        experiences: p.experiences.map((row) =>
                          row.id === exp.id ? { ...row, highlights: e.target.value } : row,
                        ),
                      }))
                    }
                    style={{ height: "6rem" }}
                    placeholder="One bullet per line..."
                    className="rounded-lg bg-background text-xs"
                  />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="border-border/80 bg-card/90 shadow-sm">
            <CardHeader className="flex-row items-center justify-between pb-3">
              <CardTitle className="text-sm font-semibold">Education &amp; Projects</CardTitle>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setResume((p) => ({
                    ...p,
                    education: [
                      ...p.education,
                      {
                        id: `edu-${Date.now()}`,
                        degree: "Degree",
                        school: "University",
                        period: "2020 – 2024",
                        details: "",
                      },
                    ],
                  }));
                  play("tap", { theme: "bubble" });
                }}
                className="rounded-full"
              >
                <Plus className="h-3.5 w-3.5" /> Add Edu
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {resume.education.map((edu) => (
                <div
                  key={edu.id}
                  className="space-y-2 rounded-xl border border-border/70 bg-secondary/20 p-2.5"
                >
                  <div className="flex items-center gap-2">
                    <Input
                      value={edu.degree}
                      onChange={(e) =>
                        setResume((p) => ({
                          ...p,
                          education: p.education.map((r) =>
                            r.id === edu.id ? { ...r, degree: e.target.value } : r,
                          ),
                        }))
                      }
                      placeholder="Degree"
                      className="h-8 rounded-lg bg-background text-xs"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Remove education"
                      onClick={() =>
                        setResume((p) => ({
                          ...p,
                          education: p.education.filter((r) => r.id !== edu.id),
                        }))
                      }
                      className="h-8 w-8 text-muted-foreground hover:text-rose-600 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      value={edu.school}
                      onChange={(e) =>
                        setResume((p) => ({
                          ...p,
                          education: p.education.map((r) =>
                            r.id === edu.id ? { ...r, school: e.target.value } : r,
                          ),
                        }))
                      }
                      placeholder="School"
                      className="h-8 rounded-lg bg-background text-xs"
                    />
                    <Input
                      value={edu.period}
                      onChange={(e) =>
                        setResume((p) => ({
                          ...p,
                          education: p.education.map((r) =>
                            r.id === edu.id ? { ...r, period: e.target.value } : r,
                          ),
                        }))
                      }
                      placeholder="Years"
                      className="h-8 rounded-lg bg-background text-xs"
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );

  return (
    <ToolPageLayout
      title="Invoice, Receipt & Resume Builder"
      description="Fill out clean templates in your browser and export directly to print or vector PDF."
      shouldScroll
      className="max-w-7xl mx-auto w-full"
    >
      <div className="space-y-5">
        {/* Mobile: Options-First List -> Opens Section in Dedicated Full-Screen View */}
        <MobileOptionList
          heading="Choose a Template"
          options={DOC_OPTIONS}
          onSelect={(selected) => {
            trackToolOpened(`document-${selected}`);
            setKind(selected);
            setMobileOpenKind(selected);
            if (selected === "receipt") {
              setReceiptAnimKey((k) => k + 1);
            }
          }}
        />

        {/* Desktop: Top Tab Switcher + Actions */}
        <div className="hidden md:flex flex-row items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Document builder type"
            className="inline-grid grid-cols-3 rounded-2xl border border-border/80 bg-card/85 p-1 shadow-xs"
            data-cuelume-theme="bubble"
          >
            {DOC_OPTIONS.map((tab) => {
              const active = kind === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-cuelume-select=""
                  onClick={() => handleDesktopKindChange(tab.id)}
                  className={cn(
                    "relative inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-semibold transition-colors",
                    active ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="doc-builder-tab-pill"
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 380, damping: 30 }
                      }
                      className="absolute inset-0 rounded-xl bg-primary shadow-xs"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1.5">
                    <ToolIcon id={tab.icon} className="size-6" />
                    {tab.shortTitle}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="gradient"
              size="sm"
              disabled={isExporting}
              onClick={() => void handlePrintPdf()}
              className="rounded-xl"
            >
              {isExporting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Printer className="h-4 w-4" />
              )}
              Print / Export PDF
            </Button>
          </div>
        </div>

        {exportError && (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300" role="alert">
            {exportError}
          </p>
        )}

        {/* Desktop Split Workspace */}
        <div className="hidden md:grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-5 min-w-0">{renderFormEditor(kind)}</div>
          <div className="lg:col-span-7">
            <Card className="sticky top-6 border-border/80 bg-secondary/25 shadow-sm">
              <CardHeader className="flex-row items-center justify-between pb-3">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <FileText className="h-4 w-4 text-primary" /> Live Document Preview
                  </CardTitle>
                  <CardDescription>
                    Auto-saved locally in your browser. Click Print / Export PDF for crisp vector output.
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="max-h-[75dvh] overflow-y-auto p-4 pt-1">
                <div ref={desktopPreviewRef}>{renderPreview(kind, false)}</div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Mobile Screen 1: Dedicated Template Editor Screen */}
      <MobileFullScreenDrawer
        open={mobileOpenKind !== null}
        onClose={() => {
          setMobileOpenKind(null);
          play("navigate", { direction: "back", emphasis: "subtle" });
        }}
        title={
          mobileOpenKind === "invoice"
            ? "Invoice Builder"
            : mobileOpenKind === "receipt"
              ? "Receipt Builder"
              : "Resume Builder"
        }
        backLabel="Templates"
        rightAction={
          <Button
            size="sm"
            variant="outline"
            onClick={openMobilePreview}
            className="h-8 rounded-full px-3 text-xs"
          >
            <Eye className="h-3.5 w-3.5" />
            Preview
          </Button>
        }
        footer={
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-11 rounded-full"
              onClick={openMobilePreview}
            >
              <Eye className="h-4 w-4" />
              Live Preview
            </Button>
            <Button
              type="button"
              variant="gradient"
              className="h-11 rounded-full"
              disabled={isExporting}
              onClick={() => void handlePrintPdf()}
            >
              <Printer className="h-4 w-4" />
              Export PDF
            </Button>
          </div>
        }
      >
        {mobileOpenKind ? renderFormEditor(mobileOpenKind) : null}
      </MobileFullScreenDrawer>

      {/* Mobile Screen 2: Full-Screen Document Preview & Print */}
      <MobileFullScreenDrawer
        open={isMobilePreviewOpen}
        onClose={() => setIsMobilePreviewOpen(false)}
        title={`${effectiveKind === "invoice" ? "Invoice" : effectiveKind === "receipt" ? "Receipt" : "Resume"} Preview`}
        backLabel="Edit"
        rightAction={
          <Button
            size="sm"
            onClick={() => void handlePrintPdf()}
            disabled={isExporting}
            className="h-8 rounded-full px-3 text-xs"
          >
            {isExporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Printer className="h-3.5 w-3.5" />
            )}
            PDF
          </Button>
        }
      >
        <div ref={mobilePreviewRef}>{renderPreview(effectiveKind, true)}</div>
      </MobileFullScreenDrawer>
    </ToolPageLayout>
  );
}
