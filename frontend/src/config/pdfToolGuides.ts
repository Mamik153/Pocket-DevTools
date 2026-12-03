export type PdfToolSlug =
  | "merge-pdf"
  | "split-pdf"
  | "redact-pdf"
  | "sign-pdf"
  | "fill-pdf"
  | "encrypt-pdf"
  | "unlock-pdf"
  | "watermark-pdf"
  | "edit-metadata"
  | "compress-pdf"
  | "pdf-to-image"
  | "image-to-pdf"
  | "text-to-handwriting"
  | "handwriting-to-pdf";

export interface PdfToolGuideData {
  highlights: Array<{ title: string; description: string }>;
  overview: string;
  howToTitle: string;
  howToIntro: string;
  steps: Array<{ title: string; description: string }>;
  useCasesTitle: string;
  useCases: Array<{ title: string; description: string }>;
  proTipsTitle: string;
  proTips: Array<{
    title: string;
    description: string;
    link?: { label: string; to: `/pdf-toolkit/${PdfToolSlug}` };
  }>;
}

export const PDF_TOOL_GUIDES: Record<PdfToolSlug, PdfToolGuideData> = {
  "merge-pdf": {
    highlights: [
      {
        title: "100% Private",
        description:
          "Your PDFs never leave your device. Every page is combined directly inside your browser.",
      },
      {
        title: "No Limits",
        description:
          "Merge as many PDFs as your browser memory handles with no accounts, watermarks, or upload queues.",
      },
      {
        title: "Drag & Drop Ordering",
        description:
          "Reorder files visually by dragging rows or using the arrow controls before exporting.",
      },
    ],
    overview:
      "Combine multiple PDF files into one clean document directly in your browser. Upload two or more PDFs, arrange them in the exact order you want, and export instantly—100% private, zero server uploads, and no watermarks.",
    howToTitle: "How to Merge PDF Files",
    howToIntro: "Combining multiple PDF documents into one file takes just a few steps:",
    steps: [
      {
        title: "Upload your PDF files",
        description:
          "Click the drop area or drag and drop two or more PDF files you want to combine. Each file is inspected locally for page count and lock status.",
      },
      {
        title: "Arrange in order",
        description:
          "Drag rows up or down (or use the move buttons) to set the sequence. The top file appears first in the combined document.",
      },
      {
        title: "Unlock protected files if needed",
        description:
          "If any PDF shows a lock warning, open it in Unlock PDF first so its pages can be copied cleanly.",
      },
      {
        title: "Export merged PDF",
        description:
          "Click Export merged PDF and your combined document downloads immediately.",
      },
    ],
    useCasesTitle: "Common Use Cases for Merging PDFs",
    useCases: [
      {
        title: "Business Documents",
        description:
          "Combine invoices, receipts, contracts, and proposals into one organized file for clients or accounting.",
      },
      {
        title: "Academic Papers",
        description:
          "Merge research papers, assignments, cover sheets, or appendices into a single submission PDF.",
      },
      {
        title: "Legal Documents",
        description:
          "Bundle contracts, court filings, or supporting exhibits while maintaining strict client confidentiality.",
      },
      {
        title: "Job Applications",
        description:
          "Combine your resume, cover letter, portfolio pages, and certificates into one tidy application packet.",
      },
      {
        title: "Reports & Decks",
        description:
          "Assemble multiple report sections, exported charts, and summaries into a cohesive handout.",
      },
      {
        title: "Scanned Booklets",
        description:
          "Join multi-part scanned chapters or notes into a single readable PDF.",
      },
    ],
    proTipsTitle: "Pro Tips for Merging PDFs",
    proTips: [
      {
        title: "Name your files clearly",
        description:
          "Descriptive filenames make it much easier to verify order when combining five or more documents.",
      },
      {
        title: "Shrink large exports afterward",
        description: "If the combined PDF is too large for email, run it through",
        link: { label: "Compress PDF", to: "/pdf-toolkit/compress-pdf" },
      },
      {
        title: "Scrub hidden document details",
        description: "Before sharing externally, strip leftover author or software properties with",
        link: { label: "Edit PDF Metadata", to: "/pdf-toolkit/edit-metadata" },
      },
      {
        title: "Password-protect sensitive bundles",
        description: "Lock confidential merged packets before sending using",
        link: { label: "Encrypt PDF", to: "/pdf-toolkit/encrypt-pdf" },
      },
    ],
  },

  "redact-pdf": {
    highlights: [
      {
        title: "100% Client-Side Scan",
        description:
          "PII detection and redaction run entirely in your browser—sensitive documents are never uploaded.",
      },
      {
        title: "Irreversible Pixel Burn-In",
        description:
          "Pages are flattened into images with solid bars painted over pixels so underlying text cannot be copied or recovered.",
      },
      {
        title: "Hidden Text & Metadata Scrub",
        description:
          "Catches invisible text modes (Tr=3, zero alpha, tiny/off-page text) and strips Info & XMP metadata.",
      },
    ],
    overview:
      "Automatically scan PDFs for Indian Aadhaar numbers, PAN cards, Luhn-valid payment cards, email addresses, IFSC codes, custom terms, invisible text layers, and hidden metadata—then export a pixel-perfect redacted PDF with zero recoverable secrets.",
    howToTitle: "How to Auto-Redact PII from a PDF",
    howToIntro: "Sanitize confidential documents before sharing in four quick steps:",
    steps: [
      {
        title: "Drop your PDF",
        description:
          "The scanner inspects every page locally for Aadhaar, PAN, cards, emails, IFSC, invisible text, and hidden metadata.",
      },
      {
        title: "Review & toggle findings",
        description:
          "Click category pills or individual checkboxes in the findings list—or click boxes directly on the preview—to include or skip items.",
      },
      {
        title: "Add custom words or draw boxes",
        description:
          "Search for any name, phone number, or custom phrase, or toggle Draw custom box to black out signatures and photos.",
      },
      {
        title: "Download redacted PDF",
        description:
          "Choose bar colour and DPI quality, then export a flattened, metadata-free PDF.",
      },
    ],
    useCasesTitle: "Common Use Cases for Redacting PDFs",
    useCases: [
      {
        title: "KYC & ID Verification",
        description:
          "Mask Aadhaar, PAN, and bank IFSC details before sharing identity documents with third parties.",
      },
      {
        title: "Financial & Bank Statements",
        description:
          "Black out card numbers, account details, and email addresses from expense claims or audits.",
      },
      {
        title: "Legal & HR Discovery",
        description:
          "Permanently remove personal identifiers and hidden author metadata from shared filings.",
      },
      {
        title: "AI / Prompt Injection Hygiene",
        description:
          "Detect and eliminate invisible white-on-white or Tr=3 hidden text embedded in PDFs.",
      },
    ],
    proTipsTitle: "Pro Tips for Safe Redaction",
    proTips: [
      {
        title: "Never rely on simple black boxes",
        description:
          "Drawing a black rectangle in an editor often leaves selectable text underneath; this tool rasterises pages so zero text remains.",
      },
      {
        title: "Inspect custom names",
        description:
          "Use the custom search box for client names, street addresses, or project codenames.",
      },
      {
        title: "Add a confidentiality stamp",
        description: "Mark redacted copies clearly before distribution with",
        link: { label: "Add Watermark to PDF", to: "/pdf-toolkit/watermark-pdf" },
      },
    ],
  },

  "sign-pdf": {
    highlights: [
      {
        title: "Three Ways to Sign",
        description:
          "Draw with mouse or touch, type in realistic handwriting styles, or clean up a photo of your wet-ink signature.",
      },
      {
        title: "Place & Resize Anywhere",
        description:
          "Click any page to drop your signature, drag to align, and resize smoothly with the corner handle.",
      },
      {
        title: "Private by Design",
        description:
          "Your signature images and signed contracts never leave your device.",
      },
    ],
    overview:
      "Create a crisp transparent signature by drawing, typing, or photographing paper—and embed it onto any page of your PDF with interactive drag-and-drop placement.",
    howToTitle: "How to Sign a PDF",
    howToIntro: "Add your signature anywhere on a PDF in four steps:",
    steps: [
      {
        title: "Open your PDF",
        description: "Drop the document you need to sign; each page renders right in your browser.",
      },
      {
        title: "Create your signature",
        description:
          "Draw on the pad, type your name in a handwriting font, or upload a signature photo and tune the paper-removal threshold.",
      },
      {
        title: "Place, drag, and resize",
        description:
          "Click Save & place signature, click anywhere on a page to stamp additional copies, drag to position, and use the corner handle to scale.",
      },
      {
        title: "Download signed PDF",
        description: "Export your PDF with transparent signatures embedded directly onto the pages.",
      },
    ],
    useCasesTitle: "Common Use Cases for Signing PDFs",
    useCases: [
      {
        title: "Offers & Employment Contracts",
        description: "Sign offer letters, NDAs, and onboarding agreements without printing.",
      },
      {
        title: "Leases & Rental Forms",
        description: "Initial multiple pages and place your full signature on the final page.",
      },
      {
        title: "Invoices & Approvals",
        description: "Stamp an authorized signature onto purchase orders or vendor forms.",
      },
      {
        title: "Permission Slips & Applications",
        description: "Sign school, visa, or administrative forms directly from laptop or phone.",
      },
    ],
    proTipsTitle: "Pro Tips for Signing PDFs",
    proTips: [
      {
        title: "Use Photo mode for wet-ink precision",
        description:
          "Sign on plain white paper, snap a photo, and adjust the threshold slider until only crisp ink remains.",
      },
      {
        title: "Fill fields before signing",
        description: "If the document also has fillable inputs, complete and lock them first in",
        link: { label: "Fill PDF", to: "/pdf-toolkit/fill-pdf" },
      },
      {
        title: "Protect the signed copy",
        description: "Add an open password or disable editing afterward using",
        link: { label: "Encrypt PDF", to: "/pdf-toolkit/encrypt-pdf" },
      },
    ],
  },

  "fill-pdf": {
    highlights: [
      {
        title: "Direct On-Page Editing",
        description:
          "Click directly into text fields, checkboxes, and dropdowns overlaid on the PDF—or edit from the structured sidebar.",
      },
      {
        title: "Lock & Flatten Answers",
        description:
          "Flattening bakes answers into static page graphics so every viewer and printer displays them reliably.",
      },
      {
        title: "Zero Server Exposure",
        description:
          "Tax, HR, and personal forms stay 100% inside your browser.",
      },
    ],
    overview:
      "Fill interactive AcroForm PDFs right in your browser and optionally flatten (lock) the form fields so your answers never vanish in Apple Preview, mobile viewers, or printouts.",
    howToTitle: "How to Fill & Lock a PDF Form",
    howToIntro: "Complete fillable PDFs reliably in four steps:",
    steps: [
      {
        title: "Upload a fillable PDF",
        description:
          "Interactive text boxes, checkboxes, radio groups, and dropdowns are detected automatically.",
      },
      {
        title: "Enter your answers",
        description:
          "Type directly onto the overlaid fields on the page preview or work sequentially through the field list.",
      },
      {
        title: "Keep Lock answers enabled",
        description:
          "Flattening converts editable widgets into permanent page content so answers cannot shift or disappear.",
      },
      {
        title: "Download filled PDF",
        description: "Save your locked (or editable) completed PDF immediately.",
      },
    ],
    useCasesTitle: "Common Use Cases for Filling PDFs",
    useCases: [
      {
        title: "Government & Tax Forms",
        description: "Ensure entered figures stay visible across every PDF reader and submission portal.",
      },
      {
        title: "HR & Onboarding Packets",
        description: "Fill employee details, bank forms, and policy acknowledgments quickly.",
      },
      {
        title: "Insurance & Medical Intake",
        description: "Complete multi-page checkboxes and text boxes legibly without handwriting.",
      },
      {
        title: "Vendor & Procurement Forms",
        description: "Lock completed vendor questionnaires before emailing back.",
      },
    ],
    proTipsTitle: "Pro Tips for Filling PDFs",
    proTips: [
      {
        title: "Always lock before emailing",
        description:
          "Unflattened AcroForms sometimes look blank in browser or mobile previews—flattening guarantees answers always show.",
      },
      {
        title: "Need a signature too?",
        description: "After filling and locking the form, add your signature in",
        link: { label: "Sign PDF", to: "/pdf-toolkit/sign-pdf" },
      },
    ],
  },

  "encrypt-pdf": {
    highlights: [
      {
        title: "Open Password Protection",
        description:
          "Require a password before anyone can view the PDF in any reader.",
      },
      {
        title: "Granular Permissions",
        description:
          "Control printing quality, text/image copying, editing, annotations, and form filling separately.",
      },
      {
        title: "Zero Password Logging",
        description:
          "Passwords stay strictly in browser memory and are discarded the moment you leave.",
      },
    ],
    overview:
      "Protect sensitive PDFs with an open password and optional owner permissions completely client-side—ideal for payslips, contracts, medical records, and financial statements.",
    howToTitle: "How to Encrypt a PDF",
    howToIntro: "Add password protection in a few simple steps:",
    steps: [
      {
        title: "Drop your PDF",
        description: "Choose an unencrypted PDF from your device.",
      },
      {
        title: "Set an open password",
        description:
          "Enter and confirm the password required to open the document (or set an owner-only password for permissions).",
      },
      {
        title: "Configure permissions",
        description:
          "Choose whether recipients can print, copy text, annotate, or fill forms.",
      },
      {
        title: "Download protected PDF",
        description: "Click Encrypt PDF and download the password-protected copy.",
      },
    ],
    useCasesTitle: "Common Use Cases for Encrypting PDFs",
    useCases: [
      {
        title: "Payslips & Tax Returns",
        description: "Lock personal financial records before backing them up or emailing them.",
      },
      {
        title: "Client Proposals & Pricing",
        description: "Restrict copying or modification when sending draft quotes.",
      },
      {
        title: "Medical & Lab Reports",
        description: "Share private health documents safely with password access.",
      },
      {
        title: "Course Materials & Ebooks",
        description: "Limit printing or copying on distributed study guides.",
      },
    ],
    proTipsTitle: "Pro Tips for PDF Encryption",
    proTips: [
      {
        title: "Share the password out-of-band",
        description: "Send the encrypted PDF by email and share the open password via a separate message.",
      },
      {
        title: "Need to remove a password later?",
        description: "If you know the password and want an unlocked copy, use",
        link: { label: "Unlock PDF", to: "/pdf-toolkit/unlock-pdf" },
      },
    ],
  },

  "unlock-pdf": {
    highlights: [
      {
        title: "Instant Permission Removal",
        description:
          "PDFs with copy/print locks (no open password) unlock immediately without typing anything.",
      },
      {
        title: "Preserves Bookmarks & Forms",
        description:
          "Strips the encryption dictionary in place whenever possible before falling back to page rebuild.",
      },
      {
        title: "100% On-Device",
        description:
          "Neither your PDF nor the password you type ever leaves your browser.",
      },
    ],
    overview:
      "Remove open passwords (when you know the password) or clear copy, print, and edit restrictions from PDFs you can already view—everything runs locally in your browser.",
    howToTitle: "How to Unlock a PDF",
    howToIntro: "Strip PDF passwords and restrictions in three steps:",
    steps: [
      {
        title: "Drop a locked PDF",
        description:
          "Permission-locked files unlock automatically. Files with an open password prompt you for the password.",
      },
      {
        title: "Enter the password (if prompted)",
        description:
          "Type the document password and click Unlock. Wrong passwords show an inline prompt without losing your place.",
      },
      {
        title: "Download unlocked PDF",
        description: "Save a clean, unrestricted copy ready for merging, printing, or editing.",
      },
    ],
    useCasesTitle: "Common Use Cases for Unlocking PDFs",
    useCases: [
      {
        title: "Bank & Utility Statements",
        description: "Remove repetitive open passwords on downloaded statements before archiving.",
      },
      {
        title: "Preparing Files for Merge",
        description: "Unlock restricted PDFs so they can be combined or watermarked cleanly.",
      },
      {
        title: "Enabling Print & Copy",
        description: "Clear owner-only restrictions that block printing or copying text you own.",
      },
      {
        title: "Team Handoffs",
        description: "Remove temporary sharing passwords once documents move into internal storage.",
      },
    ],
    proTipsTitle: "Pro Tips for Unlocking PDFs",
    proTips: [
      {
        title: "Merging unlocked PDFs",
        description: "Once unlocked, combine multiple statements into one annual file using",
        link: { label: "Merge PDFs", to: "/pdf-toolkit/merge-pdf" },
      },
      {
        title: "Re-locking with new rules",
        description: "Set a stronger password or new permissions anytime in",
        link: { label: "Encrypt PDF", to: "/pdf-toolkit/encrypt-pdf" },
      },
    ],
  },

  "watermark-pdf": {
    highlights: [
      {
        title: "Live Page Preview",
        description:
          "See exact placement, angle, size, colour, and opacity over your PDF before exporting.",
      },
      {
        title: "Flexible Patterns",
        description:
          "Stamp a single center diagonal mark, a repeating tiled grid, or subtle corner labels.",
      },
      {
        title: "Custom Colours & Page Ranges",
        description:
          "Pick preset swatches or any custom hex colour and target all pages or specific ranges.",
      },
    ],
    overview:
      "Stamp custom text watermarks across your PDF with real-time visual preview—choose center, tiled grid, or corner layouts, custom colours, fonts, opacity, and rotation angles.",
    howToTitle: "How to Add a Watermark to a PDF",
    howToIntro: "Brand or label PDF pages in four steps:",
    steps: [
      {
        title: "Upload your PDF",
        description: "Your document opens with a live preview of page 1 (and page navigation for multi-page files).",
      },
      {
        title: "Enter watermark text & pattern",
        description:
          "Type your label (e.g., CONFIDENTIAL or DRAFT) and pick Single Center, Tiled Grid, or a corner.",
      },
      {
        title: "Style colour, font & angle",
        description:
          "Adjust font family, bold toggle, size, opacity, angle, tile spacing, and optional page range.",
      },
      {
        title: "Download watermarked PDF",
        description: "Export your document with crisp vector text stamped onto the chosen pages.",
      },
    ],
    useCasesTitle: "Common Use Cases for Watermarking PDFs",
    useCases: [
      {
        title: "Draft & Review Copies",
        description: "Clearly mark work-in-progress proposals so drafts are not mistaken for finals.",
      },
      {
        title: "Confidentiality Labels",
        description: "Stamp INTERNAL USE ONLY or recipient names across sensitive pitch decks.",
      },
      {
        title: "Sample & Proof Protection",
        description: "Tile light watermarks across creative portfolios or sample chapters.",
      },
      {
        title: "Void / Paid / Copy Stamps",
        description: "Label receipts and invoices with corner or centered status stamps.",
      },
    ],
    proTipsTitle: "Pro Tips for PDF Watermarks",
    proTips: [
      {
        title: "Use 15–30% opacity for readability",
        description:
          "Low opacity keeps body text legible while ensuring the watermark stays unmistakable on screen and print.",
      },
      {
        title: "Combine with encryption",
        description: "Want to prevent recipients from stripping watermarks? Lock editing afterward in",
        link: { label: "Encrypt PDF", to: "/pdf-toolkit/encrypt-pdf" },
      },
    ],
  },

  "edit-metadata": {
    highlights: [
      {
        title: "Full Info Dictionary Control",
        description:
          "View and edit Title, Author, Subject, Keywords, Creator, Producer, and timestamps.",
      },
      {
        title: "Hidden XMP Stream Scrubbing",
        description:
          "Detects and removes embedded catalog XMP XML metadata that standard editors often leave behind.",
      },
      {
        title: "One-Click Privacy Wipe",
        description:
          "Clear every metadata field at once before sharing documents publicly.",
      },
    ],
    overview:
      "Inspect, edit, or scrub the hidden document properties inside any PDF—including Title, Author, Subject, Keywords, software Producer/Creator, timestamps, and embedded XMP XML packets.",
    howToTitle: "How to Edit or Clear PDF Metadata",
    howToIntro: "Update hidden PDF properties cleanly:",
    steps: [
      {
        title: "Drop your PDF",
        description: "Existing Info dictionary fields and any hidden XMP stream are read immediately.",
      },
      {
        title: "Edit or clear fields",
        description:
          "Update any property, leave a field blank to delete it, or click Clear all fields to wipe everything.",
      },
      {
        title: "Toggle XMP stream stripping",
        description: "Keep Strip hidden XMP metadata stream enabled to remove XML metadata packets.",
      },
      {
        title: "Apply & download",
        description: "Save your updated PDF with exact metadata preserved or wiped.",
      },
    ],
    useCasesTitle: "Common Use Cases for Editing Metadata",
    useCases: [
      {
        title: "Anonymous Submissions",
        description: "Strip your name, computer username, and editor history from resumes or papers.",
      },
      {
        title: "Clean Browser Tab Titles",
        description: "Set a clear Document Title so browsers show a proper title instead of a temp filename.",
      },
      {
        title: "SEO & Document Indexing",
        description: "Add accurate Author, Subject, and Keywords to published whitepapers and guides.",
      },
      {
        title: "Timestamp Hygiene",
        description: "Remove or standardize creation and modification dates before archiving.",
      },
    ],
    proTipsTitle: "Pro Tips for PDF Metadata",
    proTips: [
      {
        title: "Always check XMP alongside Info fields",
        description:
          "Apps like Word and Acrobat store duplicate author data inside an XMP XML stream—keep stripping enabled to remove both.",
      },
      {
        title: "Also redacting visible PII?",
        description: "Scrub visible Aadhaar, PAN, emails, and invisible text together in",
        link: { label: "Auto-Redact PII", to: "/pdf-toolkit/redact-pdf" },
      },
    ],
  },

  "compress-pdf": {
    highlights: [
      {
        title: "Lossless or Aggressive",
        description:
          "Choose lossless structural recompression to keep text selectable, or rasterise scans for maximum shrinkage.",
      },
      {
        title: "Never Makes Files Larger",
        description:
          "If recompression does not shrink the file, we tell you honestly instead of offering a bigger download.",
      },
      {
        title: "100% Browser Processing",
        description: "Shrink large PDFs right on your device without waiting on uploads.",
      },
    ],
    overview:
      "Reduce PDF file size directly in your browser using lossless object-stream compaction or configurable DPI/JPEG rasterisation for heavy scanned documents.",
    howToTitle: "How to Compress a PDF",
    howToIntro: "Shrink PDF file sizes in three steps:",
    steps: [
      {
        title: "Drop a PDF",
        description: "Lossless compression runs automatically and compares original vs output size.",
      },
      {
        title: "Switch to Aggressive for scans",
        description:
          "If your PDF is full of scanned photos, enable Aggressive mode and tune DPI (100–200) and JPEG quality.",
      },
      {
        title: "Download compressed PDF",
        description: "Check the exact byte savings and download the smaller file.",
      },
    ],
    useCasesTitle: "Common Use Cases for Compressing PDFs",
    useCases: [
      {
        title: "Email Attachment Limits",
        description: "Fit oversized multi-page scans under 5 MB or 10 MB mail limits.",
      },
      {
        title: "Portal & Visa Uploads",
        description: "Meet strict government, university, or job portal file-size caps.",
      },
      {
        title: "Faster Web Downloads",
        description: "Trim bloated brochures and manuals before hosting them online.",
      },
      {
        title: "Storage Archiving",
        description: "Reclaim disk space across large folders of scanned receipts and notes.",
      },
    ],
    proTipsTitle: "Pro Tips for Compressing PDFs",
    proTips: [
      {
        title: "Keep Lossless for text documents",
        description:
          "Aggressive mode turns pages into images—use Lossless whenever you need selectable text and clickable links.",
      },
      {
        title: "Have handwritten phone scans?",
        description: "Whiten shadows and clean messy paper backgrounds first in",
        link: { label: "Handwriting to PDF", to: "/pdf-toolkit/handwriting-to-pdf" },
      },
    ],
  },

  "pdf-to-image": {
    highlights: [
      {
        title: "PNG or JPEG Output",
        description:
          "Export crisp lossless PNGs for diagrams and text, or compact JPEGs with adjustable quality.",
      },
      {
        title: "Up to 300 DPI",
        description:
          "Pick 72 DPI for quick screen previews, 150 DPI for balanced sharing, or 300 DPI for print clarity.",
      },
      {
        title: "Single or ZIP Download",
        description: "Grab any individual page image or download all pages bundled in one ZIP.",
      },
    ],
    overview:
      "Render every page of a PDF into high-resolution PNG or JPEG images inside your browser—with instant previews, per-page downloads, and one-click ZIP export.",
    howToTitle: "How to Convert PDF Pages to Images",
    howToIntro: "Turn PDF pages into images in three steps:",
    steps: [
      {
        title: "Drop a PDF",
        description: "Pages render locally using pdf.js in a background worker.",
      },
      {
        title: "Pick format & DPI",
        description: "Choose PNG or JPEG (with quality slider) and 72, 150, or 300 DPI.",
      },
      {
        title: "Download images",
        description: "Save individual pages or click Download all as ZIP.",
      },
    ],
    useCasesTitle: "Common Use Cases for PDF to Image",
    useCases: [
      {
        title: "Slide & Social Previews",
        description: "Extract crisp deck slides or infographics as PNGs for sharing online.",
      },
      {
        title: "Embedding in Docs",
        description: "Insert a specific PDF diagram or certificate page into presentations.",
      },
      {
        title: "Mobile Viewing",
        description: "Turn single-page flyers or schedules into gallery-ready images.",
      },
      {
        title: "Design Review",
        description: "Export print proofs at 300 DPI to inspect layout details pixel by pixel.",
      },
    ],
    proTipsTitle: "Pro Tips for PDF to Image",
    proTips: [
      {
        title: "Use PNG for sharp text",
        description: "PNG avoids JPEG compression artifacts around small letters and thin table borders.",
      },
      {
        title: "Need to convert images back?",
        description: "Combine PNG/JPEG/WebP files back into a PDF anytime with",
        link: { label: "Image to PDF", to: "/pdf-toolkit/image-to-pdf" },
      },
    ],
  },

  "image-to-pdf": {
    highlights: [
      {
        title: "Supports 5 Image Formats",
        description:
          "Combine JPEG, PNG, GIF, BMP, and WebP images together into a single PDF.",
      },
      {
        title: "Zero Cropping or Letterboxing",
        description:
          "Each page matches its image's exact dimensions so nothing gets stretched or cut off.",
      },
      {
        title: "Drag & Drop Ordering",
        description:
          "Arrange image sequence visually before exporting.",
      },
    ],
    overview:
      "Turn one or more JPEG, PNG, GIF, BMP, or WebP images into a clean multi-page PDF completely in your browser, with drag-and-drop page ordering and zero uploads.",
    howToTitle: "How to Convert Images to PDF",
    howToIntro: "Create a PDF from photos or screenshots in three steps:",
    steps: [
      {
        title: "Drop your images",
        description: "Select or drag multiple JPEG, PNG, GIF, BMP, or WebP files.",
      },
      {
        title: "Arrange the page order",
        description: "Drag rows or use the arrow buttons to set the exact sequence.",
      },
      {
        title: "Export PDF",
        description: "Click Export PDF to download your combined document immediately.",
      },
    ],
    useCasesTitle: "Common Use Cases for Image to PDF",
    useCases: [
      {
        title: "Receipts & Expense Claims",
        description: "Bundle photos of paper receipts into one tidy PDF report.",
      },
      {
        title: "Homework & Lab Scans",
        description: "Combine phone photos of diagrams or worksheets for submission.",
      },
      {
        title: "Screenshot Decks",
        description: "Package UI screenshots into a single shareable review document.",
      },
      {
        title: "ID & Certificate Bundles",
        description: "Keep front-and-back card photos together in one PDF file.",
      },
    ],
    proTipsTitle: "Pro Tips for Image to PDF",
    proTips: [
      {
        title: "Cleaning up handwritten photos?",
        description: "Whiten dark notebook shadows and boost ink contrast before exporting in",
        link: { label: "Handwriting to PDF", to: "/pdf-toolkit/handwriting-to-pdf" },
      },
      {
        title: "Keep file sizes light",
        description: "If high-res camera photos make your PDF huge, shrink it afterward in",
        link: { label: "Compress PDF", to: "/pdf-toolkit/compress-pdf" },
      },
    ],
  },

  "text-to-handwriting": {
    highlights: [
      {
        title: "Type or Convert Entire PDFs",
        description:
          "Paste notes directly (including maths symbols) or upload a PDF to convert every page—even scans.",
      },
      {
        title: "Organic Handwriting Engine",
        description:
          "Fine-tune pen thickness, neatness, lean angle, ink colour, paper style, and randomise letter jitter.",
      },
      {
        title: "Custom Font Support",
        description:
          "Pick from 4 built-in styles or upload your own .ttf/.otf handwriting font right in the browser.",
      },
    ],
    overview:
      "Turn typed notes, essays, maths formulas, or full PDFs into natural-looking handwritten pages on ruled, legal, grid, or plain paper—completely client-side.",
    howToTitle: "How to Convert Text or PDF to Handwriting",
    howToIntro: "Generate handwritten pages in four simple steps:",
    steps: [
      {
        title: "Choose PDF file or Type or paste",
        description:
          "Paste your text directly (or drag/paste a PDF with ⌘V) to see a live preview immediately.",
      },
      {
        title: "Pick a handwriting style & ink",
        description:
          "Select Everyday, Neat, Student, Joined-up, or upload your own font, then choose an ink colour (or As printed for PDFs).",
      },
      {
        title: "Choose layout, paper & pen feel",
        description:
          "Switch between Same as PDF and Notebook paper (Ruled, Legal, Grid, Plain) and dial in Neatness, Lean, Size, and Vary the writing.",
      },
      {
        title: "Download PDF",
        description: "Export print-ready multi-page handwritten PDFs in one click.",
      },
    ],
    useCasesTitle: "Common Use Cases for Text to Handwriting",
    useCases: [
      {
        title: "Assignments & Lab Notebooks",
        description: "Turn typed drafts and derivations into clean handwritten assignment pages.",
      },
      {
        title: "Study Sheets & Revision Notes",
        description: "Convert dense PDF handouts into easy-to-read ruled or grid notebook pages.",
      },
      {
        title: "Maths & Physics Derivations",
        description: "Render integrals, exponents, and Greek symbols cleanly alongside handwritten prose.",
      },
      {
        title: "Personal Letters & Cards",
        description: "Print warm handwritten-style notes on plain paper without hand fatigue.",
      },
    ],
    proTipsTitle: "Pro Tips for Realistic Handwriting",
    proTips: [
      {
        title: "Dial Neatness to 65–80%",
        description:
          "A touch of baseline drift and letter rotation makes long paragraphs look genuinely human-written.",
      },
      {
        title: "Want to convert handwriting the other way?",
        description: "Turn handwritten notes or photos into typed computer-font PDFs in",
        link: { label: "Handwriting to PDF", to: "/pdf-toolkit/handwriting-to-pdf" },
      },
    ],
  },

  "handwriting-to-pdf": {
    highlights: [
      {
        title: "Read & Re-typeset with Browser OCR",
        description:
          "Recognises handwritten notes locally in a Web Worker, lets you edit the text, and exports real computer-font PDFs.",
      },
      {
        title: "Scan Cleanup Mode",
        description:
          "Keep your handwriting while whitening uneven shadows, boosting ink contrast, and fading notebook lines.",
      },
      {
        title: "PDFs & Phone Photos",
        description:
          "Drop multi-page handwritten PDFs or batches of JPEG/PNG/WebP photos with per-page rotation.",
      },
    ],
    overview:
      "Turn messy photos or scanned PDFs of handwritten notes into clean, searchable typed PDFs—or keep your original handwriting and polish the scan completely in your browser.",
    howToTitle: "How to Convert Handwriting to PDF",
    howToIntro: "Choose between re-typesetting or scan cleanup:",
    steps: [
      {
        title: "Upload handwritten PDFs or photos",
        description: "Add one or more pages and rotate any sideways shots cleanly.",
      },
      {
        title: "Pick Read & re-typeset or Clean up scan",
        description:
          "Run in-browser OCR to transcribe and edit text into Helvetica, Times, or Courier—or polish the raw scan visually.",
      },
      {
        title: "Refine layout or cleanup sliders",
        description:
          "Adjust font size, spacing, and page breaks for typeset output, or tune paper whitening and line suppression for scans.",
      },
      {
        title: "Download clean PDF",
        description: "Export a crisp, ready-to-share PDF immediately.",
      },
    ],
    useCasesTitle: "Common Use Cases for Handwriting to PDF",
    useCases: [
      {
        title: "Digitizing Lecture Notes",
        description: "Turn whiteboard snaps and notebook pages into searchable typed study PDFs.",
      },
      {
        title: "Cleaning Up Phone Scans",
        description: "Remove yellow lighting and desk shadows from photographed homework sheets.",
      },
      {
        title: "Meeting & Interview Notes",
        description: "Transcribe handwritten minutes into shareable typed documents.",
      },
      {
        title: "Archiving Field Logs",
        description: "Convert handwritten forms into crisp, printable grayscale or B&W archives.",
      },
    ],
    proTipsTitle: "Pro Tips for Best Results",
    proTips: [
      {
        title: "Use crisp lighting when photographing",
        description:
          "Even without perfect lighting, local paper whitening removes shadows; rotating pages upright boosts OCR accuracy significantly.",
      },
      {
        title: "Need to shrink a large cleaned scan?",
        description: "Trim the final PDF size in",
        link: { label: "Compress PDF", to: "/pdf-toolkit/compress-pdf" },
      },
    ],
  },

  "split-pdf": {
    highlights: [
      {
        title: "Six Ways to Split",
        description:
          "Split by custom page ranges, single-page extraction, fixed intervals, target MB size, outline bookmarks, or down the middle for 2-page book scans.",
      },
      {
        title: "Built-In Page Cleanup",
        description:
          "Reorder, rotate 90°, or delete unwanted pages right before splitting—no separate tool needed.",
      },
      {
        title: "Live Previews & Bulk ZIP",
        description:
          "Inspect every split PDF's pages and exact file size before downloading individually or bundled in one ZIP.",
      },
    ],
    overview:
      "Divide any PDF into clean, ready-to-share documents right in your browser. Extract individual pages, split by custom chunks or fixed intervals, stay under strict megabyte upload limits, split automatically at chapter bookmarks, or slice two-page book scans down the middle—100% locally with zero uploads.",
    howToTitle: "How to Split a PDF",
    howToIntro: "Break any multi-page PDF into the exact files you need in four steps:",
    steps: [
      {
        title: "Drop your PDF",
        description:
          "Your document loads locally with instant page thumbnails and automatic bookmark/heading detection.",
      },
      {
        title: "Clean & edit pages (optional)",
        description:
          "Drag or nudge pages into order, rotate sideways scans, or delete blank pages before splitting.",
      },
      {
        title: "Choose a split method",
        description:
          "Pick Page Ranges, Single Pages & Extract, Every N Pages, Max File Size, Bookmarks & Chapters, or Split Down the Middle.",
      },
      {
        title: "Preview & download",
        description:
          "Inspect any generated PDF page by page, save individual files, or click Download All as ZIP.",
      },
    ],
    useCasesTitle: "Common Use Cases for Splitting PDFs",
    useCases: [
      {
        title: "Email & Portal Upload Limits",
        description:
          "Use Max File Size splitting to automatically pack pages into chunks under 2 MB, 5 MB, or 10 MB.",
      },
      {
        title: "Two-Page Book & Magazine Scans",
        description:
          "Cut wide landscape spreads down the middle (adjusting the gutter line if off-center) into clean single pages.",
      },
      {
        title: "Chapters & Ebooks",
        description:
          "Split textbooks, manuals, and reports cleanly at embedded outline bookmarks or detected chapter headings.",
      },
      {
        title: "Invoices, Forms & Handouts",
        description:
          "Burst a multi-page packet into individual single-page PDFs or pull just the pages you need.",
      },
    ],
    proTipsTitle: "Pro Tips for Splitting PDFs",
    proTips: [
      {
        title: "Keep portrait covers whole during middle splits",
        description:
          "Enable Skip single portrait pages in Split Down the Middle so single cover pages stay intact while two-page spreads get halved.",
      },
      {
        title: "Need to recombine parts afterward?",
        description: "Re-assemble split sections in any custom page order using",
        link: { label: "Merge PDFs", to: "/pdf-toolkit/merge-pdf" },
      },
      {
        title: "Single page still too large for a portal?",
        description: "Shrink heavy scanned pages further with",
        link: { label: "Compress PDF", to: "/pdf-toolkit/compress-pdf" },
      },
    ],
  },
};
