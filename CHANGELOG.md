# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.4.4] - 2026-12-15

### Added

- **Light and dark theme toggle** switches between light and dark mode across every page and tool, using an expanding ripple animation from the toggle button.
- **Mobile home** places the theme toggle to the left of the bottom search bar, while desktop views include it in the floating home header and site footer.
- **Theme preferences** save in browser storage under `preferences` and apply before initial paint to prevent flashing on reload.

### Fixed

- **Image and PDF preview modals** fit cleanly on mobile screens with full dark-mode styling, readable headers, visible close buttons, and anchored navigation controls.
- **Watermark PDF and Text to Handwriting** stay within mobile screen bounds without horizontal overflow.
- **Tool alerts, editors, badges, and illustrations** preserve contrast and readability in dark mode.

## [0.4.3] - 2026-12-14

### Added

- **Desktop home** now features a 3D toolbox with shortcuts to Image Toolkit, Prompt Improver, QR & Barcode Generator and Loan & EMI Calculator. The animations respect your device’s reduced motion setting.
- **Markdown to PDF** highlights the passage being read aloud and scrolls the preview to keep it in view without moving the editor.

### Changed

- **Home** now introduces “Everyday tools for everyone” and shows the number of available tools and categories.
- **Hand-picked Resources** now uses distinct 3D icons for UI Components, AI Frameworks, Online Compilers and Reading Material on mobile and desktop.
- **Markdown read-aloud** now defaults to 1.15× speed. The time estimate adjusts to the selected speed, and the mobile player gives the section title and progress separate lines.

## [0.4.2] - 2026-12-13

### Added

- **Optional Umami Cloud analytics** tracks page views and tool openings separately from usage across desktop and mobile. Each tool counts once per browser tab session after a meaningful interaction. Analytics excludes tool inputs, URL queries and fragments, and stays off by default for self-hosted installations.

## [0.4.1] - 2026-12-13

### Fixed

- **Merge PDFs** now wraps Add more PDFs, Preview & Reorder and Clear onto separate rows when space is tight. Other upload toolbars use the same layout.
- **PDF tools** keep long filenames, form fields, signature controls and reorder buttons within the available width.
- **Image Resize & Compress**, **Audio Converter** and **Audio & Video Trimmer** keep settings and playback controls visible on narrow screens.
- **FX and clock shortcuts** hide when you scroll down a tool page and return at the top so they don’t cover controls.

## [0.4.0] - 2026-12-13

Changes are grouped by Git author date. The frontend version stayed at 0.3.0 until the 0.4.0 bump on December 13.

### 2026-12-13

- **Home and tool pages** gained 3D tool icons, preset cards with descriptions, and search for longer option lists. Text areas now scroll internally at a fixed height.
- **Mobile PDF tools** hide long guides to keep the workspace in view.

### 2026-12-12

- **Error and page-not-found screens** offer ways to retry, reload or return to the tool directory.

### 2026-12-11

- **App installation** became available in supported browsers, with guided steps for Safari and a floating install button on mobile tool pages.
- **Prompt Improver** gained suggestions tailored to the selected AI tool and task. Six presets cover bug fixes, refactoring, architecture reviews, launch announcements, image prompts and prompt repair.
- **WebP export** gained a fallback encoder for browsers without native support.

### 2026-12-05

- **Markdown to PDF** gained browser-based text-to-speech with a floating player, section navigation, voice and speed controls, and an option to skip code blocks.
- **Markdown PDF export** improved page breaks, code wrapping, Mermaid diagrams and repeated table headers. A fallback print frame handles blocked pop-ups.
- **Project structure** moved the Python backend to `backend(legacy)/`.

### 2026-12-03

- **Split PDF** brought the PDF Toolkit to 14 tools. Split by page range, interval, file size or bookmark, extract selected pages, or separate two-page scans.

### 2026-12-02

- **Image Resize & Compress** joined the format converters in the Image Toolkit. Resize by dimensions or percentage, target a file size and compare previews before downloading.

### 2026-12-01

- **Bill Splitter** divides bills equally or by item with tax and tips. **Loan & EMI Calculator** estimates monthly payments, prepayment savings and compound growth.
- **QR & Barcode Generator** creates codes for links, Wi-Fi networks, contacts and UPI payments, plus retail barcodes.
- **Document Builder** provides invoice, receipt and resume templates with live previews, printing and PDF export.
- **Audio & Video Trimmer** cuts clips, mutes tracks and adjusts playback speed.
- **Merge PDFs** gained a preview for reordering individual pages before merging.
- **Home** gained featured carousels and a sound toggle. Horizontal lists fade at the edges to indicate more content.
- **Mobile tools** gained full-screen drawers and loading placeholders. Pages and drawers reset their scroll position when opened. Narrow screens keep toolbars, image previews and download controls in view.

### 2026-11-30

- **PDF Toolkit** gained a dedicated URL for each tool, form filling, signatures, watermarks, password protection, permissions and metadata editing. Auto-Redact PII flags sensitive information for review before export.
- **Handwriting tools** turn text or PDF content into handwriting and convert handwritten scans into cleaned or retyped PDFs.
- **Sound feedback** was added to inputs and tool controls.
- **URL Shortener** was hidden from the home page while `/url-shortener` remained available.
- **Image previews** gained an expanded view for inspecting results.

### 2026-11-11

- **Audio Converter** converts between MP3, M4A, WAV, OGG and FLAC in the browser.

### 2026-11-03

- **Image conversion** gained live file size previews.

### 2026-08-17

- **DOCX Converter** exports Word documents to PDF or Markdown, including images and tables. Word tables render as Markdown tables instead of raw HTML.

### 2026-08-16

- **Image Converter** added batch conversion to JPEG, PNG, WebP and multi-size ICO files.
- **Sitemap generation** now uses the tool registry. The Downloader card was hidden pending deployment of its download service.

### 2026-08-14

- **Home** gained tool search, category filters and animated tool cards.

### 2026-08-12

- **PDF Toolkit** replaced its four tabs with a launcher and added Image to PDF for combining images into one document.
- **PDF rendering** began loading fonts, character maps and WebAssembly assets from the same origin. Locked PDFs are detected before compression or image conversion, and switching tools mid-render releases temporary previews.
- **Single-file drop zones** use only the first file and warn when extra files are dropped.
- **Downloader** gained a dedicated page and a proxy for download requests.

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
