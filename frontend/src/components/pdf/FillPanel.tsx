import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Loader2, Lock, X } from "lucide-react";
import { FileDropzone, type AcceptedFile } from "@/components/common/FileDropzone";
import { PanelToolbar } from "@/components/common/PanelToolbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  downloadBytes,
  fillPdfForm,
  formatBytes,
  inspectPdf,
  inspectPdfFormFields,
  renderPdfPagesWithMetrics,
  type PdfFormFieldInfo,
  type PreviewPage,
} from "@/lib/pdf";

export function FillPanel({ onActiveChange }: { onActiveChange?: (active: boolean) => void } = {}) {
  const [file, setFile] = useState<AcceptedFile | null>(null);
  useEffect(() => {
    onActiveChange?.(file !== null);
  }, [file, onActiveChange]);
  const [fields, setFields] = useState<PdfFormFieldInfo[]>([]);
  const [values, setValues] = useState<Record<string, string | boolean | string[]>>({});
  const [pages, setPages] = useState<PreviewPage[]>([]);
  const [activePageIdx, setActivePageIdx] = useState(0);
  const [lockAnswers, setLockAnswers] = useState(true);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => () => pages.forEach((p) => URL.revokeObjectURL(p.url)), [pages]);

  const onAccept = useCallback(async ([accepted]: AcceptedFile[]) => {
    const requestId = ++requestIdRef.current;
    setFile(accepted);
    setFields([]);
    setValues({});
    setPages([]);
    setActivePageIdx(0);
    setFailure(null);
    setLoading(true);

    try {
      const info = await inspectPdf(accepted.bytes);
      if (requestId !== requestIdRef.current) return;
      if (info.isEncrypted) {
        setFailure("This PDF is locked. Unlock it in the Unlock tool first.");
        return;
      }

      const [foundFields, renderedPages] = await Promise.all([
        inspectPdfFormFields(accepted.bytes),
        renderPdfPagesWithMetrics(accepted.bytes, { dpi: 120 }),
      ]);
      if (requestId !== requestIdRef.current) {
        renderedPages.forEach((p) => URL.revokeObjectURL(p.url));
        return;
      }

      const initialValues: Record<string, string | boolean | string[]> = {};
      for (const field of foundFields) {
        initialValues[field.name] = field.value;
      }
      setFields(foundFields);
      setValues(initialValues);
      setPages(renderedPages);
    } catch {
      if (requestId !== requestIdRef.current) return;
      setFailure("Could not inspect form fields in this PDF. It may be corrupt.");
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, []);

  const setFieldValue = (name: string, next: string | boolean | string[]) => {
    setValues((prev) => ({ ...prev, [name]: next }));
  };

  const onExport = async () => {
    if (!file) return;
    setSaving(true);
    setFailure(null);
    try {
      const out = await fillPdfForm(file.bytes, values, { flatten: lockAnswers });
      downloadBytes(out, `${lockAnswers ? "filled-locked" : "filled"}-${file.name}`);
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "Could not save filled PDF.");
    } finally {
      setSaving(false);
    }
  };

  const currentPage = pages[activePageIdx];

  if (!file) {
    return (
      <div className="space-y-4">
        <FileDropzone label="Drop a fillable PDF here, or click to choose" onAccept={(files) => void onAccept(files)} />
        {failure && (
          <p role="alert" className="text-sm text-destructive">
            {failure}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PanelToolbar
        summary={
          <div className="min-w-0 text-sm">
            <span className="break-words font-medium">{file.name}</span>{" "}
            <span className="text-xs text-muted-foreground tabular-nums">
              · {formatBytes(file.size)}
              {fields.length > 0 ? ` · ${fields.length} field${fields.length === 1 ? "" : "s"}` : ""}
            </span>
          </div>
        }
        secondaryActions={
          <>
            <FileDropzone compact label="Change PDF" onAccept={(files) => void onAccept(files)} />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="sm:border-transparent sm:bg-transparent sm:shadow-none sm:hover:bg-secondary/50"
              onClick={() => {
                requestIdRef.current += 1;
                setFile(null);
                setFields([]);
                setValues({});
                setPages([]);
                setActivePageIdx(0);
                setFailure(null);
              }}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </Button>
          </>
        }
        primaryAction={
          fields.length > 0 && pages.length > 0 ? (
            <Button
              size="sm"
              className="h-10 sm:h-9"
              onClick={() => void onExport()}
              disabled={saving}
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4" aria-hidden="true" />
              )}
              {saving ? "Saving…" : lockAnswers ? "Download locked PDF" : "Download filled PDF"}
            </Button>
          ) : undefined
        }
      />

      {loading && (
        <div
          role="status"
          aria-busy="true"
          aria-label="Reading form fields"
          className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start"
        >
          <span className="sr-only">Reading form fields</span>
          <Skeleton className="h-[420px] w-full rounded-2xl lg:col-span-7" />
          <div className="space-y-3 rounded-2xl border border-border bg-card p-4 lg:col-span-5">
            <Skeleton className="h-5 w-36 rounded-lg" />
            <Skeleton className="h-10 w-full rounded-xl" />
            <Skeleton className="h-10 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
        </div>
      )}

      {failure && (
        <p role="alert" className="text-sm text-destructive">
          {failure}
        </p>
      )}

      {file && pages.length > 0 && !loading && fields.length === 0 && (
        <div className="rounded-xl border border-border bg-card px-4 py-4 text-sm text-muted-foreground">
          <p className="font-medium text-foreground [overflow-wrap:anywhere]">No fillable AcroForm fields found in {file.name}.</p>
          <p className="mt-1">
            This PDF looks like a flat document without interactive form fields. If you want
            to place text or signatures on a flat PDF, try the <strong>Sign PDF</strong> tool.
          </p>
        </div>
      )}

      {file && pages.length > 0 && fields.length > 0 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* Interactive Page Preview with Overlaid Inputs */}
          <div className="space-y-3 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm">
              <span className="truncate font-medium">
                {file.name}{" "}
                <span className="text-xs font-normal text-muted-foreground tabular-nums">
                  ({formatBytes(file.size)})
                </span>
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={activePageIdx === 0}
                  onClick={() => setActivePageIdx((i) => Math.max(0, i - 1))}
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="px-2 text-xs text-muted-foreground tabular-nums">
                  Page {activePageIdx + 1} / {pages.length}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={activePageIdx >= pages.length - 1}
                  onClick={() => setActivePageIdx((i) => Math.min(pages.length - 1, i + 1))}
                  aria-label="Next page"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {currentPage && (
              <div className="relative overflow-hidden rounded-xl border border-border bg-white shadow-sm">
                <img
                  src={currentPage.url}
                  alt={`Page ${currentPage.pageNumber}`}
                  className="block w-full h-auto select-none"
                />

                {/* Interactive overlays positioned on top of each widget on this page */}
                {fields.map((field) =>
                  field.widgets
                    .filter((w) => w.pageNumber === currentPage.pageNumber)
                    .map((widget, wIdx) => {
                      const style: React.CSSProperties = {
                        left: `${widget.xPct * 100}%`,
                        top: `${widget.yPct * 100}%`,
                        width: `${widget.widthPct * 100}%`,
                        height: `${widget.heightPct * 100}%`,
                      };
                      const val = values[field.name];

                      if (field.type === "checkbox") {
                        return (
                          <button data-cuelume-tap=""
                            key={`${field.name}-${wIdx}`}
                            type="button"
                            aria-label={field.name}
                            onClick={() => setFieldValue(field.name, !val)}
                            style={style}
                            className={`absolute flex items-center justify-center rounded-[2px] border transition-colors ${
                              val
                                ? "border-primary bg-primary/20 text-primary"
                                : "border-primary/50 bg-sky-500/10 hover:bg-sky-500/20"
                            }`}
                          >
                            {val ? <span className="text-xs font-bold leading-none">✓</span> : null}
                          </button>
                        );
                      }

                      if (field.type === "dropdown") {
                        const emptySentinel = "__empty__";
                        const currentVal = typeof val === "string" && val !== "" ? val : emptySentinel;
                        return (
                          <Select
                            key={`${field.name}-${wIdx}`}
                            value={currentVal}
                            onValueChange={(next) =>
                              setFieldValue(field.name, next === emptySentinel ? "" : next)
                            }
                          >
                            <SelectTrigger
                              aria-label={field.name}
                              style={style}
                              className="absolute h-auto min-h-0 rounded-[2px] border-primary/50 bg-sky-50/90 px-1 py-0 text-[11px] text-slate-900 focus:ring-1"
                            >
                              <SelectValue placeholder="—" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value={emptySentinel}>—</SelectItem>
                              {field.options.map((opt) => (
                                <SelectItem key={opt} value={opt}>
                                  {opt}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        );
                      }

                      if (field.type === "text" && field.multiline) {
                        return (
                          <textarea
                            data-cuelume-type=""
                            data-cuelume-theme="bubble"
                            key={`${field.name}-${wIdx}`}
                            aria-label={field.name}
                            value={typeof val === "string" ? val : ""}
                            onChange={(e) => setFieldValue(field.name, e.target.value)}
                            style={style}
                            className="absolute resize-none rounded-[2px] border border-primary/50 bg-sky-50/85 px-1 py-0.5 text-[11px] leading-tight text-slate-900 focus:border-primary focus:bg-white focus:outline-none"
                          />
                        );
                      }

                      if (field.type === "text") {
                        return (
                          <input
                            key={`${field.name}-${wIdx}`}
                            type="text"
                            data-cuelume-type=""
                            data-cuelume-theme="bubble"
                            aria-label={field.name}
                            value={typeof val === "string" ? val : ""}
                            onChange={(e) => setFieldValue(field.name, e.target.value)}
                            style={style}
                            className="absolute rounded-[2px] border border-primary/50 bg-sky-50/85 px-1 text-[11px] text-slate-900 focus:border-primary focus:bg-white focus:outline-none"
                          />
                        );
                      }

                      return null;
                    }),
                )}
              </div>
            )}
          </div>

          {/* Right: Structured Form Field List + Lock & Export */}
          <div className="space-y-4 rounded-xl border border-border bg-card p-4 lg:col-span-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">
                Form fields <span className="text-muted-foreground font-normal">({fields.length})</span>
              </h3>
            </div>

            <div className="max-h-[28rem] space-y-3 overflow-y-auto pr-1">
              {fields.map((field) => {
                const val = values[field.name];
                const firstPage = field.widgets[0]?.pageNumber;

                return (
                  <div key={field.name} className="space-y-1.5 rounded-lg border border-border/70 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor={`field-${field.name}`} className="text-xs font-medium break-all">
                        {field.name}
                      </Label>
                      {firstPage && (
                        <button data-cuelume-tap=""
                          type="button"
                          onClick={() => setActivePageIdx(firstPage - 1)}
                          className="shrink-0 rounded bg-secondary px-1.5 py-0.5 text-[10px] text-muted-foreground hover:text-foreground"
                        >
                          p.{firstPage}
                        </button>
                      )}
                    </div>

                    {field.type === "text" && field.multiline && (
                      <Textarea
                        id={`field-${field.name}`}
                        style={{ height: "6rem" }}
                        value={typeof val === "string" ? val : ""}
                        onChange={(e) => setFieldValue(field.name, e.target.value)}
                      />
                    )}

                    {field.type === "text" && !field.multiline && (
                      <Input
                        id={`field-${field.name}`}
                        value={typeof val === "string" ? val : ""}
                        onChange={(e) => setFieldValue(field.name, e.target.value)}
                      />
                    )}

                    {field.type === "checkbox" && (
                      <div className="flex items-center gap-2 pt-0.5">
                        <Switch
                          id={`field-${field.name}`}
                          checked={Boolean(val)}
                          onCheckedChange={(checked) => setFieldValue(field.name, checked)}
                        />
                        <span className="text-xs text-muted-foreground">
                          {val ? "Checked" : "Unchecked"}
                        </span>
                      </div>
                    )}

                    {field.type === "radio" && (
                      <Select
                        value={typeof val === "string" ? val : ""}
                        onValueChange={(next) => setFieldValue(field.name, next)}
                      >
                        <SelectTrigger id={`field-${field.name}`}>
                          <SelectValue placeholder="Choose option" />
                        </SelectTrigger>
                        <SelectContent>
                          {field.options.map((opt) => (
                            <SelectItem key={opt} value={opt}>
                              {opt}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}

                    {(field.type === "dropdown" || field.type === "optionlist") && (
                      <Select
                        value={Array.isArray(val) ? (val[0] ?? "") : String(val ?? "")}
                        onValueChange={(next) => setFieldValue(field.name, next)}
                      >
                        <SelectTrigger id={`field-${field.name}`}>
                          <SelectValue placeholder="Choose option" />
                        </SelectTrigger>
                        <SelectContent>
                          {field.options.map((opt) => (
                            <SelectItem key={opt} value={opt}>
                              {opt}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex items-start justify-between gap-3 rounded-lg border border-border/80 bg-secondary/25 px-3 py-2.5">
              <div className="space-y-0.5">
                <Label htmlFor="fill-lock" className="flex items-center gap-1.5 text-sm font-medium cursor-pointer">
                  <Lock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  Lock answers (flatten form)
                </Label>
                <p className="text-xs text-muted-foreground">
                  Bakes your answers directly into the page so they show reliably in every viewer
                  and cannot be altered.
                </p>
              </div>
              <Switch id="fill-lock" checked={lockAnswers} onCheckedChange={setLockAnswers} />
            </div>

            <Button className="w-full" onClick={() => void onExport()} disabled={saving}>
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4" aria-hidden="true" />
              )}
              {saving ? "Saving PDF…" : lockAnswers ? "Download locked PDF" : "Download filled PDF"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
