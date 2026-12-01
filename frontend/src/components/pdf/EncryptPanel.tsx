import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Eye, EyeOff, Loader2, Lock, ShieldCheck, X } from "lucide-react";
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
import {
  downloadBytes,
  encryptPdf,
  formatBytes,
  inspectPdf,
  type EncryptPdfPermissions,
} from "@/lib/pdf";

const DEFAULT_PERMISSIONS: EncryptPdfPermissions = {
  printing: "highResolution",
  copying: false,
  modifying: false,
  annotating: true,
  fillingForms: true,
  contentAccessibility: true,
  documentAssembly: false,
};

export function EncryptPanel({ onActiveChange }: { onActiveChange?: (active: boolean) => void } = {}) {
  const [file, setFile] = useState<AcceptedFile | null>(null);
  useEffect(() => {
    onActiveChange?.(file !== null);
  }, [file, onActiveChange]);
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [userPassword, setUserPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [permissions, setPermissions] = useState<EncryptPdfPermissions>(DEFAULT_PERMISSIONS);
  const [working, setWorking] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [resultBytes, setResultBytes] = useState<Uint8Array | null>(null);
  const requestIdRef = useRef(0);

  const onAccept = useCallback(async ([accepted]: AcceptedFile[]) => {
    const requestId = ++requestIdRef.current;
    setFile(accepted);
    setPageCount(null);
    setFailure(null);
    setResultBytes(null);
    try {
      const info = await inspectPdf(accepted.bytes);
      if (requestId !== requestIdRef.current) return;
      if (info.isEncrypted) {
        setFailure("This PDF is already encrypted. Unlock it in the Unlock tool first.");
        return;
      }
      setPageCount(info.pageCount);
    } catch {
      if (requestId !== requestIdRef.current) return;
      setFailure("This PDF could not be read. It may be corrupt or unreadable.");
    }
  }, []);

  const passwordsMismatch =
    userPassword.length > 0 && confirmPassword.length > 0 && userPassword !== confirmPassword;
  const canEncrypt =
    Boolean(file) &&
    pageCount !== null &&
    !working &&
    (userPassword.length > 0 || ownerPassword.length > 0) &&
    (userPassword.length === 0 || userPassword === confirmPassword);

  const onEncrypt = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!file || !canEncrypt) return;
    const requestId = ++requestIdRef.current;
    setWorking(true);
    setFailure(null);
    setResultBytes(null);

    try {
      const encrypted = await encryptPdf(file.bytes, {
        userPassword: userPassword || undefined,
        ownerPassword: ownerPassword || undefined,
        permissions,
      });
      if (requestId !== requestIdRef.current) return;
      setResultBytes(encrypted);
    } catch (error) {
      if (requestId !== requestIdRef.current) return;
      setFailure(error instanceof Error ? error.message : "Could not encrypt this PDF.");
    } finally {
      if (requestId === requestIdRef.current) setWorking(false);
    }
  };

  if (!file) {
    return (
      <div className="space-y-4">
        <div className="space-y-1.5 rounded-xl border border-border bg-card px-4 py-3">
          <p className="flex items-start gap-2 text-sm font-medium">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>Your PDF and passwords stay strictly in your browser.</span>
          </p>
          <p className="text-sm text-muted-foreground">
            Add an open password so nobody can view the PDF without it, or set an owner
            password to lock printing, copying, and editing permissions.
          </p>
        </div>

        <FileDropzone label="Drop a PDF here, or click to choose" onAccept={(files) => void onAccept(files)} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PanelToolbar
        summary={
          <div className="min-w-0 text-sm">
            <span className="break-words font-medium">{file.name}</span>{" "}
            <span className="text-muted-foreground tabular-nums">
              · {formatBytes(file.size)}
              {pageCount !== null ? ` · ${pageCount} page${pageCount === 1 ? "" : "s"}` : ""}
            </span>
          </div>
        }
        secondaryActions={
          <>
            <FileDropzone compact label="Change PDF" onAccept={(files) => void onAccept(files)} />
            <Button
              variant="outline"
              size="sm"
              className="sm:border-transparent sm:bg-transparent sm:shadow-none sm:hover:bg-secondary/50"
              onClick={() => {
                requestIdRef.current += 1;
                setFile(null);
                setPageCount(null);
                setUserPassword("");
                setConfirmPassword("");
                setOwnerPassword("");
                setFailure(null);
                setResultBytes(null);
              }}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </Button>
          </>
        }
        primaryAction={
          resultBytes ? (
            <Button
              size="sm"
              className="h-10 sm:h-9"
              onClick={() => downloadBytes(resultBytes, `protected-${file.name}`)}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Download protected PDF
            </Button>
          ) : undefined
        }
      />

      {failure && (
        <p role="alert" className="text-sm text-destructive">
          {failure}
        </p>
      )}

      {resultBytes && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3">
          <div className="text-sm">
            <p className="font-medium">PDF encrypted and ready.</p>
            <p className="text-xs text-muted-foreground tabular-nums">
              Output size: {formatBytes(resultBytes.length)}
            </p>
          </div>
          <Button onClick={() => downloadBytes(resultBytes, `protected-${file.name}`)}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Download protected PDF
          </Button>
        </div>
      )}

      {pageCount !== null && (
        <form onSubmit={(e) => void onEncrypt(e)} className="space-y-4">

          <div className="grid gap-4 rounded-xl border border-border bg-card p-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="encrypt-user-password">Open password (required to view)</Label>
              <div className="relative">
                <Input
                  id="encrypt-user-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={userPassword}
                  onChange={(e) => {
                    setUserPassword(e.target.value);
                    setResultBytes(null);
                  }}
                  placeholder="Enter open password"
                  className="pr-10"
                />
                <button data-cuelume-tap=""
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide passwords" : "Show passwords"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="encrypt-confirm-password">Confirm open password</Label>
              <Input
                id="encrypt-confirm-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setResultBytes(null);
                }}
                placeholder="Re-enter open password"
              />
              {passwordsMismatch && (
                <p role="alert" className="text-xs text-destructive">
                  Passwords do not match.
                </p>
              )}
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="encrypt-owner-password">
                Owner / permissions password{" "}
                <span className="text-xs font-normal text-muted-foreground">(optional — defaults to open password)</span>
              </Label>
              <Input
                id="encrypt-owner-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={ownerPassword}
                onChange={(e) => {
                  setOwnerPassword(e.target.value);
                  setResultBytes(null);
                }}
                placeholder="Separate password to bypass restrictions"
              />
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-border bg-card p-4">
            <h3 className="text-sm font-semibold">Document permissions</h3>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <Label htmlFor="encrypt-printing" className="text-sm font-normal">
                Printing allowed
              </Label>
              <Select
                value={permissions.printing}
                onValueChange={(v) =>
                  setPermissions((prev) => ({
                    ...prev,
                    printing: v as EncryptPdfPermissions["printing"],
                  }))
                }
              >
                <SelectTrigger id="encrypt-printing" className="w-full sm:w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="highResolution">High resolution</SelectItem>
                  <SelectItem value="lowResolution">Low resolution</SelectItem>
                  <SelectItem value="none">Disabled</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-3 pt-1 sm:grid-cols-2">
              {(
                [
                  ["copying", "Allow copying text & images"],
                  ["modifying", "Allow modifying content"],
                  ["annotating", "Allow comments & annotations"],
                  ["fillingForms", "Allow filling form fields"],
                  ["contentAccessibility", "Allow screen readers"],
                  ["documentAssembly", "Allow inserting/rotating pages"],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="flex items-center justify-between gap-3 rounded-lg border border-border/60 px-3 py-2">
                  <Label htmlFor={`perm-${key}`} className="text-xs sm:text-sm font-normal cursor-pointer">
                    {label}
                  </Label>
                  <Switch
                    id={`perm-${key}`}
                    checked={permissions[key]}
                    onCheckedChange={(checked) =>
                      setPermissions((prev) => ({ ...prev, [key]: checked }))
                    }
                  />
                </div>
              ))}
            </div>
          </div>

          <Button type="submit" disabled={!canEncrypt} className="w-full sm:w-auto">
            {working ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Lock className="h-4 w-4" aria-hidden="true" />
            )}
            Encrypt PDF
          </Button>
        </form>
      )}
    </div>
  );
}
