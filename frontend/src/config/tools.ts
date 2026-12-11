export type ToolId =
  | "markdown-to-pdf"
  | "json-beautifier"
  | "json-to-toon"
  | "json-compare"
  | "prompt-improver"
  | "url-encoder-decoder"
  | "url-shortener"
  | "jwt-decode"
  | "uuid-generator"
  | "password-generator"
  | "base64"
  | "regex-tester"
  | "timestamp-converter"
  | "pdf-toolkit"
  | "pdf-merge"
  | "pdf-split"
  | "pdf-redact"
  | "pdf-sign"
  | "pdf-fill"
  | "pdf-encrypt"
  | "pdf-unlock"
  | "pdf-watermark"
  | "pdf-metadata"
  | "pdf-compress"
  | "pdf-to-image"
  | "image-to-pdf"
  | "text-to-handwriting"
  | "handwriting-to-pdf"
  | "downloader"
  | "image-converter"
  | "image-resize-compress"
  | "image-to-jpeg"
  | "image-to-png"
  | "image-to-webp"
  | "image-to-ico"
  | "docx-converter"
  | "docx-to-pdf"
  | "docx-to-markdown"
  | "audio-converter"
  | "media-trimmer"
  | "bill-splitter"
  | "loan-emi-calculator"
  | "qr-barcode-generator"
  | "document-builder";

export type ToolPath =
  | "/markdown-to-pdf"
  | "/json-beautifier"
  | "/json-to-toon"
  | "/json-compare"
  | "/prompt-improver"
  | "/url-encoder-decoder"
  | "/url-shortener"
  | "/jwt-decode"
  | "/uuid-generator"
  | "/password-generator"
  | "/base64"
  | "/regex-tester"
  | "/timestamp-converter"
  | "/pdf-toolkit"
  | "/pdf-toolkit/merge-pdf"
  | "/pdf-toolkit/split-pdf"
  | "/pdf-toolkit/redact-pdf"
  | "/pdf-toolkit/sign-pdf"
  | "/pdf-toolkit/fill-pdf"
  | "/pdf-toolkit/encrypt-pdf"
  | "/pdf-toolkit/unlock-pdf"
  | "/pdf-toolkit/watermark-pdf"
  | "/pdf-toolkit/edit-metadata"
  | "/pdf-toolkit/compress-pdf"
  | "/pdf-toolkit/pdf-to-image"
  | "/pdf-toolkit/image-to-pdf"
  | "/pdf-toolkit/text-to-handwriting"
  | "/pdf-toolkit/handwriting-to-pdf"
  | "/downloader"
  | "/image-converter"
  | "/image-converter/resize-compress"
  | "/image-converter/to-jpeg"
  | "/image-converter/to-png"
  | "/image-converter/to-webp"
  | "/image-converter/to-ico"
  | "/docx-converter"
  | "/docx-converter/to-pdf"
  | "/docx-converter/to-markdown"
  | "/audio-converter"
  | "/media-trimmer"
  | "/bill-splitter"
  | "/loan-emi-calculator"
  | "/qr-barcode-generator"
  | "/document-builder";

export interface ToolDefinition {
  id: ToolId;
  name: string;
  description: string;
  path: ToolPath;
  ctaLabel: string;
  showOnHome?: boolean;
  /** Sitemap weight. Defaults to 0.8 when omitted. */
  sitemapPriority?: string;
  /** SEO: unique, benefit-led meta description (≤155 chars). Falls back to description + suffix if omitted. */
  metaDescription?: string;
  /** SEO: extra keywords for this tool. Merged with defaults. */
  metaKeywords?: string[];
}

export const tools: ToolDefinition[] = [
  {
    id: "markdown-to-pdf",
    sitemapPriority: "0.9",
    name: "Markdown to PDF",
    description: "Write markdown, preview it live, and export a print-ready PDF.",
    path: "/markdown-to-pdf",
    ctaLabel: "Open",
    metaDescription: "Convert markdown to PDF in the browser. Live preview, real fonts, wrapped code, visible table borders. No uploads.",
    metaKeywords: ["markdown to pdf", "md to pdf", "markdown preview", "markdown converter", "export markdown"],
  },
  {
    id: "pdf-toolkit",
    sitemapPriority: "0.9",
    name: "PDF Toolkit",
    description:
      "Redact PII, sign, fill, encrypt, watermark, edit metadata, merge, compress, and convert handwriting or PDFs in your browser.",
    path: "/pdf-toolkit",
    ctaLabel: "Open",
    metaDescription:
      "Redact PII, sign, fill forms, encrypt, watermark, edit metadata, merge, compress, and convert text/handwriting PDFs in your browser. Nothing is uploaded.",
    metaKeywords: [
      "merge pdf",
      "split pdf",
      "redact pdf",
      "encrypt pdf",
      "sign pdf",
      "fill pdf",
      "watermark pdf",
      "pdf metadata",
      "text to handwriting",
      "handwriting to pdf",
      "unlock pdf",
      "compress pdf",
      "pdf to image",
      "pdf tools",
    ],
  },
  {
    id: "pdf-merge",
    name: "Merge PDFs",
    description: "Combine several PDFs into one, in any order you like, right in your browser.",
    path: "/pdf-toolkit/merge-pdf",
    ctaLabel: "Open",
    showOnHome: false,
    metaDescription: "Merge PDF files online in your browser with drag-and-drop ordering. 100% private, no uploads.",
    metaKeywords: ["merge pdf", "combine pdf", "pdf combiner"],
  },
  {
    id: "pdf-split",
    name: "Split PDF",
    description:
      "Split PDFs by page ranges, intervals, file size, bookmarks, or down the middle—with page cleanup and ZIP export.",
    path: "/pdf-toolkit/split-pdf",
    ctaLabel: "Open",
    showOnHome: false,
    metaDescription:
      "Split PDFs in your browser by ranges, single pages, MB size limit, bookmarks, or two-page book scan middle split. Reorder, rotate, preview & download ZIP.",
    metaKeywords: [
      "split pdf",
      "extract pdf pages",
      "split pdf by size",
      "split pdf by bookmarks",
      "split pdf down the middle",
    ],
  },
  {
    id: "pdf-redact",
    name: "Auto-Redact PII",
    description: "Detect Aadhaar, PAN, cards, emails, IFSC, hidden metadata & invisible text and export a redacted PDF.",
    path: "/pdf-toolkit/redact-pdf",
    ctaLabel: "Open",
    showOnHome: false,
    metaDescription: "Auto-redact Aadhaar, PAN, cards, emails, IFSC, invisible text, and metadata from PDFs in your browser.",
    metaKeywords: ["redact pdf", "aadhaar redaction", "pan redaction", "pii redactor"],
  },
  {
    id: "pdf-sign",
    name: "Sign PDF",
    description: "Draw, type or photograph your signature and place it anywhere on a PDF.",
    path: "/pdf-toolkit/sign-pdf",
    ctaLabel: "Open",
    showOnHome: false,
    metaDescription: "Sign PDFs in your browser by drawing, typing, or photographing your signature. No uploads.",
    metaKeywords: ["sign pdf", "electronic signature", "pdf signature"],
  },
  {
    id: "pdf-fill",
    name: "Fill PDF",
    description: "Fill interactive PDF forms and lock the answers so they always show.",
    path: "/pdf-toolkit/fill-pdf",
    ctaLabel: "Open",
    showOnHome: false,
    metaDescription: "Fill fillable PDF forms and flatten/lock answers in your browser. Nothing is uploaded.",
    metaKeywords: ["fill pdf", "pdf form filler", "flatten pdf form"],
  },
  {
    id: "pdf-encrypt",
    name: "Encrypt PDF",
    description: "Add open password protection and granular PDF permissions.",
    path: "/pdf-toolkit/encrypt-pdf",
    ctaLabel: "Open",
    showOnHome: false,
    metaDescription: "Password-protect and encrypt PDFs with custom permissions in your browser. No uploads.",
    metaKeywords: ["encrypt pdf", "password protect pdf", "lock pdf"],
  },
  {
    id: "pdf-unlock",
    name: "Unlock PDF",
    description: "Remove a known password or copy/print restrictions from a PDF.",
    path: "/pdf-toolkit/unlock-pdf",
    ctaLabel: "Open",
    showOnHome: false,
    metaDescription: "Unlock password-protected or restricted PDFs in your browser. Nothing is uploaded.",
    metaKeywords: ["unlock pdf", "remove pdf password", "decrypt pdf"],
  },
  {
    id: "pdf-watermark",
    name: "Add Watermark to PDF",
    description: "Stamp custom text watermarks with patterns, angles, opacity & colours.",
    path: "/pdf-toolkit/watermark-pdf",
    ctaLabel: "Open",
    showOnHome: false,
    metaDescription: "Add custom text watermarks to PDFs with tiled or single patterns and custom colours in your browser.",
    metaKeywords: ["watermark pdf", "add watermark to pdf", "stamp pdf"],
  },
  {
    id: "pdf-metadata",
    name: "Edit PDF Metadata",
    description: "View, edit, or scrub hidden PDF properties and XMP metadata.",
    path: "/pdf-toolkit/edit-metadata",
    ctaLabel: "Open",
    showOnHome: false,
    metaDescription: "Inspect, edit, or strip hidden PDF metadata and XMP streams in your browser. No uploads.",
    metaKeywords: ["edit pdf metadata", "pdf properties", "strip pdf metadata"],
  },
  {
    id: "pdf-compress",
    name: "Compress PDF",
    description: "Shrink PDF file sizes losslessly or by rasterising scanned pages.",
    path: "/pdf-toolkit/compress-pdf",
    ctaLabel: "Open",
    showOnHome: false,
    metaDescription: "Compress PDFs losslessly or aggressively in your browser. No uploads, zero watermarks.",
    metaKeywords: ["compress pdf", "shrink pdf", "reduce pdf size"],
  },
  {
    id: "pdf-to-image",
    name: "PDF to Image",
    description: "Convert PDF pages into PNG or JPEG images individually or as a ZIP.",
    path: "/pdf-toolkit/pdf-to-image",
    ctaLabel: "Open",
    showOnHome: false,
    metaDescription: "Convert PDF pages to PNG or JPEG images up to 300 DPI in your browser. No uploads.",
    metaKeywords: ["pdf to image", "pdf to png", "pdf to jpg"],
  },
  {
    id: "image-to-pdf",
    name: "Image to PDF",
    description: "Combine JPEG, PNG, GIF, BMP or WebP images into a single PDF.",
    path: "/pdf-toolkit/image-to-pdf",
    ctaLabel: "Open",
    showOnHome: false,
    metaDescription: "Convert JPEG, PNG, GIF, BMP, and WebP images to PDF in your browser. No uploads.",
    metaKeywords: ["image to pdf", "jpg to pdf", "png to pdf"],
  },
  {
    id: "text-to-handwriting",
    sitemapPriority: "0.85",
    name: "Text to Handwriting",
    description:
      "Type or paste anything, or upload a PDF, and convert it into handwritten pages for notes and assignments.",
    path: "/pdf-toolkit/text-to-handwriting",
    ctaLabel: "Open",
    showOnHome: false,
    metaDescription:
      "Convert typed text or PDFs into realistic handwritten pages with ruled, legal, or grid paper in your browser. No uploads.",
    metaKeywords: [
      "text to handwriting",
      "pdf to handwriting",
      "handwritten assignment maker",
      "handwriting converter",
    ],
  },
  {
    id: "handwriting-to-pdf",
    sitemapPriority: "0.85",
    name: "Handwriting to PDF",
    description:
      "Upload a handwritten PDF or photos to read and re-typeset into clean computer fonts, or clean up the scan.",
    path: "/pdf-toolkit/handwriting-to-pdf",
    ctaLabel: "Open",
    showOnHome: false,
    metaDescription:
      "Convert handwritten notes and photos into clean typed PDFs via browser OCR, or clean up messy scans locally. No uploads.",
    metaKeywords: [
      "handwriting to pdf",
      "handwriting ocr",
      "clean up handwritten scan",
      "handwritten notes to typed pdf",
    ],
  },
  {
    id: "downloader",
    name: "Downloader",
    description: "Grab a public video, track, or gallery from a link. A self-hosted fork of cobalt.",
    path: "/downloader",
    ctaLabel: "Open",
    // Hidden until a cobalt instance is deployed. Without COBALT_API_URL the
    // route answers 503, so advertising it on the home page just offers a
    // broken tool. Flip back to true once the instance is live.
    showOnHome: false,
    metaDescription:
      "Download public videos, audio, and galleries from a link. Self-hosted fork of cobalt, no ads and no tracking.",
    metaKeywords: [
      "video downloader",
      "media downloader",
      "cobalt",
      "cobalt fork",
      "download video",
      "download audio",
    ],
  },
  {
    id: "json-beautifier",
    name: "JSON Beautifier",
    description: "Format, validate, and minify JSON payloads in one place.",
    path: "/json-beautifier",
    ctaLabel: "Open",
    showOnHome: false,
    metaDescription: "Format, validate, and minify JSON in the browser. Pretty-print or compact with one click.",
    metaKeywords: ["json formatter", "json validator", "json minify", "pretty print json"],
  },
  {
    id: "json-to-toon",
    name: "JSON to TOON",
    description: "Convert JSON objects into a TOON-friendly key/value layout.",
    path: "/json-to-toon",
    ctaLabel: "Open",
    showOnHome: false,
    metaDescription: "Convert JSON to TOON key/value layout. One-click transform for TOON integrations.",
    metaKeywords: ["json to toon", "toon format", "json convert"],
  },
  {
    id: "json-compare",
    sitemapPriority: "0.85",
    name: "JSON Toolkit",
    description: "Compare, beautify, scaffold, and convert JSON with malformed-line debugging.",
    path: "/json-compare",
    ctaLabel: "Open",
    metaDescription: "Compare two JSON files, beautify, scaffold, and find malformed lines. Full JSON toolkit in one place.",
    metaKeywords: ["json diff", "json compare", "json beautifier", "json scaffold", "json validator"],
  },
  {
    id: "prompt-improver",
    name: "Prompt Improver",
    description: "Tailor rough prompts into copy-ready briefs for Claude Code, Codex, Cursor, o3, Gemini, and Midjourney.",
    path: "/prompt-improver",
    ctaLabel: "Open",
    metaDescription: "Improve AI prompts for Claude Code, Codex, Cursor, o3, Gemini, and Midjourney with scope locks, diagnostics, and zero-fluff formatting.",
    metaKeywords: ["prompt engineering", "ai prompt", "prompt improve", "claude code prompt", "cursor prompt", "llm prompt"],
  },
  {
    id: "url-encoder-decoder",
    name: "URL Encoder/Decoder",
    description: "Convert URL strings between encoded and decoded formats.",
    path: "/url-encoder-decoder",
    ctaLabel: "Open",
    metaDescription: "Encode and decode URL strings instantly. Handle special characters and query params safely.",
    metaKeywords: ["url encode", "url decode", "percent encoding", "url encoder"],
  },
  {
    id: "url-shortener",
    name: "URL Shortener",
    description: "Create server-backed short links with persistent history and click counts.",
    path: "/url-shortener",
    ctaLabel: "Open",
    showOnHome: false,
    metaDescription: "Create server-backed short links with persistent history and click counts. No account required.",
    metaKeywords: ["url shortener", "short url", "link shortener"],
  },
  {
    id: "jwt-decode",
    name: "JWT Decode",
    description: "Decode JWT headers and payload claims for quick inspection.",
    path: "/jwt-decode",
    ctaLabel: "Open",
    metaDescription: "Decode JWT headers and payload in the browser. Inspect claims and expiry. No server, no upload.",
    metaKeywords: ["jwt decoder", "jwt decode", "jwt debug", "jwt parser", "jwt payload"],
  },
  {
    id: "uuid-generator",
    name: "UUID Generator",
    description: "Generate single or batch UUIDs for testing and identifiers.",
    path: "/uuid-generator",
    ctaLabel: "Open",
    metaDescription: "Generate UUIDs v4 in bulk. Copy one or many. Perfect for testing and unique IDs.",
    metaKeywords: ["uuid generator", "uuid v4", "generate uuid", "guid generator"],
  },
  {
    id: "password-generator",
    name: "Password Generator",
    description: "Generate strong passwords with toggles for symbols, numbers, and advanced rules.",
    path: "/password-generator",
    ctaLabel: "Open",
    metaDescription: "Generate strong passwords with length, symbols, numbers. Copy in one click. No data sent.",
    metaKeywords: ["password generator", "strong password", "random password", "secure password"],
  },
  {
    id: "base64",
    name: "Base64 Encoder/Decoder",
    description: "Convert text to Base64 and decode Base64 back to UTF-8 text.",
    path: "/base64",
    ctaLabel: "Open",
    metaDescription: "Encode text to Base64 and decode Base64 to UTF-8. Fast, client-side, no uploads.",
    metaKeywords: ["base64 encode", "base64 decode", "base64 encoder", "base64 decoder"],
  },
  {
    id: "regex-tester",
    name: "Regex Tester",
    description: "Test regex patterns with flags and inspect exact matches.",
    path: "/regex-tester",
    ctaLabel: "Open",
    metaDescription: "Test regex patterns live. Set flags, see matches and groups. Debug regular expressions in the browser.",
    metaKeywords: ["regex tester", "regex test", "regular expression", "regex debug"],
  },
  {
    id: "timestamp-converter",
    name: "Timestamp Converter",
    description: "Convert between epoch values and local date-time strings.",
    path: "/timestamp-converter",
    ctaLabel: "Open",
    metaDescription: "Convert Unix timestamps to dates and back. Epoch to human-readable, any timezone.",
    metaKeywords: ["timestamp converter", "epoch converter", "unix timestamp", "epoch to date"],
  },
  {
    id: "image-converter",
    name: "Image Toolkit",
    description: "Convert between JPEG, PNG, WebP & ICO, resize dimensions, and compress under 2 MB, 1 MB, or 500 KB.",
    path: "/image-converter",
    ctaLabel: "Open",
    sitemapPriority: "0.9",
    metaDescription:
      "Convert images between JPEG, PNG, WebP & ICO, resize dimensions, and compress under 2 MB, 1 MB, or 500 KB in your browser. Nothing is uploaded.",
    metaKeywords: [
      "image toolkit",
      "image converter",
      "image compressor",
      "resize image",
      "compress image under 500kb",
      "compress image under 1mb",
      "compress image under 2mb",
      "png to jpg",
      "webp converter",
      "png to ico",
      "favicon generator",
    ],
  },
  {
    id: "image-resize-compress",
    name: "Image Resize & Compress",
    description:
      "Compress images under 2 MB, 1 MB, or 500 KB while keeping full resolution, or resize by pixels and percentage.",
    path: "/image-converter/resize-compress",
    ctaLabel: "Open",
    showOnHome: false,
    sitemapPriority: "0.9",
    metaDescription:
      "Compress images under 2 MB, 1 MB, or 500 KB while keeping original resolution, or batch resize in your browser. 100% private, no uploads.",
    metaKeywords: [
      "image compressor",
      "compress image under 500kb",
      "compress image under 1mb",
      "compress image under 2mb",
      "resize image",
      "reduce image size without losing resolution",
    ],
  },
  {
    id: "image-to-jpeg",
    name: "Convert Image to JPEG",
    description: "Turn PNG, WebP, AVIF, GIF, BMP or SVG images into JPEG.",
    path: "/image-converter/to-jpeg",
    ctaLabel: "Open",
    showOnHome: false,
    metaDescription:
      "Convert PNG, WebP, AVIF, GIF, BMP and SVG to JPEG in your browser. Batch convert with quality and resize controls. No uploads.",
    metaKeywords: ["png to jpg", "webp to jpg", "convert to jpeg", "image to jpg"],
  },
  {
    id: "image-to-png",
    name: "Convert Image to PNG",
    description: "Turn JPEG, WebP, AVIF, GIF, BMP or SVG images into PNG.",
    path: "/image-converter/to-png",
    ctaLabel: "Open",
    showOnHome: false,
    metaDescription:
      "Convert JPEG, WebP, AVIF, GIF, BMP and SVG to PNG in your browser. Keeps transparency. Batch convert with no uploads.",
    metaKeywords: ["jpg to png", "webp to png", "convert to png", "svg to png", "image to png"],
  },
  {
    id: "image-to-webp",
    name: "Convert Image to WebP",
    description: "Turn JPEG, PNG, AVIF, GIF, BMP or SVG images into WebP.",
    path: "/image-converter/to-webp",
    ctaLabel: "Open",
    showOnHome: false,
    metaDescription:
      "Convert JPEG, PNG, AVIF, GIF, BMP and SVG to WebP in your browser. Smaller files for the web, with quality and resize controls.",
    metaKeywords: ["png to webp", "jpg to webp", "convert to webp", "webp converter"],
  },
  {
    id: "image-to-ico",
    name: "Convert Image to ICO",
    description: "Build a multi-size favicon.ico from any image.",
    path: "/image-converter/to-ico",
    ctaLabel: "Open",
    showOnHome: false,
    metaDescription:
      "Build a multi-size favicon.ico from PNG, JPEG, WebP or SVG in your browser. Pick 16, 32, 48, 64, 128 and 256px. No uploads.",
    metaKeywords: ["png to ico", "favicon generator", "make favicon", "ico converter", "svg to ico"],
  },
  {
    id: "docx-converter",
    name: "DOCX Converter",
    description: "Convert Word documents to PDF or Markdown without uploading a file.",
    path: "/docx-converter",
    ctaLabel: "Open",
    sitemapPriority: "0.9",
    metaDescription:
      "Convert Word .docx files to PDF or Markdown in your browser. Keeps layout for PDF, structure for Markdown. Nothing is uploaded.",
    metaKeywords: ["docx to pdf", "word to pdf", "docx to markdown", "word to markdown", "docx converter"],
  },
  {
    id: "docx-to-pdf",
    name: "Convert DOCX to PDF",
    description: "Turn a Word document into a PDF, keeping its fonts, margins and page breaks.",
    path: "/docx-converter/to-pdf",
    ctaLabel: "Open",
    showOnHome: false,
    metaDescription:
      "Convert Word .docx to PDF in your browser, keeping the document's own fonts, margins and page breaks. No uploads.",
    metaKeywords: ["docx to pdf", "word to pdf", "convert word to pdf", "doc to pdf"],
  },
  {
    id: "docx-to-markdown",
    name: "Convert DOCX to Markdown",
    description: "Turn a Word document into structured Markdown, images included.",
    path: "/docx-converter/to-markdown",
    ctaLabel: "Open",
    showOnHome: false,
    metaDescription:
      "Convert Word .docx to Markdown in your browser. Headings, tables and lists preserved, images exported alongside. No uploads.",
    metaKeywords: ["docx to markdown", "word to markdown", "docx to md", "convert word to markdown"],
  },
  {
    id: "audio-converter",
    name: "Audio Converter",
    description: "Convert audio files between MP3, M4A, WAV, OGG, and FLAC formats on your device.",
    path: "/audio-converter",
    ctaLabel: "Open",
    sitemapPriority: "0.8",
    metaDescription: "Convert audio between MP3, M4A, WAV, OGG, and FLAC in your browser. Your files stay on your device.",
    metaKeywords: ["audio converter", "mp3 converter", "m4a to mp3", "wav converter", "audio format"],
  },
  {
    id: "media-trimmer",
    name: "Audio & Video Trimmer",
    description: "Cut audio or video clips, mute audio tracks, and adjust playback speed right in your browser.",
    path: "/media-trimmer",
    ctaLabel: "Open",
    sitemapPriority: "0.9",
    metaDescription: "Trim audio and video clips, mute sound, and change playback speed (0.25x-4x) locally in your browser. No uploads.",
    metaKeywords: ["video trimmer", "audio trimmer", "change video speed", "mute video", "cut mp3", "cut mp4"],
  },
  {
    id: "bill-splitter",
    name: "Split-Bill & Tip Calculator",
    description: "Divide group expenses, taxes, and tips cleanly—either equally or item by item.",
    path: "/bill-splitter",
    ctaLabel: "Open",
    sitemapPriority: "0.85",
    metaDescription: "Split restaurant bills, group expenses, tax, and tip evenly or by receipt item. Fast, mobile-friendly, and private.",
    metaKeywords: ["bill splitter", "tip calculator", "split bill", "group expense calculator", "receipt split"],
  },
  {
    id: "loan-emi-calculator",
    name: "Loan, EMI & Compound Interest",
    description: "Estimate monthly loan payments, prepayment savings, and compound investment growth over time.",
    path: "/loan-emi-calculator",
    ctaLabel: "Open",
    sitemapPriority: "0.85",
    metaDescription: "Calculate monthly loan EMI, amortization schedules, prepayment savings, and compound interest growth with charts.",
    metaKeywords: ["emi calculator", "loan calculator", "compound interest calculator", "amortization schedule", "sip calculator"],
  },
  {
    id: "qr-barcode-generator",
    name: "QR & Barcode Generator",
    description: "Create custom-colored QR codes for links, Wi-Fi cards, vCards, UPI, and retail barcodes.",
    path: "/qr-barcode-generator",
    ctaLabel: "Open",
    sitemapPriority: "0.9",
    metaDescription: "Generate custom QR codes (URL, Wi-Fi, vCard, UPI) and barcodes (Code 128, EAN-13, UPC-A, Code 39) in SVG & PNG.",
    metaKeywords: ["qr code generator", "wifi qr code", "barcode generator", "ean13 generator", "code 128"],
  },
  {
    id: "document-builder",
    name: "Invoice, Receipt & Resume",
    description: "Fill out clean invoice, receipt, and resume templates and export to print or vector PDF.",
    path: "/document-builder",
    ctaLabel: "Open",
    sitemapPriority: "0.9",
    metaDescription: "Build professional invoices, POS receipts, and ATS-friendly resumes in your browser and export to print or PDF.",
    metaKeywords: ["invoice generator", "receipt maker", "resume builder", "pdf invoice", "print resume"],
  },
];
