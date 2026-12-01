import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { play } from "cuelume";
import {
  AlertTriangle,
  ArrowLeftRight,
  Barcode,
  Check,
  Contact,
  Copy,
  Download,
  IndianRupee,
  Link2,
  Palette,
  QrCode,
  Wifi,
} from "lucide-react";
import { ToolPageLayout } from "@/components/layout/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { MobileFullScreenDrawer } from "@/components/ui/mobile-drawer";
import { MobileOptionList, type MobileOptionItem } from "@/components/ui/mobile-option-list";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { downloadBlob } from "@/lib/pdf";
import {
  buildUpiQrPayload,
  buildVCardQrPayload,
  buildWifiQrPayload,
  generateBarcode,
  generateQrMatrix,
  getContrastRatio,
  renderBarcodeSvgString,
  renderQrSvgString,
  type BarcodeFormat,
  type QrDotStyle,
  type QrErrorCorrectionLevel,
  type QrEyeStyle,
} from "@/lib/qrAndBarcode";
import { cn } from "@/lib/utils";

type StudioMode = "qr" | "barcode";
type QrPayloadType = "url" | "wifi" | "vcard" | "upi" | "text";
type MobileCodeOptionId = "qr-url" | "qr-wifi" | "qr-vcard" | "qr-upi" | "barcode";

const COLOR_PRESETS = [
  { name: "Classic Ink", fg: "#0f172a", bg: "#ffffff" },
  { name: "Ocean Blue", fg: "#1d4ed8", bg: "#eff6ff" },
  { name: "Royal Violet", fg: "#5b21b6", bg: "#f5f3ff" },
  { name: "Emerald Mint", fg: "#065f46", bg: "#ecfdf5" },
  { name: "Sunset Rose", fg: "#be123c", bg: "#fff1f2" },
  { name: "Dark Neon", fg: "#38bdf8", bg: "#0f172a" },
] as const;

const BARCODE_SAMPLES: Record<BarcodeFormat, { value: string; hint: string }> = {
  CODE128: { value: "POCKET-DEV-2026", hint: "Any ASCII text or SKU (e.g. POCKET-DEV-2026)" },
  EAN13: { value: "400638133393", hint: "12 digits (13th check digit auto-computed) or 13 digits" },
  UPCA: { value: "03600029145", hint: "11 digits (12th check digit auto-computed) or 12 digits" },
  CODE39: { value: "DEV-42", hint: "Uppercase A-Z, 0-9, space, and - . $ / + %" },
};

const MOBILE_GENERATOR_OPTIONS: readonly MobileOptionItem<MobileCodeOptionId>[] = [
  {
    id: "qr-url",
    title: "Link or Text QR Code",
    description: "Turn any website URL or plain text into a custom-colored QR code.",
    badge: "QR",
    icon: Link2,
    tone: "sky",
  },
  {
    id: "qr-wifi",
    title: "Wi-Fi Access Card QR",
    description: "Let guests join your Wi-Fi automatically by scanning one card.",
    badge: "Wi-Fi",
    icon: Wifi,
    tone: "blue",
  },
  {
    id: "qr-vcard",
    title: "Contact Card (vCard) QR",
    description: "Share your name, phone, email, and portfolio in one scan.",
    badge: "Contact",
    icon: Contact,
    tone: "violet",
  },
  {
    id: "qr-upi",
    title: "UPI Payment QR",
    description: "Create instant scannable UPI payment codes with optional fixed amount.",
    badge: "Pay",
    icon: IndianRupee,
    tone: "emerald",
  },
  {
    id: "barcode",
    title: "1D Barcode Studio",
    description: "Generate Code 128, EAN-13, UPC-A, and Code 39 retail & shipping labels.",
    badge: "Barcode",
    icon: Barcode,
    tone: "orange",
  },
];

function exportSvgToPng(svgString: string, width: number, height: number, filename: string) {
  const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob((pngBlob) => {
        if (pngBlob) {
          downloadBlob(pngBlob, filename);
          play("success", { emphasis: "subtle" });
        }
        URL.revokeObjectURL(url);
      }, "image/png");
    } else {
      URL.revokeObjectURL(url);
    }
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    play("error");
  };
  img.src = url;
}

export function QrBarcodePage() {
  const prefersReducedMotion = useReducedMotion();
  const [studio, setStudio] = useState<StudioMode>("qr");
  const [mobileOpenOption, setMobileOpenOption] = useState<MobileCodeOptionId | null>(null);

  // QR Payload State
  const [qrType, setQrType] = useState<QrPayloadType>("url");
  const [urlValue, setUrlValue] = useState("https://pocketdevtools.app");
  const [textValue, setTextValue] = useState("Hello from Pocket DevTools!");
  const [wifiSsid, setWifiSsid] = useState("StudioGuest-5G");
  const [wifiPassword, setWifiPassword] = useState("coffee-and-code");
  const [wifiEncryption, setWifiEncryption] = useState<"WPA" | "WEP" | "nopass">("WPA");
  const [wifiHidden, setWifiHidden] = useState(false);

  const [vcardName, setVcardName] = useState("Alex Rivera");
  const [vcardOrg, setVcardOrg] = useState("Northstar Studio");
  const [vcardPhone, setVcardPhone] = useState("+1 415 555 0192");
  const [vcardEmail, setVcardEmail] = useState("alex@northstar.studio");
  const [vcardSite, setVcardSite] = useState("https://pocketdevtools.app");

  const [upiVpa, setUpiVpa] = useState("studio@upi");
  const [upiName, setUpiName] = useState("Northstar Studio");
  const [upiAmount, setUpiAmount] = useState("499");
  const [upiNote, setUpiNote] = useState("Invoice Payment");

  // QR Style State
  const [fgColor, setFgColor] = useState("#0f172a");
  const [bgColor, setBgColor] = useState("#ffffff");
  const [dotStyle, setDotStyle] = useState<QrDotStyle>("rounded");
  const [eyeStyle, setEyeStyle] = useState<QrEyeStyle>("rounded");
  const [ecLevel, setEcLevel] = useState<QrErrorCorrectionLevel>("M");
  const [exportSize, setExportSize] = useState(1024);

  // Barcode State
  const [barcodeFormat, setBarcodeFormat] = useState<BarcodeFormat>("CODE128");
  const [barcodeValue, setBarcodeValue] = useState("POCKET-DEV-2026");
  const [barcodeShowText, setBarcodeShowText] = useState(true);
  const [barcodeHeight, setBarcodeHeight] = useState(88);

  const [copiedPayload, setCopiedPayload] = useState(false);

  const qrPayload = useMemo(() => {
    switch (qrType) {
      case "url":
        return urlValue.trim() || "https://pocketdevtools.app";
      case "text":
        return textValue || " ";
      case "wifi":
        return buildWifiQrPayload({
          ssid: wifiSsid || "MyWiFi",
          password: wifiPassword,
          encryption: wifiEncryption,
          hidden: wifiHidden,
        });
      case "vcard":
        return buildVCardQrPayload({
          fullName: vcardName || "Contact",
          organization: vcardOrg,
          phone: vcardPhone,
          email: vcardEmail,
          website: vcardSite,
        });
      case "upi":
        return buildUpiQrPayload({
          vpa: upiVpa || "merchant@upi",
          payeeName: upiName || "Merchant",
          amount: upiAmount,
          note: upiNote,
        });
    }
  }, [
    qrType,
    urlValue,
    textValue,
    wifiSsid,
    wifiPassword,
    wifiEncryption,
    wifiHidden,
    vcardName,
    vcardOrg,
    vcardPhone,
    vcardEmail,
    vcardSite,
    upiVpa,
    upiName,
    upiAmount,
    upiNote,
  ]);

  const qrGeneration = useMemo(() => {
    try {
      const matrix = generateQrMatrix(qrPayload, ecLevel);
      const svg = renderQrSvgString({
        matrix,
        fgColor,
        bgColor,
        margin: 3,
        sizePx: exportSize,
        dotStyle,
        eyeStyle,
      });
      return { matrix, svg, error: null as string | null };
    } catch (err) {
      return {
        matrix: null,
        svg: "",
        error: err instanceof Error ? err.message : "Could not encode QR content.",
      };
    }
  }, [qrPayload, ecLevel, fgColor, bgColor, exportSize, dotStyle, eyeStyle]);

  const barcodeGeneration = useMemo(() => {
    try {
      const result = generateBarcode(barcodeFormat, barcodeValue);
      const svg = renderBarcodeSvgString({
        barcode: result,
        fgColor,
        bgColor,
        barHeight: barcodeHeight,
        showText: barcodeShowText,
      });
      return { result, svg, error: null as string | null };
    } catch (err) {
      return {
        result: null,
        svg: "",
        error: err instanceof Error ? err.message : "Invalid barcode value.",
      };
    }
  }, [barcodeFormat, barcodeValue, fgColor, bgColor, barcodeHeight, barcodeShowText]);

  const contrastRatio = useMemo(() => getContrastRatio(fgColor, bgColor), [fgColor, bgColor]);
  const lowContrast = contrastRatio < 3.0;

  const activeStudio: StudioMode =
    mobileOpenOption === "barcode" ? "barcode" : mobileOpenOption ? "qr" : studio;

  const openMobileOption = (opt: MobileCodeOptionId) => {
    if (opt === "barcode") {
      setStudio("barcode");
    } else {
      setStudio("qr");
      if (opt === "qr-url") setQrType("url");
      else if (opt === "qr-wifi") setQrType("wifi");
      else if (opt === "qr-vcard") setQrType("vcard");
      else if (opt === "qr-upi") setQrType("upi");
    }
    setMobileOpenOption(opt);
  };

  const downloadSvg = () => {
    const svg = activeStudio === "qr" ? qrGeneration.svg : barcodeGeneration.svg;
    if (!svg) return;
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    downloadBlob(
      blob,
      activeStudio === "qr" ? `qr-${qrType}.svg` : `barcode-${barcodeFormat.toLowerCase()}.svg`,
    );
    play("success", { emphasis: "subtle" });
  };

  const downloadPng = () => {
    if (activeStudio === "qr") {
      if (!qrGeneration.svg) return;
      exportSvgToPng(qrGeneration.svg, exportSize, exportSize, `qr-${qrType}.png`);
      return;
    }
    if (!barcodeGeneration.svg || !barcodeGeneration.result) return;
    const width = (barcodeGeneration.result.bits.length * 2 + 20) * 3;
    const height = (barcodeHeight + (barcodeShowText ? 26 : 0) + 22) * 3;
    exportSvgToPng(
      barcodeGeneration.svg,
      width,
      height,
      `barcode-${barcodeFormat.toLowerCase()}.png`,
    );
  };

  const copyRawPayload = async () => {
    const value = activeStudio === "qr" ? qrPayload : barcodeValue;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedPayload(true);
      play("success", { emphasis: "subtle" });
      window.setTimeout(() => setCopiedPayload(false), 1800);
    } catch {
      play("error");
    }
  };

  const renderPreviewPanel = (targetStudio: StudioMode) => (
    <div className="space-y-4">
      {targetStudio === "qr" ? (
        qrGeneration.error ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
            {qrGeneration.error}
          </div>
        ) : (
          <motion.div
            key={`${qrPayload}-${dotStyle}-${eyeStyle}-${fgColor}-${bgColor}`}
            initial={prefersReducedMotion ? false : { scale: 0.96, opacity: 0.85 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 360, damping: 26 }}
            className="relative flex flex-col items-center gap-3 overflow-hidden rounded-2xl border border-border/70 bg-secondary/20 p-5"
          >
            {/* Subtle laser scan sweep on update */}
            {!prefersReducedMotion && (
              <motion.div
                initial={{ top: "8%", opacity: 0.85 }}
                animate={{ top: "92%", opacity: 0 }}
                transition={{ duration: 0.65, ease: "easeInOut" }}
                className="pointer-events-none absolute inset-x-10 z-10 h-0.5 bg-gradient-to-r from-transparent via-primary to-transparent"
              />
            )}
            <div
              className="w-full max-w-[240px] overflow-hidden rounded-2xl shadow-md [&>svg]:h-auto [&>svg]:w-full"
              dangerouslySetInnerHTML={{ __html: qrGeneration.svg }}
            />
            {qrType === "wifi" && (
              <div className="flex w-full items-center justify-center gap-2 rounded-xl border border-border/60 bg-card px-3 py-2 text-xs">
                <Wifi className="h-3.5 w-3.5 text-primary" />
                <span className="truncate font-semibold">{wifiSsid || "MyWiFi"}</span>
                <span className="text-muted-foreground">({wifiEncryption})</span>
              </div>
            )}
          </motion.div>
        )
      ) : barcodeGeneration.error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
          {barcodeGeneration.error}
        </div>
      ) : (
        <motion.div
          key={`${barcodeFormat}-${barcodeValue}-${fgColor}-${bgColor}`}
          initial={prefersReducedMotion ? false : { scale: 0.97, opacity: 0.85 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 360, damping: 26 }}
          className="flex items-center justify-center overflow-x-auto rounded-2xl border border-border/70 bg-secondary/20 p-5"
        >
          <div
            className="max-w-full overflow-hidden rounded-xl shadow-md [&>svg]:h-auto [&>svg]:max-w-full"
            dangerouslySetInnerHTML={{ __html: barcodeGeneration.svg }}
          />
        </motion.div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="gradient"
          className="rounded-xl"
          disabled={targetStudio === "qr" ? !qrGeneration.svg : !barcodeGeneration.svg}
          onClick={downloadPng}
        >
          <Download className="h-4 w-4" />
          PNG
        </Button>
        <Button
          type="button"
          variant="outline"
          className="rounded-xl"
          disabled={targetStudio === "qr" ? !qrGeneration.svg : !barcodeGeneration.svg}
          onClick={downloadSvg}
        >
          <Download className="h-4 w-4" />
          SVG
        </Button>
      </div>

      <Button
        type="button"
        variant="secondary"
        className="w-full rounded-xl"
        onClick={() => void copyRawPayload()}
      >
        {copiedPayload ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
        {copiedPayload ? "Copied Encoded Text" : "Copy Encoded Payload"}
      </Button>
    </div>
  );

  const renderControls = (targetStudio: StudioMode) => (
    <div className="space-y-4">
      {targetStudio === "qr" ? (
        <Card className="border-border/80 bg-card/90 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">QR Content</CardTitle>
            <CardDescription>Choose a payload type and enter your details.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">QR Code Type</label>
              <Select value={qrType} onValueChange={(v) => setQrType(v as QrPayloadType)}>
                <SelectTrigger aria-label="QR payload type" className="h-10 rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="url">Website Link (URL)</SelectItem>
                  <SelectItem value="wifi">Wi-Fi Access Card</SelectItem>
                  <SelectItem value="vcard">Contact Card (vCard)</SelectItem>
                  <SelectItem value="upi">UPI Payment Link</SelectItem>
                  <SelectItem value="text">Plain Text</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {qrType === "url" && (
              <div className="space-y-1.5">
                <label htmlFor="qr-url-input" className="text-sm font-medium">
                  Website URL
                </label>
                <Input
                  id="qr-url-input"
                  type="url"
                  value={urlValue}
                  onChange={(e) => setUrlValue(e.target.value)}
                  placeholder="https://example.com"
                  className="h-11 rounded-xl text-base md:text-sm"
                />
              </div>
            )}

            {qrType === "text" && (
              <div className="space-y-1.5">
                <label htmlFor="qr-text-input" className="text-sm font-medium">
                  Plain Text
                </label>
                <Textarea
                  id="qr-text-input"
                  value={textValue}
                  onChange={(e) => setTextValue(e.target.value)}
                  rows={4}
                  placeholder="Enter any text, note, or token..."
                  className="rounded-xl text-base md:text-sm"
                />
              </div>
            )}

            {qrType === "wifi" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="wifi-ssid" className="text-sm font-medium">
                    Network Name (SSID)
                  </label>
                  <Input
                    id="wifi-ssid"
                    value={wifiSsid}
                    onChange={(e) => setWifiSsid(e.target.value)}
                    className="h-10 rounded-xl text-base md:text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Security</label>
                  <Select
                    value={wifiEncryption}
                    onValueChange={(v) => setWifiEncryption(v as "WPA" | "WEP" | "nopass")}
                  >
                    <SelectTrigger aria-label="Wi-Fi security" className="h-10 rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="WPA">WPA / WPA2 / WPA3</SelectItem>
                      <SelectItem value="WEP">WEP</SelectItem>
                      <SelectItem value="nopass">Open (No Password)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {wifiEncryption !== "nopass" && (
                  <div className="space-y-1.5 sm:col-span-2">
                    <label htmlFor="wifi-pass" className="text-sm font-medium">
                      Password
                    </label>
                    <Input
                      id="wifi-pass"
                      value={wifiPassword}
                      onChange={(e) => setWifiPassword(e.target.value)}
                      className="h-10 rounded-xl font-mono text-base md:text-sm"
                    />
                  </div>
                )}
                <div className="flex items-center justify-between rounded-xl border border-border/70 bg-secondary/20 px-3 py-2.5 sm:col-span-2">
                  <label htmlFor="wifi-hidden" className="cursor-pointer text-xs font-medium">
                    Hidden network (SSID not broadcast)
                  </label>
                  <Switch id="wifi-hidden" checked={wifiHidden} onCheckedChange={setWifiHidden} />
                </div>
              </div>
            )}

            {qrType === "vcard" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="vc-name" className="text-xs font-medium">
                    Full Name
                  </label>
                  <Input
                    id="vc-name"
                    value={vcardName}
                    onChange={(e) => setVcardName(e.target.value)}
                    className="h-10 rounded-xl text-base md:text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="vc-org" className="text-xs font-medium">
                    Company / Role
                  </label>
                  <Input
                    id="vc-org"
                    value={vcardOrg}
                    onChange={(e) => setVcardOrg(e.target.value)}
                    className="h-10 rounded-xl text-base md:text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="vc-phone" className="text-xs font-medium">
                    Phone
                  </label>
                  <Input
                    id="vc-phone"
                    value={vcardPhone}
                    onChange={(e) => setVcardPhone(e.target.value)}
                    className="h-10 rounded-xl text-base md:text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="vc-email" className="text-xs font-medium">
                    Email
                  </label>
                  <Input
                    id="vc-email"
                    value={vcardEmail}
                    onChange={(e) => setVcardEmail(e.target.value)}
                    className="h-10 rounded-xl text-base md:text-sm"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="vc-site" className="text-xs font-medium">
                    Website
                  </label>
                  <Input
                    id="vc-site"
                    value={vcardSite}
                    onChange={(e) => setVcardSite(e.target.value)}
                    className="h-10 rounded-xl text-base md:text-sm"
                  />
                </div>
              </div>
            )}

            {qrType === "upi" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="upi-vpa" className="text-xs font-medium">
                    UPI ID (VPA)
                  </label>
                  <Input
                    id="upi-vpa"
                    value={upiVpa}
                    onChange={(e) => setUpiVpa(e.target.value)}
                    className="h-10 rounded-xl text-base md:text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="upi-name" className="text-xs font-medium">
                    Payee Name
                  </label>
                  <Input
                    id="upi-name"
                    value={upiName}
                    onChange={(e) => setUpiName(e.target.value)}
                    className="h-10 rounded-xl text-base md:text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="upi-amt" className="text-xs font-medium">
                    Amount (INR, optional)
                  </label>
                  <Input
                    id="upi-amt"
                    inputMode="decimal"
                    value={upiAmount}
                    onChange={(e) => setUpiAmount(e.target.value)}
                    className="h-10 rounded-xl font-mono text-base md:text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="upi-note" className="text-xs font-medium">
                    Note
                  </label>
                  <Input
                    id="upi-note"
                    value={upiNote}
                    onChange={(e) => setUpiNote(e.target.value)}
                    className="h-10 rounded-xl text-base md:text-sm"
                  />
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card className="border-border/80 bg-card/90 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Barcode Symbology &amp; Data</CardTitle>
            <CardDescription>
              Generate product EAN-13 / UPC-A codes or logistics Code 128 / Code 39 labels.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Barcode Format</label>
              <Select
                value={barcodeFormat}
                onValueChange={(v) => {
                  const fmt = v as BarcodeFormat;
                  setBarcodeFormat(fmt);
                  setBarcodeValue(BARCODE_SAMPLES[fmt].value);
                }}
              >
                <SelectTrigger aria-label="Barcode format" className="h-10 rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CODE128">Code 128 (Universal ASCII / SKU)</SelectItem>
                  <SelectItem value="EAN13">EAN-13 (International Retail)</SelectItem>
                  <SelectItem value="UPCA">UPC-A (North America Retail)</SelectItem>
                  <SelectItem value="CODE39">Code 39 (Logistics / Badges)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="barcode-value-input" className="text-sm font-medium">
                  Barcode Value
                </label>
                {barcodeGeneration.result?.checkDigit && (
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-700">
                    Check digit: {barcodeGeneration.result.checkDigit}
                  </span>
                )}
              </div>
              <Input
                id="barcode-value-input"
                value={barcodeValue}
                onChange={(e) => setBarcodeValue(e.target.value)}
                className="h-11 rounded-xl font-mono text-base md:text-sm"
              />
              <p className="text-xs text-muted-foreground">{BARCODE_SAMPLES[barcodeFormat].hint}</p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-medium">
                <span>Bar Height</span>
                <span className="font-mono">{barcodeHeight}px</span>
              </div>
              <input
                type="range"
                aria-label="Barcode height"
                min={48}
                max={160}
                step={4}
                value={barcodeHeight}
                onChange={(e) => setBarcodeHeight(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-primary"
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border border-border/70 bg-secondary/20 px-3.5 py-2.5">
              <label htmlFor="barcode-show-text" className="cursor-pointer text-xs font-semibold">
                Show human-readable digits below bars
              </label>
              <Switch
                id="barcode-show-text"
                checked={barcodeShowText}
                onCheckedChange={setBarcodeShowText}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Shared Appearance & Color Studio */}
      <Card className="border-border/80 bg-card/90 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Palette className="h-4 w-4 text-primary" /> Colors &amp; Geometry
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2" data-cuelume-theme="bubble">
            {COLOR_PRESETS.map((preset) => {
              const active =
                fgColor.toLowerCase() === preset.fg && bgColor.toLowerCase() === preset.bg;
              return (
                <button
                  key={preset.name}
                  type="button"
                  data-cuelume-select=""
                  onClick={() => {
                    setFgColor(preset.fg);
                    setBgColor(preset.bg);
                  }}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all",
                    active
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-secondary/30 text-foreground hover:bg-secondary/60",
                  )}
                >
                  <span
                    className="h-4 w-4 rounded-full border border-black/15"
                    style={{
                      background: `linear-gradient(135deg, ${preset.fg} 50%, ${preset.bg} 50%)`,
                    }}
                  />
                  {preset.name}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
            <label className="space-y-1 text-xs font-medium">
              Foreground
              <div className="flex h-10 items-center gap-2 rounded-xl border border-input bg-background px-2.5">
                <input
                  type="color"
                  value={fgColor}
                  onChange={(e) => setFgColor(e.target.value)}
                  aria-label="Foreground color"
                  className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <span className="font-mono text-xs uppercase">{fgColor}</span>
              </div>
            </label>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Swap foreground and background colors"
              onClick={() => {
                setFgColor(bgColor);
                setBgColor(fgColor);
              }}
            >
              <ArrowLeftRight className="h-4 w-4" />
            </Button>
            <label className="space-y-1 text-xs font-medium">
              Background
              <div className="flex h-10 items-center gap-2 rounded-xl border border-input bg-background px-2.5">
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  aria-label="Background color"
                  className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <span className="font-mono text-xs uppercase">{bgColor}</span>
              </div>
            </label>
          </div>

          {lowContrast && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-900">
              <span className="flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                Low contrast ({contrastRatio.toFixed(1)}:1). Scanners may struggle.
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setFgColor("#0f172a");
                  setBgColor("#ffffff");
                }}
                className="h-7 rounded-full text-[11px]"
              >
                Fix
              </Button>
            </div>
          )}

          {targetStudio === "qr" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Module Shape</label>
                <Select value={dotStyle} onValueChange={(v) => setDotStyle(v as QrDotStyle)}>
                  <SelectTrigger aria-label="QR module style" className="h-10 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="square">Classic Square</SelectItem>
                    <SelectItem value="rounded">Smooth Rounded</SelectItem>
                    <SelectItem value="dots">Circular Dots</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Corner Eye Shape</label>
                <Select value={eyeStyle} onValueChange={(v) => setEyeStyle(v as QrEyeStyle)}>
                  <SelectTrigger aria-label="QR eye style" className="h-10 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="square">Sharp Square</SelectItem>
                    <SelectItem value="rounded">Soft Rounded</SelectItem>
                    <SelectItem value="circle">Circular Ring</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Error Correction</label>
                <Select
                  value={ecLevel}
                  onValueChange={(v) => setEcLevel(v as QrErrorCorrectionLevel)}
                >
                  <SelectTrigger aria-label="Error correction level" className="h-10 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="L">L · 7% (Compact)</SelectItem>
                    <SelectItem value="M">M · 15% (Balanced)</SelectItem>
                    <SelectItem value="Q">Q · 25% (Resilient)</SelectItem>
                    <SelectItem value="H">H · 30% (Maximum)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">PNG Export Size</label>
                <Select
                  value={String(exportSize)}
                  onValueChange={(v) => setExportSize(Number(v))}
                >
                  <SelectTrigger aria-label="PNG export resolution" className="h-10 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="512">512 × 512 px</SelectItem>
                    <SelectItem value="1024">1024 × 1024 px</SelectItem>
                    <SelectItem value="2048">2048 × 2048 px</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );

  return (
    <ToolPageLayout
      title="QR & Barcode Generator"
      description="Create scannable links, Wi-Fi cards, contact vCards, UPI codes, and retail barcodes with custom colors."
      shouldScroll
      className="max-w-6xl mx-auto w-full"
    >
      <div className="space-y-5">
        {/* Mobile: Options-First Menu -> Opens Dedicated Screen */}
        <MobileOptionList
          heading="Choose Code Type"
          options={MOBILE_GENERATOR_OPTIONS}
          onSelect={openMobileOption}
        />

        {/* Desktop: Animated Studio Switcher */}
        <div
          role="tablist"
          aria-label="Code generator mode"
          className="hidden md:inline-grid grid-cols-2 rounded-2xl border border-border/80 bg-card/85 p-1 shadow-xs"
          data-cuelume-theme="bubble"
        >
          {(
            [
              { id: "qr", label: "QR Code Studio", icon: QrCode },
              { id: "barcode", label: "Barcode Studio", icon: Barcode },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = studio === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-cuelume-select=""
                onClick={() => setStudio(tab.id)}
                className={cn(
                  "relative inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors",
                  active ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="qr-barcode-mode-pill"
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 380, damping: 30 }
                    }
                    className="absolute inset-0 rounded-xl bg-primary shadow-xs"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Desktop Grid */}
        <div className="hidden md:grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7 min-w-0">{renderControls(studio)}</div>
          <div className="lg:col-span-5">
            <Card className="sticky top-6 border-border/80 bg-card/90 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">
                  {studio === "qr" ? "Live QR Preview" : "Live Barcode Preview"}
                </CardTitle>
                <CardDescription>
                  {studio === "qr" && qrGeneration.matrix
                    ? `Version ${qrGeneration.matrix.version} (${qrGeneration.matrix.size}×${qrGeneration.matrix.size} modules) • EC ${ecLevel}`
                    : `${barcodeFormat} vector output`}
                </CardDescription>
              </CardHeader>
              <CardContent>{renderPreviewPanel(studio)}</CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Mobile Full-Screen Generator Drawer */}
      <MobileFullScreenDrawer
        open={mobileOpenOption !== null}
        onClose={() => {
          setMobileOpenOption(null);
          play("navigate", { direction: "back", emphasis: "subtle" });
        }}
        title={mobileOpenOption === "barcode" ? "Barcode Studio" : "QR Code Studio"}
        backLabel="Generators"
        rightAction={
          <Button
            size="sm"
            variant="outline"
            onClick={downloadPng}
            disabled={activeStudio === "qr" ? !qrGeneration.svg : !barcodeGeneration.svg}
            className="h-8 rounded-full px-3 text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            PNG
          </Button>
        }
      >
        {mobileOpenOption ? (
          <div className="space-y-4">
            <Card className="border-primary/25 bg-card/95 shadow-sm">
              <CardContent className="p-4">{renderPreviewPanel(activeStudio)}</CardContent>
            </Card>
            {renderControls(activeStudio)}
          </div>
        ) : null}
      </MobileFullScreenDrawer>
    </ToolPageLayout>
  );
}
