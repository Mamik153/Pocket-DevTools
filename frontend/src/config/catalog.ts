import { tools, type ToolDefinition, type ToolId } from "./tools";

export const categories = [
  { id: "docs", title: "PDF & Documents", ids: ["pdf-toolkit", "markdown-to-pdf", "docx-converter", "document-builder"] },
  { id: "media", title: "Image, Audio & Video", ids: ["image-converter", "audio-converter", "media-trimmer"] },
  { id: "code", title: "Code & AI", ids: ["json-compare", "prompt-improver", "regex-tester"] },
  { id: "finance", title: "Finance", ids: ["bill-splitter", "loan-emi-calculator"] },
  { id: "security", title: "Security & IDs", ids: ["password-generator", "jwt-decode", "uuid-generator"] },
  { id: "web", title: "Web, QR & Time", ids: ["qr-barcode-generator", "timestamp-converter", "base64", "url-encoder-decoder"] },
] as const satisfies readonly { id: string; title: string; ids: readonly ToolId[] }[];

export type Category = (typeof categories)[number];

export function categoryFor(tool: ToolDefinition): Category {
  return categories.find(({ ids }) => ids.some((id) =>
    id === tool.id || tool.path.startsWith(byId(id).path + "/")
  )) ?? categories[categories.length - 1];
}

export const captions: Partial<Record<ToolId, string>> = {
  "pdf-toolkit": "Merge, sign and edit PDFs",
  "markdown-to-pdf": "Preview and export Markdown",
  "docx-converter": "Word to PDF or Markdown",
  "document-builder": "Create ready-to-print documents",
  "image-converter": "Resize and convert images",
  "audio-converter": "MP3, WAV, FLAC and more",
  "media-trimmer": "Trim clips and adjust speed",
  "json-compare": "Format, compare and debug",
  "prompt-improver": "Refine prompts for AI models",
  "regex-tester": "Test patterns and view matches",
  "bill-splitter": "Share expenses and tips",
  "loan-emi-calculator": "Plan payments and savings",
  "password-generator": "Create secure passwords",
  "jwt-decode": "Inspect headers and claims",
  "uuid-generator": "Generate IDs in batches",
  "qr-barcode-generator": "Links, Wi-Fi and payments",
  "timestamp-converter": "Epoch to local time and back",
  "pdf-merge": "Combine files in any order",
  "pdf-split": "Split by page, size or bookmark",
  "pdf-redact": "Find and hide sensitive details",
  "pdf-sign": "Draw, type or upload a signature",
  "pdf-fill": "Complete and lock form fields",
  "pdf-encrypt": "Set a password and permissions",
  "pdf-unlock": "Remove a known password",
  "pdf-compress": "Reduce file size",
  "pdf-watermark": "Stamp text across pages",
  "pdf-metadata": "Edit author, title and dates",
  "pdf-to-image": "Save pages as PNG or JPEG",
  "image-to-pdf": "Combine images into a PDF",
  "text-to-handwriting": "Turn text into handwritten notes",
  "handwriting-to-pdf": "Clean scans or extract typed text",
  "image-resize-compress": "Set dimensions or a size limit",
  "image-to-jpeg": "Smaller files for photos",
  "image-to-png": "Keep transparent backgrounds",
  "image-to-webp": "Optimize images for the web",
  "image-to-ico": "Make a multi-size favicon",
  "docx-to-pdf": "Preserve fonts and page breaks",
  "docx-to-markdown": "Keep headings, tables and links",
  base64: "Convert Base64 and UTF-8 text",
  "url-encoder-decoder": "Escape or restore URL text",
};

export function byId(id: ToolId) {
  return tools.find((tool) => tool.id === id)!;
}

// Include actions inside visible toolkits, but respect hidden standalone tools.
const searchable = tools.filter((tool) =>
  tool.showOnHome !== false || tools.some((parent) =>
    parent.showOnHome !== false && tool.path.startsWith(parent.path + "/")
  )
);

export function searchTools(query: string): ToolDefinition[] {
  const words = query.toLowerCase().trim().split(/\s+/);
  const titleMatch = (tool: ToolDefinition) => words.every((word) => tool.name.toLowerCase().includes(word));
  return searchable.filter((tool) => {
    const text = [tool.name, tool.description, captions[tool.id], ...(tool.metaKeywords ?? [])].join(" ").toLowerCase();
    return words.every((word) => text.includes(word));
  }).sort((a, b) => Number(titleMatch(b)) - Number(titleMatch(a)));
}
