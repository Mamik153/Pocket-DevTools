import { ToolLinks } from "@/components/home/ToolCard";
import type { ToolId } from "@/config/tools";

const sections = [
  { title: "Organize & convert", ids: ["pdf-merge", "pdf-split", "pdf-compress", "pdf-to-image", "image-to-pdf"] },
  { title: "Sign & edit", ids: ["pdf-sign", "pdf-fill", "pdf-watermark", "pdf-metadata"] },
  { title: "Privacy & permissions", ids: ["pdf-redact", "pdf-encrypt", "pdf-unlock"] },
  { title: "Handwriting & scans", ids: ["text-to-handwriting", "handwriting-to-pdf"] },
] as const satisfies readonly { title: string; ids: readonly ToolId[] }[];

export function PdfToolkit() {
  return (
    <div className="space-y-6">
      {sections.map(({ title, ids }) => (
        <section className="space-y-2" key={title}>
          <h2 className="text-xl font-bold tracking-tight">{title}</h2>
          <ToolLinks ids={ids} />
        </section>
      ))}
    </div>
  );
}
