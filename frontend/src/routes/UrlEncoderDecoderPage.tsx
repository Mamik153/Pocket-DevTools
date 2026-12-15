import { trackToolUsed } from "@/lib/analytics";
import { useState } from "react";
import { ChevronRight, Link2 } from "lucide-react";
import { CipherOutputBox } from "@/components/common/CipherOutput";
import { ToolPageLayout } from "@/components/layout/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isMobileViewport, MobileFullScreenDrawer } from "@/components/ui/mobile-drawer";
import { Textarea } from "@/components/ui/textarea";

const SAMPLE_URL = "https://example.com/search?q=tanstack router&sort=created_at desc";

export function UrlEncoderDecoderPage() {
  const [input, setInput] = useState(SAMPLE_URL);
  const [output, setOutput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [revealKey, setRevealKey] = useState(0);
  const [statusText, setStatusText] = useState<"Encrypting" | "Decrypting">("Encrypting");
  const [isResultDrawerOpen, setIsResultDrawerOpen] = useState(false);

  const onEncode = () => {
    setOutput(encodeURIComponent(input));
    setError(null);
    setStatusText("Encrypting");
    if (input.trim()) trackToolUsed("url-encoder-decoder");
    setRevealKey((k) => k + 1);
    if (isMobileViewport()) setIsResultDrawerOpen(true);
  };

  const onDecode = () => {
    try {
      setOutput(decodeURIComponent(input));
      setError(null);
      setStatusText("Decrypting");
      if (input.trim()) trackToolUsed("url-encoder-decoder");
      setRevealKey((k) => k + 1);
      if (isMobileViewport()) setIsResultDrawerOpen(true);
    } catch {
      setError("Unable to decode value. Check for malformed escape sequences.");
      setOutput("");
      setRevealKey((k) => k + 1);
    }
  };

  return (
    <ToolPageLayout
      title="URL Encoder/Decoder"
      description="Encode unsafe URL characters or decode encoded strings for easier inspection."
    >
      <section className="grid min-w-0 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Link2 className="h-4 w-4" /> Input
            </CardTitle>
            <CardDescription>Enter a raw or encoded URL string.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              className="h-[180px] md:h-[260px] w-full max-w-full [overflow-wrap:anywhere] font-mono text-base md:text-sm"
              aria-label="URL input"
            />
            <div className="flex flex-wrap gap-2">
              <Button onClick={onEncode}>Encode</Button>
              <Button variant="secondary" onClick={onDecode}>
                Decode
              </Button>
              <Button variant="ghost" onClick={() => setInput(SAMPLE_URL)}>
                Load Sample
              </Button>
            </div>
            {error ? <p className="text-sm text-rose-700 dark:text-rose-400 [overflow-wrap:anywhere]">{error}</p> : null}
          </CardContent>
        </Card>

        <button
          type="button"
          data-cuelume-tap=""
          onClick={() => setIsResultDrawerOpen(true)}
          className="md:hidden flex min-w-0 max-w-full w-full items-center justify-between gap-3 overflow-hidden rounded-2xl border border-border/70 bg-card/90 p-4 text-left shadow-xs active:scale-[0.99] transition-transform"
        >
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              {statusText === "Encrypting" ? "Encoded URL" : "Decoded URL"}
            </p>
            <p className="mt-0.5 truncate font-mono text-sm text-foreground">
              {output || "Tap Encode or Decode to view result"}
            </p>
          </div>
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary/80 text-foreground">
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </button>

        <Card className="hidden md:block">
          <CardHeader>
            <CardTitle>Output</CardTitle>
            <CardDescription>Result of encode/decode operation.</CardDescription>
          </CardHeader>
          <CardContent>
            <CipherOutputBox
              value={output}
              triggerKey={revealKey}
              ariaLabel="URL output"
              placeholder="Click Encode or Decode to see the result…"
              statusText={statusText}
            />
          </CardContent>
        </Card>
      </section>

      <MobileFullScreenDrawer
        open={isResultDrawerOpen}
        onClose={() => setIsResultDrawerOpen(false)}
        title={statusText === "Encrypting" ? "Encoded URL" : "Decoded URL"}
        backLabel="Input"
      >
        <div className="space-y-4">
          <CipherOutputBox
            value={output}
            triggerKey={revealKey}
            ariaLabel="URL output drawer"
            placeholder="Click Encode or Decode to see the result…"
            statusText={statusText}
          />
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={onEncode} className="w-full rounded-xl">
              Encode
            </Button>
            <Button variant="secondary" onClick={onDecode} className="w-full rounded-xl">
              Decode
            </Button>
          </div>
        </div>
      </MobileFullScreenDrawer>
    </ToolPageLayout>
  );
}
