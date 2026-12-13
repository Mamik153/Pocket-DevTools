# Pocket DevTools (Formerly Markdown TTS Studio)

Pocket DevTools is a browser-first, multi-tool developer and productivity workspace.
It started as a markdown-to-speech app and evolved into a privacy-focused client-side suite covering Markdown to PDF (with built-in Web Speech API TTS), PDF & DOCX workflows, image/audio/video tools, finance calculators, and developer utilities.

>Note: The official hosted demo uses privacy-friendly cookie-free analytics to see which tools are most popular. Self-hosted instances have Umami tracking disabled by default.

## Major Shift

- **Then:** Single-purpose markdown + Python Coqui TTS server (`backend(legacy)`).
- **Now:** A unified, 100% client-side toolkit (`frontend/`) with optional serverless proxy endpoints (`api/`) and a `backend(legacy)` FastAPI server kept only for legacy short links, event metrics, and archival Coqui TTS endpoints.

## What You Get

- **PDF & Docs:** Markdown to PDF (live preview, Mermaid diagrams, print-ready export, and client-side Web Speech API TTS), a 14-tool PDF Toolkit, DOCX Converter, and Invoice / Receipt / Resume Builder.
- **Media & Images:** Image Toolkit (JPEG, PNG, WebP, ICO, resize & target-size compression), Audio Converter, and Audio & Video Trimmer powered locally via WebAssembly/FFmpeg and Canvas.
- **Developer, Code & Security:** JSON Toolkit, Prompt Improver, Regex Tester, JWT Decode, Password Generator, UUID Generator, Base64, URL Encoder/Decoder, Timestamp Converter, and QR & Barcode Generator.
- **Finance Calculators:** Split-Bill & Tip Calculator and Loan, EMI & Compound Interest Calculator.
- **Floating Productivity Widgets:** Top-right INR currency converter and multi-timezone world clock.

## Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Framer Motion, TanStack Router
- **Markdown & TTS:** `react-markdown`, `remark-gfm`, `rehype-highlight`, `mermaid`, browser Web Speech API (`window.speechSynthesis`)
- **PDF & Media Processing:** `@cantoo/pdf-lib`, `pdfjs-dist`, `tesseract.js`, `mammoth`, `turndown`, `@ffmpeg/ffmpeg`
- **Serverless API (`api/`):** Vercel edge/serverless functions (e.g. Cobalt media download proxy)
- **Legacy Backend (`backend(legacy)/`):** FastAPI (Python 3.11+), legacy Coqui TTS (`tts_models/en/ljspeech/tacotron2-DDC`), short links, and event metrics

## Project Structure

```text
.
├── frontend
│   ├── src/components
│   ├── src/hooks
│   ├── src/lib
│   ├── src/routes
│   └── src/config
├── api
│   ├── download.ts
│   └── download.test.ts
├── backend(legacy)
│   ├── app
│   ├── services
│   ├── dev.sh
│   └── requirements.txt
└── services
```

## Local Development

### Prerequisites

- Node.js 20+ (tested on Node 22/24) and npm
- Python 3.11+ *(optional — only needed for `backend(legacy)`)*

### Run Frontend

```bash
cd frontend
npm install
npm run dev
```

Optional environment config:

```bash
cp .env.example .env
```

`VITE_API_URL` defaults to `http://localhost:8000` (only used by legacy share-snapshot short links and metrics).

### Run Tests & Build

```bash
# Frontend unit tests (Vitest) and production build (includes tsc -b)
cd frontend
npm test
npm run build

# Root serverless API tests (Vitest)
npm install
npm test
```

### Run Legacy Backend (`backend(legacy)`)

> Only required if you want to run the legacy local URL shortener, metrics, or archival Coqui TTS server.

```bash
cd "backend(legacy)"
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
./dev.sh
```

Alternative (without activating venv):

```bash
cd "backend(legacy)"
.venv/bin/python -m uvicorn app.main:app --reload --port 8000
```

Health check:

```bash
curl http://localhost:8000/health
```

## Legacy Backend API Overview (`backend(legacy)`)

- `GET /health` - API health status
- `POST /api/short-links` - create short link
- `GET /api/short-links` - list recent short links
- `GET /api/short-links/{code}` - fetch short link metadata
- `DELETE /api/short-links` - clear short links
- `POST /api/metrics/events` - track product event
- `GET /api/metrics/events` - list event counters
- `GET /s/{code}` - redirect to original URL
- `POST /api/tts/jobs` *(legacy/unused)* - create Coqui TTS job from markdown
- `GET /api/tts/jobs/{job_id}` *(legacy/unused)* - get Coqui TTS job status
- `GET /api/tts/audio/{job_id}` *(legacy/unused)* - download generated WAV audio

## Frontend Tools

### PDF & Docs
- **Markdown to PDF** (`/markdown-to-pdf`, legacy `/audioscribe` redirects here)
- **PDF Toolkit** (`/pdf-toolkit`):
  - Merge PDFs (`/pdf-toolkit/merge-pdf`)
  - Split PDF (`/pdf-toolkit/split-pdf`)
  - Auto-Redact PII (`/pdf-toolkit/redact-pdf`)
  - Sign PDF (`/pdf-toolkit/sign-pdf`)
  - Fill PDF (`/pdf-toolkit/fill-pdf`)
  - Encrypt PDF (`/pdf-toolkit/encrypt-pdf`)
  - Unlock PDF (`/pdf-toolkit/unlock-pdf`)
  - Add Watermark to PDF (`/pdf-toolkit/watermark-pdf`)
  - Edit PDF Metadata (`/pdf-toolkit/edit-metadata`)
  - Compress PDF (`/pdf-toolkit/compress-pdf`)
  - PDF to Image (`/pdf-toolkit/pdf-to-image`)
  - Image to PDF (`/pdf-toolkit/image-to-pdf`)
  - Text to Handwriting (`/pdf-toolkit/text-to-handwriting`)
  - Handwriting to PDF (`/pdf-toolkit/handwriting-to-pdf`)
- **DOCX Converter** (`/docx-converter`, `/docx-converter/to-pdf`, `/docx-converter/to-markdown`)
- **Invoice, Receipt & Resume** (`/document-builder`)

### Audio, Video & Image
- **Image Toolkit** (`/image-converter`, `/image-converter/resize-compress`, `/image-converter/to-jpeg`, `/image-converter/to-png`, `/image-converter/to-webp`, `/image-converter/to-ico`)
- **Audio Converter** (`/audio-converter`)
- **Audio & Video Trimmer** (`/media-trimmer`)

### Code, Security, Finance & Utilities
- **JSON Toolkit**: `/json-compare` (primary), `/json-beautifier`, `/json-to-toon`
- **Prompt Improver** (`/prompt-improver`)
- **Regex Tester** (`/regex-tester`)
- **JWT Decode** (`/jwt-decode`)
- **Password Generator** (`/password-generator`)
- **UUID Generator** (`/uuid-generator`)
- **Base64 Encoder/Decoder** (`/base64`)
- **URL Encoder/Decoder** (`/url-encoder-decoder`)
- **URL Shortener** (`/url-shortener`)
- **Timestamp Converter** (`/timestamp-converter`)
- **QR & Barcode Generator** (`/qr-barcode-generator`)
- **Split-Bill & Tip Calculator** (`/bill-splitter`)
- **Loan, EMI & Compound Interest** (`/loan-emi-calculator`)
- **Downloader** (`/downloader`, hidden from home until `COBALT_API_URL` is configured)

Tool catalog: `frontend/src/config/tools.ts`
Routes: `frontend/src/router.tsx`

## Markdown to PDF & Web Speech TTS Flow

Everything runs client-side in the browser:

- **PDF Export (`frontend/src/lib/markdownPdf.ts`):** Clones the rendered `.markdown-viewer` preview into a print window (with a hidden iframe fallback if popups are blocked), injects app styles and a dedicated print stylesheet (`MARKDOWN_PRINT_STYLES`), and invokes `window.print()` so fonts, wrapped code blocks, Mermaid diagrams, and repeated table headers export cleanly.
- **Text-to-Speech (`frontend/src/lib/markdownTts.ts`, `frontend/src/lib/webSpeechTts.ts`):**
  - Sanitizes markdown into natural speech before calling the browser's **Web Speech API** (`window.speechSynthesis`), stripping `#` heading markers, ```` ``` ```` / `~~~` code fences, inline formatting (`**`, `*`, `_`, `~~`), frontmatter, HTML comments/tags, and URLs (speaking link labels cleanly and shortening bare URLs to hostnames).
  - Formats GFM tables with header-to-cell associations (`Row 1. Column: Value, ...`), summarizes Mermaid diagrams by type, and recursively sanitizes nested markdown fences.
  - Coalesces sections into fast, reliable chunks with native 1-ahead utterance queueing (`onstart` pre-queueing + stale-callback protection + silent-stall watchdog) and a compact viewport-fixed **Dynamic Island** pill player (`MarkdownTtsDynamicIsland`) featuring play/pause, section navigation, speed control (`0.75x`–`2x`), `Skip code blocks` toggle, and curated natural voices (`Rishi`, `Karen`, `Samantha`, `Tessa`).
- **Share Snapshot Support:**
  - Optional short links can be created for markdown snapshots (`/markdown-to-pdf?md=...&via=audioscribe-share`).
  - Events `audioscribe_share_created` and `audioscribe_share_opened` are tracked via `/api/metrics/events`. The names are legacy — `backend(legacy)/app/models.py` validates them with a `Literal`, so renaming requires a legacy backend deploy.

## PDF Toolkit Notes

`/pdf-toolkit` runs entirely in the browser — no PDF and no password is ever uploaded. Libraries load on demand (`@cantoo/pdf-lib`, `pdfjs-dist`, and `fflate` are dynamically imported from `frontend/src/lib/pdf.ts` and stay out of the initial bundle).

Two implementation notes worth keeping:

- Decrypting is not just `load({ password })` then `save()`. The original encryption dictionary survives as an orphaned object and the output reloads as encrypted, so `decryptPdf` deletes only that dictionary — deliberately leaving other orphaned objects alone — then verifies the result with a plain, optionless load before falling back to a page-level rebuild if still encrypted.
- Compression compares candidate sizes against the original and returns the original file when the candidate is not strictly smaller.

## Persistence Notes (`backend(legacy)`)

- Short links: `backend(legacy)/data/short_links.json`
- Event metrics: `backend(legacy)/data/event_metrics.json`
- `SHORTENER_BASE_URL` can override the generated short-link base URL.

## Community

- [CONTRIBUTING.md](CONTRIBUTING.md)
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)
- [SECURITY.md](SECURITY.md)

## License

MIT License. See [LICENSE](LICENSE).
