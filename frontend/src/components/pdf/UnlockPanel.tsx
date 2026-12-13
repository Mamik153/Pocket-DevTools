import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Loader2, LockOpen, ShieldCheck, X } from "lucide-react";
import { FileDropzone, type AcceptedFile } from "@/components/common/FileDropzone";
import { PanelToolbar } from "@/components/common/PanelToolbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { decryptPdf, downloadBytes, formatBytes, inspectPdf } from "@/lib/pdf";

type Status =
  | { kind: "idle" }
  | { kind: "not-encrypted" }
  | { kind: "needs-password" }
  | { kind: "working" }
  | { kind: "done"; bytes: Uint8Array; rebuilt: boolean }
  | { kind: "error"; message: string }
  | { kind: "corrupt"; message: string };

/**
 * pdf-lib reports a wrong/missing password as a plain `Error` with no
 * distinct class, so the message text is the only signal available. Coupled
 * to today's @cantoo/pdf-lib strings ("NEEDS PASSWORD", "Password
 * incorrect") — if a future version rewords them, this predicate is where it
 * breaks, and every non-matching error (e.g. a corrupt file) falls through
 * to the generic "could not be read" branch instead.
 */
const isPasswordError = (error: unknown): boolean =>
  error instanceof Error &&
  (error.message.includes("NEEDS PASSWORD") || error.message.includes("Password incorrect"));

export function UnlockPanel({ onActiveChange }: { onActiveChange?: (active: boolean) => void } = {}) {
  const [file, setFile] = useState<AcceptedFile | null>(null);
  useEffect(() => {
    onActiveChange?.(file !== null);
  }, [file, onActiveChange]);
  // The password lives only in component state. Leaving this tool unmounts the
  // panel, which discards the state along with it — nothing is persisted or logged.
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  // Generation counter: guards against a superseded drop/attempt resolving
  // after a newer one and overwriting its result.
  const requestIdRef = useRef(0);

  const attempt = useCallback(async (target: AcceptedFile, candidate: string, requestId: number) => {
    setStatus({ kind: "working" });
    try {
      const result = await decryptPdf(target.bytes, candidate);
      if (requestId !== requestIdRef.current) return;
      setStatus({ kind: "done", bytes: result.bytes, rebuilt: result.rebuilt });
    } catch (error) {
      if (requestId !== requestIdRef.current) return;
      if (!isPasswordError(error)) {
        setStatus({ kind: "corrupt", message: "This PDF could not be read. It may be corrupt." });
        return;
      }
      setStatus(
        candidate === ""
          ? { kind: "needs-password" }
          : { kind: "error", message: "That password did not work. Try again." },
      );
    }
  }, []);

  const onAccept = useCallback(
    async ([accepted]: AcceptedFile[]) => {
      const requestId = ++requestIdRef.current;
      setFile(accepted);
      setPassword("");
      setStatus({ kind: "working" });
      try {
        const info = await inspectPdf(accepted.bytes);
        if (requestId !== requestIdRef.current) return;
        if (!info.isEncrypted) {
          setStatus({ kind: "not-encrypted" });
          return;
        }
        // An empty password clears the whole permission-restricted class with
        // no prompt at all.
        await attempt(accepted, "", requestId);
      } catch {
        if (requestId !== requestIdRef.current) return;
        setStatus({ kind: "corrupt", message: "This PDF could not be read. It may be corrupt." });
      }
    },
    [attempt],
  );

  if (!file) {
    return (
      <div className="space-y-4">
        <div className="space-y-2 rounded-xl border border-border bg-card px-4 py-3">
          <p className="flex items-start gap-2 text-sm font-medium">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>Your PDF and your password never leave this browser.</span>
          </p>
          <p className="text-sm text-muted-foreground">
            Unlocking happens entirely on your own device. Nothing is uploaded to a server,
            nothing is stored, and the password you type is never saved or logged — it is held
            in memory only while this tool is open and discarded the moment you leave it.
          </p>
          <p className="text-sm text-muted-foreground">
            This works on PDFs you can already open, and on password-protected PDFs when you
            know the password. It cannot guess or crack a password.
          </p>
        </div>

        <FileDropzone label="Drop a locked PDF here, or click to choose" onAccept={(files) => void onAccept(files)} />
      </div>
    );
  }

  return (
    <div className="space-y-4 [overflow-wrap:anywhere]">
      <PanelToolbar
        summary={
          <div className="min-w-0 text-sm">
            <p className="truncate font-medium">{file.name}</p>
            <p className="text-xs text-muted-foreground tabular-nums">{formatBytes(file.size)}</p>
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
                setPassword("");
                setStatus({ kind: "idle" });
              }}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </Button>
          </>
        }
      />

      {status.kind === "working" && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Working…
        </p>
      )}

      {status.kind === "not-encrypted" && (
        <p className="rounded-xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
          {file.name} is not locked — there is nothing to remove.
        </p>
      )}

      {status.kind === "corrupt" && (
        <p role="alert" className="text-sm text-destructive">
          {status.message}
        </p>
      )}

      {(status.kind === "needs-password" || status.kind === "error") && (
        <form
          className="space-y-2 rounded-xl border border-border bg-card p-4"
          onSubmit={(event) => {
            event.preventDefault();
            void attempt(file, password, requestIdRef.current);
          }}
        >
          <Label htmlFor="pdf-password">Password for {file.name}</Label>
          <div className="flex gap-2">
            <Input
              id="pdf-password"
              type="password"
              autoComplete="off"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter the PDF password"
            />
            <Button type="submit" disabled={password.length === 0}>
              <LockOpen className="h-4 w-4" aria-hidden="true" />
              Unlock
            </Button>
          </div>
          {status.kind === "error" && (
            <p role="alert" className="text-sm text-destructive">
              {status.message}
            </p>
          )}
        </form>
      )}

      {status.kind === "done" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3">
          <div className="space-y-0.5 text-sm">
            <p className="font-medium">Unlocked {file.name}. The copy has no password or restrictions.</p>
            <p className="text-xs text-muted-foreground tabular-nums">
              Output size: {formatBytes(status.bytes.length)}
            </p>
            {status.rebuilt && (
              <p className="text-xs text-muted-foreground">
                This file needed a page-level rebuild, so bookmarks and form fields may
                not have carried over.
              </p>
            )}
          </div>
          <Button onClick={() => downloadBytes(status.bytes, `unlocked-${file.name}`)}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Download unlocked PDF
          </Button>
        </div>
      )}
    </div>
  );
}
