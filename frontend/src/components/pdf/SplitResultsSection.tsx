import { useState } from "react";
import {
  AlertTriangle,
  Download,
  Eye,
  FileArchive,
  FileText,
  LayoutGrid,
  List,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatBytes } from "@/lib/pdf";
import type { SplitOutputFile, SplitPageSpec } from "@/lib/pdfSplit";
import { cn } from "@/lib/utils";

interface SplitResultsSectionProps {
  outputs: readonly SplitOutputFile[];
  thumbnails: Readonly<Record<number, string>>;
  onPreview: (id: string) => void;
  onDownloadOne: (output: SplitOutputFile) => void;
  onDownloadAllZip: () => void;
  zipping: boolean;
  /** Optional mobile layout override (used inside mobile results drawer). */
  forceMobileCarousel?: boolean;
}

function SplitPageThumbGraphic({
  spec,
  thumbnailUrl,
}: {
  spec: SplitPageSpec;
  thumbnailUrl?: string;
}) {
  if (!thumbnailUrl) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-secondary/40 text-muted-foreground">
        <FileText className="h-6 w-6 opacity-50" aria-hidden="true" />
      </div>
    );
  }

  // Visually reflect half-page middle splits and user rotation on the card thumbnail.
  const clipStyle: React.CSSProperties = {};
  if (spec.half === "left") {
    const pct = Math.round((spec.splitRatio ?? 0.5) * 100);
    clipStyle.clipPath = `inset(0 ${100 - pct}% 0 0)`;
  } else if (spec.half === "right") {
    const pct = Math.round((spec.splitRatio ?? 0.5) * 100);
    clipStyle.clipPath = `inset(0 0 0 ${pct}%)`;
  } else if (spec.half === "top") {
    const pct = Math.round((spec.splitRatio ?? 0.5) * 100);
    clipStyle.clipPath = `inset(0 0 ${100 - pct}% 0)`;
  } else if (spec.half === "bottom") {
    const pct = Math.round((spec.splitRatio ?? 0.5) * 100);
    clipStyle.clipPath = `inset(${pct}% 0 0 0)`;
  }

  if (spec.rotationDelta !== 0) {
    clipStyle.transform = `rotate(${spec.rotationDelta}deg)`;
  }

  return (
    <img
      src={thumbnailUrl}
      alt={`Original page ${spec.originalPageNumber}`}
      style={clipStyle}
      draggable={false}
      className="h-full w-full select-none object-contain transition-transform duration-200"
    />
  );
}

function SplitOutputCard({
  output,
  index,
  total,
  thumbnails,
  onPreview,
  onDownloadOne,
  className,
}: {
  output: SplitOutputFile;
  index: number;
  total: number;
  thumbnails: Readonly<Record<number, string>>;
  onPreview: (id: string) => void;
  onDownloadOne: (output: SplitOutputFile) => void;
  className?: string;
}) {
  const firstSpec = output.pages[0];
  const secondSpec = output.pages.length > 1 ? output.pages[1] : undefined;

  return (
    <article
      className={cn(
        "group flex flex-col overflow-hidden rounded-2xl border border-border/80 bg-card shadow-xs transition-colors hover:border-primary/40",
        className,
      )}
    >
      {/* Thumbnail Stage */}
      <button
        type="button"
        onClick={() => onPreview(output.id)}
        aria-label={`Preview ${output.fileName}`}
        className="relative flex aspect-[4/3] w-full items-center justify-center gap-1.5 overflow-hidden border-b border-border/60 bg-secondary/25 p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="absolute left-2.5 top-2.5 z-10 rounded-full bg-background/90 px-2 py-0.5 text-[10px] font-bold text-foreground shadow-2xs backdrop-blur-xs tabular-nums">
          {index + 1} / {total}
        </span>

        {output.exceedsLimit && (
          <span
            title="This single page exceeds your target file size limit"
            className="absolute right-2.5 top-2.5 z-10 inline-flex items-center gap-1 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-slate-950 shadow-2xs"
          >
            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
            Over limit
          </span>
        )}

        <div className="relative flex h-full w-full items-center justify-center gap-2">
          {firstSpec && (
            <div className="h-full max-w-[68%] overflow-hidden rounded-lg border border-border/70 bg-white p-1 shadow-xs transition-transform duration-200 group-hover:scale-[1.02]">
              <SplitPageThumbGraphic
                spec={firstSpec}
                thumbnailUrl={thumbnails[firstSpec.originalPageNumber]}
              />
            </div>
          )}
          {secondSpec && (
            <div className="hidden sm:block h-[86%] max-w-[42%] overflow-hidden rounded-lg border border-border/70 bg-white/95 p-1 opacity-85 shadow-2xs">
              <SplitPageThumbGraphic
                spec={secondSpec}
                thumbnailUrl={thumbnails[secondSpec.originalPageNumber]}
              />
            </div>
          )}
        </div>

        <span className="pointer-events-none absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full border border-border/80 bg-card/95 px-2.5 py-1 text-[11px] font-semibold text-foreground shadow-xs backdrop-blur-xs sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100">
          <Eye className="h-3 w-3 text-primary" aria-hidden="true" />
          Preview
        </span>
      </button>

      {/* Details + Actions */}
      <div className="flex flex-1 flex-col justify-between gap-2.5 p-3">
        <div className="min-w-0 space-y-0.5">
          <p className="truncate text-xs font-bold text-foreground" title={output.fileName}>
            {output.fileName}
          </p>
          <p className="truncate text-[11px] text-muted-foreground tabular-nums">
            {output.rangeLabel} · {output.pageCount} page{output.pageCount === 1 ? "" : "s"} ·{" "}
            <span className="font-semibold text-foreground/80">
              {formatBytes(output.bytes.length)}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 flex-1 rounded-xl text-xs"
            onClick={() => onPreview(output.id)}
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            Preview
          </Button>
          <Button
            type="button"
            size="sm"
            className="h-8 flex-1 rounded-xl text-xs"
            onClick={() => onDownloadOne(output)}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Save
          </Button>
        </div>
      </div>
    </article>
  );
}

export function SplitResultsSection({
  outputs,
  thumbnails,
  onPreview,
  onDownloadOne,
  onDownloadAllZip,
  zipping,
  forceMobileCarousel = false,
}: SplitResultsSectionProps) {
  const [mobileView, setMobileView] = useState<"carousel" | "list">("carousel");

  if (outputs.length === 0) return null;

  const totalBytes = outputs.reduce((sum, item) => sum + item.bytes.length, 0);

  return (
    <section aria-label="Split PDF outputs" className="space-y-3.5">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <h3 className="text-sm font-bold tracking-tight text-foreground sm:text-base">
            Ready to Download ({outputs.length} PDF{outputs.length === 1 ? "" : "s"})
          </h3>
          <p className="text-xs text-muted-foreground tabular-nums">
            Total {formatBytes(totalBytes)} · Tap any card to preview pages before saving
          </p>
        </div>

        <div className="flex items-center gap-2">
          {outputs.length > 1 && (
            <div className="inline-flex rounded-xl border border-border bg-secondary/40 p-0.5 md:hidden">
              <button
                type="button"
                onClick={() => setMobileView("carousel")}
                aria-label="Horizontal swipe cards"
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold",
                  mobileView === "carousel"
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground",
                )}
              >
                <LayoutGrid className="h-3 w-3" />
                Swipe
              </button>
              <button
                type="button"
                onClick={() => setMobileView("list")}
                aria-label="Vertical compact list"
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold",
                  mobileView === "list"
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground",
                )}
              >
                <List className="h-3 w-3" />
                List
              </button>
            </div>
          )}

          {outputs.length > 1 && !forceMobileCarousel && (
            <Button
              type="button"
              size="sm"
              disabled={zipping}
              onClick={onDownloadAllZip}
              className="hidden sm:inline-flex h-9 rounded-xl"
            >
              {zipping ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <FileArchive className="h-4 w-4" aria-hidden="true" />
              )}
              Download All as ZIP ({outputs.length})
            </Button>
          )}
        </div>
      </div>

      {/* Mobile: Horizontal Snap Scroll Carousel (for multi-output like 1 -> 12 PDFs) or Compact List */}
      <div className="md:hidden">
        {outputs.length > 1 && mobileView === "carousel" ? (
          <div className="space-y-2">
            <div className="-mx-3.5 flex gap-3 overflow-x-auto snap-x snap-mandatory hide-scrollbar px-3.5 scroll-px-3.5 pb-2 scroll-fade-x">
              {outputs.map((output, idx) => (
                <SplitOutputCard
                  key={output.id}
                  output={output}
                  index={idx}
                  total={outputs.length}
                  thumbnails={thumbnails}
                  onPreview={onPreview}
                  onDownloadOne={onDownloadOne}
                  className="w-[78vw] max-w-[296px] shrink-0 snap-center"
                />
              ))}
            </div>
            <p className="text-center text-[11px] font-medium text-muted-foreground">
              Swipe horizontally to preview all {outputs.length} split PDFs
            </p>
          </div>
        ) : outputs.length === 1 ? (
          <SplitOutputCard
            output={outputs[0]}
            index={0}
            total={1}
            thumbnails={thumbnails}
            onPreview={onPreview}
            onDownloadOne={onDownloadOne}
          />
        ) : (
          <div className="divide-y divide-border/60 rounded-2xl border border-border bg-card">
            {outputs.map((output, idx) => (
              <div key={output.id} className="flex items-center gap-3 p-3">
                <button
                  type="button"
                  onClick={() => onPreview(output.id)}
                  className="relative h-14 w-11 shrink-0 overflow-hidden rounded-lg border border-border bg-white p-0.5"
                  aria-label={`Preview ${output.fileName}`}
                >
                  {output.pages[0] && (
                    <SplitPageThumbGraphic
                      spec={output.pages[0]}
                      thumbnailUrl={thumbnails[output.pages[0].originalPageNumber]}
                    />
                  )}
                </button>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-foreground">
                    #{idx + 1} · {output.fileName}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground tabular-nums">
                    {output.rangeLabel} · {formatBytes(output.bytes.length)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 rounded-xl"
                    aria-label={`Preview ${output.fileName}`}
                    onClick={() => onPreview(output.id)}
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    className="h-8 w-8 rounded-xl"
                    aria-label={`Download ${output.fileName}`}
                    onClick={() => onDownloadOne(output)}
                  >
                    <Download className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {outputs.length > 1 && !forceMobileCarousel && (
          <Button
            type="button"
            className="mt-3 h-11 w-full rounded-2xl"
            disabled={zipping}
            onClick={onDownloadAllZip}
          >
            {zipping ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <FileArchive className="h-4 w-4" aria-hidden="true" />
            )}
            Download All as ZIP ({outputs.length} PDFs)
          </Button>
        )}
      </div>

      {/* Desktop: Responsive Grid */}
      <div className="hidden md:grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {outputs.map((output, idx) => (
          <SplitOutputCard
            key={output.id}
            output={output}
            index={idx}
            total={outputs.length}
            thumbnails={thumbnails}
            onPreview={onPreview}
            onDownloadOne={onDownloadOne}
          />
        ))}
      </div>
    </section>
  );
}
