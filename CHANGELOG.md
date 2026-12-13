# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.4.1] - 2026-12-13

### Fixed

- **Merge PDFs** now wraps Add more PDFs, Preview & Reorder and Clear onto separate rows when space is tight. Other upload toolbars use the same layout.
- **PDF tools** keep long filenames, form fields, signature controls and reorder buttons within the available width.
- **Image Resize & Compress**, **Audio Converter** and **Audio & Video Trimmer** keep settings and playback controls visible on narrow screens.
- **FX and clock shortcuts** hide when you scroll down a tool page and return at the top so they don’t cover controls.

## [0.4.0] - 2026-12-13

### Added

- **PDF Toolkit** now includes 14 tools. Split PDFs by page range, interval, file size or bookmark. Extract selected pages, separate two-page scans, or preview and reorder individual pages before merging.
- **PDF editing** supports filling forms, placing signatures, adding watermarks, setting passwords and permissions, and editing or clearing metadata. Auto-Redact PII flags sensitive information for review before export.
- **Image and handwriting workflows** combine images into a PDF, turn text or PDF content into handwriting, and convert handwritten scans into cleaned or retyped PDFs.
- **DOCX Converter** exports Word documents to PDF or Markdown, including images and tables.
- **Image Toolkit** converts batches to JPEG, PNG, WebP or multi-size ICO files. Resize by dimensions or percentage, target a file size, and compare previews before downloading.
- **Audio Converter** converts between MP3, M4A, WAV, OGG and FLAC in the browser. **Audio & Video Trimmer** cuts clips, mutes tracks and adjusts playback speed.
- **Markdown to PDF** can read documents aloud using the browser’s speech engine. The floating player offers section navigation, voice and speed controls, and an option to skip code blocks.
- **Finance tools** split bills equally or by item with tax and tips, estimate monthly loan payments and prepayment savings, and project compound growth.
- **QR & Barcode Generator** creates codes for links, Wi-Fi networks, contacts and UPI payments, plus retail barcodes.
- **Document Builder** provides invoice, receipt and resume templates with live previews, printing and PDF export.
- **App installation** is available in supported browsers, with guided steps for Safari and a floating install button at the bottom right of mobile tool pages.
- **Error and page-not-found screens** offer ways to retry, reload or return to the tool directory.

### Changed

- **Home** groups tools by category and adds search, featured carousels, 3D tool icons and optional sound feedback.
- **Mobile tools** use full-screen drawers for multi-step tasks and results. Preset cards show icons and descriptions, horizontal lists fade at the edges, and longer option lists support search. Text areas keep a fixed height and scroll internally.
- **Prompt Improver** tailors prompts to the selected AI tool and task. Six presets cover bug fixes, refactoring, architecture reviews, launch announcements, image prompts and prompt repair.
- **PDF Toolkit** replaces the original four tabs with a launcher and a dedicated URL for each tool. Mobile pages omit the long feature guides.
- **Markdown PDF export** improves page breaks, code wrapping, Mermaid diagrams and repeated table headers. A fallback print frame handles blocked pop-ups.
- **URL Shortener** remains available at `/url-shortener` but is hidden from the home page.
- **Project structure** moves the Python backend to `backend(legacy)/`. The sitemap now draws its URLs from the tool registry.

### Fixed

- PDF rendering loads fonts, character maps and WebAssembly assets from the same origin. Locked files are detected before compression or image conversion, and switching tools mid-render releases temporary previews.
- Single-file drop zones now use only the first file and warn when extra files are dropped.
- Word tables now convert to Markdown tables instead of raw HTML.
- Browsers without native WebP encoding use a fallback encoder.
- Mobile pages and drawers reset their scroll position when opened. Narrow screens keep toolbars, image previews and download controls in view.

## [0.3.0] - 2026-08-12

### Minor change

- **Markdown to PDF** replaced Audioscribe with a live Markdown preview and print-ready PDF export. Existing `/audioscribe` links redirect to `/markdown-to-pdf`.
- **PDF Toolkit:** New `/pdf-toolkit` tool with four tabs — Merge, Unlock, To Image, and Compress. All processing happens in the browser; no file or password is uploaded.
- **PDF Toolkit:** Merge supports drag-to-reorder from a grip handle, keyboard ↑/↓ reordering, and adding more files without losing the list.
- **PDF Toolkit:** Unlock removes permission restrictions with no prompt, and removes an open password when you supply it. It does not guess or crack passwords.
- **PDF Toolkit:** To Image renders pages to PNG or JPEG at 72/150/300 DPI, with single-page or ZIP download.
- **PDF Toolkit:** Compress defaults to a lossless pass and offers an opt-in aggressive raster mode. Neither mode ever returns a file larger than the input.
- **UI:** Shared `Button` now responds on pointer-down with a subtle press scale, honouring `prefers-reduced-motion`.
- **Testing:** Added Vitest and unit tests for the PDF helpers (`cd frontend && npm test`).

## [0.2.0] - 2026-02-24

### Minor change

- **SEO:** Default Open Graph and Twitter Card image (`og-default.png`) with meta in config, SeoManager, and index.html.
- **SEO:** Twitter Card meta tags use `property` for consistency; added `og:image`, `og:image:width/height/alt`, `twitter:image`, `twitter:image:alt`.
- **SEO:** BreadcrumbList JSON-LD for all pages (Home + tool pages) via `getBreadcrumbSchema` and SeoManager.
- **SEO:** Unique, benefit-led meta descriptions and optional meta keywords per tool in `tools.ts`; used in `seo.ts` for tool pages.
- **SEO:** Sitemap generated at build time with `lastmod` via `scripts/generate-sitemap.mjs`; `pnpm run build` runs it before Vite build.
- **SEO:** Logo preload and explicit width/height for LCP; logo served from `public/logo.jpeg` for stable preload URL.
- **Branding:** Unified to "Pocket DevTools" on homepage (h1, header, tagline, noscript, image alt).

## [0.1.0] - 2026-02-19

### Minor change

- Audioscribe markdown preview now renders Mermaid diagrams: fenced code blocks with language `mermaid` are displayed as visual diagrams (e.g. sequence diagrams, flowcharts) instead of plain code.
