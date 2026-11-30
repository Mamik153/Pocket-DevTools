import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export function ImageThumbnail({
  blob,
  alt = "Converted preview",
  className,
}: {
  blob: Blob;
  alt?: string;
  className?: string;
}) {
  const [url, setUrl] = useState<string>();

  useEffect(() => {
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);

  return (
    <img
      src={url}
      alt={alt}
      className={cn("h-12 w-12 shrink-0 rounded-md border border-border object-contain", className)}
    />
  );
}
