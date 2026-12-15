import { trackToolUsed } from "@/lib/analytics";
import { useMemo, useState } from "react";
import { Check, Copy, Download, Expand, ExternalLink, X } from "lucide-react";
import { ImagePreviewDialog, type PreviewableImage } from "@/components/image/ImagePreviewDialog";
import { ToolPageLayout } from "@/components/layout/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  mapErrorCode,
  normalizeCobaltResponse,
  DOWNLOAD_MODES,
  VIDEO_QUALITIES,
  type CobaltResponse,
  type DownloadMode,
  type DownloadResult,
  type PickerItem,
  type VideoQuality,
} from "@/lib/downloader";

const MODE_LABELS: Record<DownloadMode, string> = {
  auto: "Video + audio",
  audio: "Audio only",
  mute: "Video, no audio",
};

function ForkNotice() {
  return (
    <div className="rounded-lg border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
      <p>
        A self-hosted fork of cobalt. Built on{" "}
        <a
          className="font-medium text-foreground underline underline-offset-4"
          href="https://github.com/imputnet/cobalt"
          target="_blank"
          rel="noreferrer noopener"
        >
          imputnet/cobalt
        </a>
        , running our own fork at{" "}
        <a
          className="font-medium text-foreground underline underline-offset-4"
          href="https://github.com/Mamik153/cobalt"
          target="_blank"
          rel="noreferrer noopener"
        >
          Mamik153/cobalt
        </a>
        . cobalt is AGPL-3.0; the instance&apos;s source is the fork linked here. Not affiliated
        with or endorsed by imputnet.
      </p>
      <p className="mt-2">
        Public content only. You are responsible for what you download and how you use it.
      </p>
    </div>
  );
}

function PickerGrid({
  items,
  onPreview,
}: {
  items: PickerItem[];
  onPreview: (index: number) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {items.map((item, index) => (
        <div
          key={`${item.url}-${index}`}
          className="group overflow-hidden rounded-lg border border-border bg-card transition-colors hover:border-foreground/40"
        >
          {item.type === "photo" ? (
            <button
              type="button"
              aria-label={`Preview Item ${index + 1}`}
              onClick={() => onPreview(index)}
              className="relative block aspect-square w-full overflow-hidden border-b border-border bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <img
                src={item.thumb ?? item.url}
                alt={`Gallery item ${index + 1}`}
                className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                loading="lazy"
              />
              <span className="pointer-events-none absolute right-2 top-2 inline-flex items-center gap-1 rounded-md border border-border bg-card/90 px-2 py-0.5 text-[11px] font-medium text-foreground shadow-sm backdrop-blur sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100">
                <Expand className="h-3 w-3" aria-hidden="true" />
                Preview
              </span>
            </button>
          ) : item.thumb ? (
            <div className="relative aspect-square w-full overflow-hidden border-b border-border bg-muted">
              <img
                src={item.thumb}
                alt={`Item ${index + 1}`}
                className="h-full w-full object-cover"
                loading="lazy"
              />
            </div>
          ) : (
            <div className="aspect-square w-full border-b border-border bg-muted" />
          )}

          <div className="flex items-center justify-between gap-2 p-2">
            <span className="truncate text-xs text-muted-foreground">
              Item {index + 1} · {item.type}
            </span>
            <a
              href={item.url}
              target="_blank"
              rel="noreferrer noopener"
              aria-label={`Open Item ${index + 1}`}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      ))}
    </div>
  );
}

export function DownloaderPage() {
  const [url, setUrl] = useState("");
  const [downloadMode, setDownloadMode] = useState<DownloadMode>("auto");
  const [videoQuality, setVideoQuality] = useState<VideoQuality>("1080");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<DownloadResult | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [previewIdx, setPreviewIdx] = useState<number | null>(null);

  const onSubmit = async () => {
    if (!url.trim() || isSubmitting) return;
    setIsSubmitting(true);
    trackToolUsed("downloader");
    setResult(null);
    setPreviewIdx(null);
    setCopiedUrl(false);
    try {
      const response = await fetch("/api/download", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: url.trim(), downloadMode, videoQuality }),
      });
      const data = (await response.json()) as CobaltResponse;
      setResult(normalizeCobaltResponse(data));
    } catch {
      setResult({
        kind: "error",
        code: "proxy.unreachable",
        message: mapErrorCode("proxy.unreachable"),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const photoItems = useMemo(() => {
    if (result?.kind !== "picker") return [];
    return result.items.filter((item) => item.type === "photo");
  }, [result]);

  const previewablePhotos = useMemo<PreviewableImage[]>(
    () =>
      photoItems.map((item, idx) => ({
        id: String(idx),
        name: `Item ${idx + 1}`,
        outputFilename: `Item ${idx + 1} (${photoItems.length} photos)`,
        outputUrl: item.url,
        subtitle: "Click Download to open or save original media",
      })),
    [photoItems],
  );

  const activePhoto =
    previewIdx !== null && previewIdx >= 0 && previewIdx < previewablePhotos.length
      ? previewablePhotos[previewIdx]
      : null;

  const copyDownloadUrl = async (targetUrl: string) => {
    await navigator.clipboard.writeText(targetUrl);
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 1800);
  };

  return (
    <ToolPageLayout
      title="Downloader"
      description="Paste a link to a public video, track, or gallery and get a direct download."
      shouldScroll
    >
      {!result && <ForkNotice />}

      <div className={result ? "grid gap-4 lg:grid-cols-12 items-start" : "space-y-4"}>
        <Card className={result ? "lg:col-span-5" : undefined}>
          <CardHeader>
            <CardTitle>Link</CardTitle>
            <CardDescription>Nothing is stored. The file downloads straight to you.</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                if (!isSubmitting && url.trim()) void onSubmit();
              }}
            >
              <Input
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://..."
                aria-label="Media URL"
              />

              <div className="flex flex-wrap gap-3">
                <div className="min-w-[10rem] flex-1 space-y-1">
                  <label className="text-xs text-muted-foreground" htmlFor="download-mode">
                    Mode
                  </label>
                  <Select
                    value={downloadMode}
                    onValueChange={(value) => setDownloadMode(value as DownloadMode)}
                  >
                    <SelectTrigger id="download-mode">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {DOWNLOAD_MODES.map((mode) => (
                        <SelectItem key={mode} value={mode}>
                          {MODE_LABELS[mode]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="min-w-[10rem] flex-1 space-y-1">
                  <label className="text-xs text-muted-foreground" htmlFor="video-quality">
                    Quality
                  </label>
                  <Select
                    value={videoQuality}
                    onValueChange={(value) => setVideoQuality(value as VideoQuality)}
                    disabled={downloadMode === "audio"}
                  >
                    <SelectTrigger id="video-quality">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {VIDEO_QUALITIES.map((quality) => (
                        <SelectItem key={quality} value={quality}>
                          {quality === "max" ? "Best available" : `${quality}p`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Button type="submit" disabled={isSubmitting || !url.trim()}>
                {isSubmitting ? "Resolving..." : "Get download"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {result && (
          <Card className="lg:col-span-7">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle>Result</CardTitle>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setResult(null);
                    setPreviewIdx(null);
                  }}
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {result.kind === "error" && (
                <p className="text-sm text-destructive" role="alert">
                  {result.message}
                </p>
              )}

              {result.kind === "single" && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button onClick={() => window.open(result.url, "_blank", "noopener")}>
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      {result.filename ? `Download ${result.filename}` : "Download"}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => void copyDownloadUrl(result.url)}
                    >
                      {copiedUrl ? (
                        <Check className="h-4 w-4 text-primary" aria-hidden="true" />
                      ) : (
                        <Copy className="h-4 w-4" aria-hidden="true" />
                      )}
                      {copiedUrl ? "Copied link" : "Copy link"}
                    </Button>
                  </div>
                  {!result.forcesDownload && (
                    <p className="text-xs text-muted-foreground">
                      This one comes straight from the source, so it may open in a new tab instead of
                      downloading. Save it from there if so.
                    </p>
                  )}
                </div>
              )}

              {result.kind === "picker" && (
                <PickerGrid
                  items={result.items}
                  onPreview={(idx) => {
                    const targetItem = result.items[idx];
                    const photoIdx = photoItems.indexOf(targetItem);
                    if (photoIdx >= 0) setPreviewIdx(photoIdx);
                  }}
                />
              )}
            </CardContent>
          </Card>
        )}
      </div>

      <ImagePreviewDialog
        item={activePhoto}
        hasPrev={previewIdx !== null && previewIdx > 0}
        hasNext={previewIdx !== null && previewIdx < previewablePhotos.length - 1}
        onPrev={() => previewIdx !== null && previewIdx > 0 && setPreviewIdx(previewIdx - 1)}
        onNext={() =>
          previewIdx !== null &&
          previewIdx < previewablePhotos.length - 1 &&
          setPreviewIdx(previewIdx + 1)
        }
        onClose={() => setPreviewIdx(null)}
        onDownload={(item) => {
          if (item.outputUrl) window.open(item.outputUrl, "_blank", "noopener");
        }}
        downloadLabel="Open / Download"
      />
    </ToolPageLayout>
  );
}
