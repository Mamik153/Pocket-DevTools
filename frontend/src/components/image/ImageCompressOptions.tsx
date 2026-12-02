import { Lock, Unlock } from "lucide-react";
import { Label } from "@/components/ui/label";
import { NumberInput } from "@/components/ui/number-input";
import { Switch } from "@/components/ui/switch";
import { MAX_SVG_RENDER_PX } from "@/lib/image";
import {
  DIMENSION_PRESETS,
  QUICK_SIZE_PRESETS,
  type CompressOutputFormat,
  type CustomSizeUnit,
  type ImageCompressSettings,
  type ResizeMode,
} from "@/lib/imageCompress";
import { cn } from "@/lib/utils";

interface ImageCompressOptionsProps {
  settings: ImageCompressSettings;
  hasSvg: boolean;
  sidebar?: boolean;
  onChange: (patch: Partial<ImageCompressSettings>) => void;
}

const numberOrNull = (value: string): number | null => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

const FORMAT_OPTIONS: ReadonlyArray<{ id: CompressOutputFormat; label: string }> = [
  { id: "auto", label: "Auto" },
  { id: "jpeg", label: "JPEG" },
  { id: "webp", label: "WebP" },
  { id: "png", label: "PNG" },
];

const RESIZE_MODES: ReadonlyArray<{ id: ResizeMode; label: string }> = [
  { id: "original", label: "Keep Original" },
  { id: "dimensions", label: "Dimensions" },
  { id: "percentage", label: "Scale %" },
];

const SCALE_PERCENT_PRESETS = [25, 50, 75] as const;

export function ImageCompressOptions({
  settings,
  hasSvg,
  sidebar = false,
  onChange,
}: ImageCompressOptionsProps) {
  const updateResize = (patch: Partial<ImageCompressSettings["resize"]>) => {
    onChange({ resize: { ...settings.resize, ...patch } });
  };

  const isTargetMode = settings.sizePreset !== "manual";
  const activeTargetSummary =
    settings.sizePreset === "custom"
      ? `${settings.customTargetValue} ${settings.customTargetUnit.toUpperCase()}`
      : QUICK_SIZE_PRESETS.find((p) => p.id === settings.sizePreset)?.label.replace(/^Under\s+/i, "") ??
      "1 MB";

  const isPngForced = settings.outputFormat === "png";
  const supportsTransparency = settings.outputFormat !== "jpeg";

  return (
    <div
      className={cn(
        "rounded-2xl md:rounded-xl border border-border bg-card p-4 space-y-5",
        !sidebar && "grid gap-5 md:grid-cols-2 md:space-y-0",
      )}
    >
      {/* 1. Compression Target Selector */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-sm font-semibold">Compression Target</Label>
          {isTargetMode && settings.resize.mode === "original" && (
            <span className="rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-500 border border-emerald-300/50">
              Keeps resolution
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2" data-cuelume-theme="bubble">
          {QUICK_SIZE_PRESETS.map((preset) => {
            const active = settings.sizePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                data-cuelume-select=""
                aria-pressed={active}
                onClick={() => onChange({ sizePreset: preset.id })}
                className={cn(
                  "rounded-xl border px-3 py-2 text-xs font-semibold transition-all text-center",
                  active
                    ? "border-primary bg-primary text-primary-foreground shadow-xs"
                    : "border-border bg-secondary/35 text-foreground hover:bg-secondary/70",
                )}
              >
                {preset.label}
              </button>
            );
          })}

          <button
            type="button"
            data-cuelume-select=""
            aria-pressed={settings.sizePreset === "custom"}
            onClick={() => onChange({ sizePreset: "custom" })}
            className={cn(
              "rounded-xl border px-3 py-2 text-xs font-semibold transition-all text-center",
              settings.sizePreset === "custom"
                ? "border-primary bg-primary text-primary-foreground shadow-xs"
                : "border-border bg-secondary/35 text-foreground hover:bg-secondary/70",
            )}
          >
            Custom size
          </button>

          <button
            type="button"
            data-cuelume-select=""
            aria-pressed={settings.sizePreset === "manual"}
            onClick={() => onChange({ sizePreset: "manual" })}
            className={cn(
              "col-span-2 sm:col-span-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all text-center",
              settings.sizePreset === "manual"
                ? "border-primary bg-primary text-primary-foreground shadow-xs"
                : "border-border bg-secondary/35 text-foreground hover:bg-secondary/70",
            )}
          >
            Manual Quality %
          </button>
        </div>

        {settings.sizePreset === "custom" && (
          <div className="flex items-center gap-2 pt-1">
            <NumberInput
              aria-label="Custom target file size"
              min={10}
              max={50000}
              allowDecimal={settings.customTargetUnit === "mb"}
              emptyValue={100}
              value={settings.customTargetValue}
              onValueChange={(val) => onChange({ customTargetValue: val })}
              className="h-9 flex-1"
            />
            <div className="inline-flex rounded-lg border border-border bg-secondary/30 p-0.5 text-xs">
              {(["kb", "mb"] as const satisfies readonly CustomSizeUnit[]).map((unit) => (
                <button
                  key={unit}
                  type="button"
                  aria-pressed={settings.customTargetUnit === unit}
                  onClick={() =>
                    onChange({
                      customTargetUnit: unit,
                      customTargetValue:
                        unit === "mb"
                          ? Math.max(0.1, Number((settings.customTargetValue / 1000).toFixed(2)))
                          : Math.max(10, Math.round(settings.customTargetValue * 1000)),
                    })
                  }
                  className={cn(
                    "rounded-md px-2.5 py-1 font-semibold uppercase transition-colors",
                    settings.customTargetUnit === unit
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {unit}
                </button>
              ))}
            </div>
          </div>
        )}

        {settings.sizePreset === "manual" ? (
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between text-xs">
              <Label htmlFor="compress-manual-quality">Quality</Label>
              <span className="font-mono font-semibold tabular-nums text-foreground">
                {Math.round(settings.manualQuality * 100)}%
              </span>
            </div>
            <input
              id="compress-manual-quality"
              type="range"
              min={10}
              max={100}
              step={1}
              value={Math.round(settings.manualQuality * 100)}
              onChange={(event) => onChange({ manualQuality: Number(event.target.value) / 100 })}
              className="w-full accent-primary"
            />
          </div>
        ) : (
          <div className="space-y-2 pt-0.5">
            <p className="text-xs text-muted-foreground">
              Automatically finds the highest quality that stays under{" "}
              <span className="font-medium text-foreground">{activeTargetSummary}</span>
              {settings.resize.mode === "original" ? " without changing pixel resolution." : "."}
            </p>
            {isPngForced && (
              <p className="text-xs text-amber-600 dark:text-amber-400">
                PNG is lossless and ignores quality compression. Pick Auto, JPEG, or WebP to hit{" "}
                {activeTargetSummary} at full resolution.
              </p>
            )}
            <label className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-secondary/25 px-3 py-2 text-xs">
              <span className="text-muted-foreground">
                Downscale only if minimum quality still exceeds target
              </span>
              <Switch
                checked={settings.allowDownscaleFallback}
                onCheckedChange={(checked) => onChange({ allowDownscaleFallback: checked })}
              />
            </label>
          </div>
        )}
      </div>

      {/* 2. Resolution / Resize & Format */}
      <div className="space-y-4">
        <div className="space-y-2.5">
          <Label className="text-sm font-semibold">Resolution / Resize</Label>

          <div className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-secondary/35 p-1 text-xs">
            {RESIZE_MODES.map((mode) => {
              const active = settings.resize.mode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateResize({ mode: mode.id })}
                  className={cn(
                    "rounded-lg px-2 py-1.5 font-semibold transition-colors",
                    active
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>

          {settings.resize.mode === "original" && (
            <p className="text-xs text-muted-foreground">
              Original pixel width and height are preserved exactly.
            </p>
          )}

          {settings.resize.mode === "dimensions" && (
            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap gap-1.5">
                {DIMENSION_PRESETS.map((preset) => {
                  const active =
                    settings.resize.width === preset.maxWidth &&
                    settings.resize.height === preset.maxHeight &&
                    settings.resize.lockAspectRatio;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        updateResize({
                          width: preset.maxWidth,
                          height: preset.maxHeight,
                          lockAspectRatio: true,
                        })
                      }
                      className={cn(
                        "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                        active
                          ? "border-primary/50 bg-primary/10 text-primary"
                          : "border-border bg-secondary/30 text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <input
                  id="resize-width"
                  type="number"
                  min={1}
                  placeholder="Max width"
                  aria-label="Target width in pixels"
                  value={settings.resize.width ?? ""}
                  onChange={(event) => updateResize({ width: numberOrNull(event.target.value) })}
                  className="h-9 w-full rounded-md border border-border bg-transparent px-2.5 text-sm"
                />
                <button
                  type="button"
                  aria-pressed={settings.resize.lockAspectRatio}
                  aria-label={
                    settings.resize.lockAspectRatio ? "Unlock aspect ratio" : "Lock aspect ratio"
                  }
                  title={
                    settings.resize.lockAspectRatio
                      ? "Aspect ratio locked"
                      : "Aspect ratio unlocked"
                  }
                  onClick={() =>
                    updateResize({ lockAspectRatio: !settings.resize.lockAspectRatio })
                  }
                  className={cn(
                    "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border transition-colors",
                    settings.resize.lockAspectRatio
                      ? "border-primary/40 bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:text-foreground",
                  )}
                >
                  {settings.resize.lockAspectRatio ? (
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
                <input
                  id="resize-height"
                  type="number"
                  min={1}
                  placeholder="Max height"
                  aria-label="Target height in pixels"
                  value={settings.resize.height ?? ""}
                  onChange={(event) => updateResize({ height: numberOrNull(event.target.value) })}
                  className="h-9 w-full rounded-md border border-border bg-transparent px-2.5 text-sm"
                />
              </div>

              <label className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                <span>Allow enlarging smaller images</span>
                <Switch
                  checked={settings.resize.allowUpscale}
                  onCheckedChange={(checked) => updateResize({ allowUpscale: checked })}
                />
              </label>
            </div>
          )}

          {settings.resize.mode === "percentage" && (
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex gap-1.5">
                  {SCALE_PERCENT_PRESETS.map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => updateResize({ percentage: pct })}
                      className={cn(
                        "rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors",
                        settings.resize.percentage === pct
                          ? "border-primary/50 bg-primary/10 text-primary"
                          : "border-border bg-secondary/30 text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
                <span className="font-mono text-xs font-semibold tabular-nums">
                  {settings.resize.percentage}%
                </span>
              </div>
              <input
                type="range"
                aria-label="Scale percentage"
                min={10}
                max={200}
                step={5}
                value={settings.resize.percentage}
                onChange={(event) => updateResize({ percentage: Number(event.target.value) })}
                className="w-full accent-primary"
              />
            </div>
          )}
        </div>

        {/* 3. Output Format & Backdrop */}
        <div className="space-y-2.5 border-t border-border/60 pt-3.5">
          <Label className="text-sm font-semibold">Output Format</Label>
          <div className="grid grid-cols-4 gap-1 rounded-xl border border-border bg-secondary/35 p-1 text-xs">
            {FORMAT_OPTIONS.map((opt) => {
              const active = settings.outputFormat === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    const nextBackdrop =
                      opt.id === "jpeg" ? (settings.backdrop ?? "#ffffff") : settings.backdrop;
                    onChange({ outputFormat: opt.id, backdrop: nextBackdrop });
                  }}
                  className={cn(
                    "rounded-lg px-2 py-1.5 font-semibold transition-colors",
                    active
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {settings.outputFormat === "auto" && (
            <p className="text-xs text-muted-foreground">
              Keeps JPEG/WebP; converts opaque PNGs to JPEG and transparent ones to WebP when
              needed to hit your target size.
            </p>
          )}

          <div className="flex items-center justify-between gap-3 pt-1">
            <Label htmlFor="compress-backdrop" className="text-xs text-muted-foreground">
              Background fill
            </Label>
            <div className="flex items-center gap-2.5">
              <input
                id="compress-backdrop"
                type="color"
                value={settings.backdrop ?? "#ffffff"}
                disabled={settings.backdrop === null}
                onChange={(event) => onChange({ backdrop: event.target.value })}
                className="h-8 w-12 cursor-pointer rounded-md border border-border bg-transparent disabled:cursor-not-allowed disabled:opacity-40"
              />
              {supportsTransparency && (
                <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Switch
                    checked={settings.backdrop === null}
                    onCheckedChange={(transparent) =>
                      onChange({ backdrop: transparent ? null : "#ffffff" })
                    }
                  />
                  Transparent
                </label>
              )}
            </div>
          </div>
        </div>

        {hasSvg && (
          <div className="space-y-1.5 border-t border-border/60 pt-3">
            <Label htmlFor="compress-svg-size" className="text-xs font-medium">
              SVG render size (px)
            </Label>
            <NumberInput
              id="compress-svg-size"
              min={16}
              max={MAX_SVG_RENDER_PX}
              allowDecimal={false}
              emptyValue={16}
              value={settings.svgRenderSize}
              onValueChange={(val) => onChange({ svgRenderSize: val })}
              className="h-9 w-full"
            />
          </div>
        )}

        <p className="text-[11px] text-muted-foreground">
          EXIF &amp; GPS camera metadata are automatically stripped on re-encoded outputs.
        </p>
      </div>
    </div>
  );
}
