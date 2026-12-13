import { useFileToolActivity } from "@/hooks/useFileToolActivity";
import { ShieldCheck } from "lucide-react";
import { ImageCompressPanel } from "@/components/image/ImageCompressPanel";
import { ToolPageLayout } from "@/components/layout/ToolPageLayout";

export function ImageResizeCompressPage() {
  const [hasFiles, setHasFiles] = useFileToolActivity("/image-converter/resize-compress");

  return (
    <ToolPageLayout
      title="Image Resize & Compress"
      description="Shrink images under 2 MB, 1 MB, or 500 KB while keeping full resolution, or resize by dimensions and scale. 100% browser-side."
      shouldScroll
      className="max-w-7xl mx-auto w-full"
    >
      <div className="space-y-5">
        {!hasFiles && (
          <p className="flex items-start gap-2 rounded-2xl md:rounded-xl border border-border bg-card px-4 py-3 text-xs sm:text-sm">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>
              Every resize and compression runs entirely inside your browser. Your images are never
              uploaded, stored, or seen by anyone else.
            </span>
          </p>
        )}

        <ImageCompressPanel onActiveChange={setHasFiles} />
      </div>
    </ToolPageLayout>
  );
}
