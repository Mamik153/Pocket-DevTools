import type { Components, ExtraProps } from "react-markdown";
import React, { useEffect, useMemo, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { MermaidDiagram } from "@/components/MermaidDiagram";
import { useMobileDrawerState } from "@/components/ui/mobile-drawer";
import type { TtsSource } from "@/lib/markdownTts";

interface MarkdownPreviewProps {
  markdown: string;
  activeSources?: TtsSource[];
  lineOffset?: number;
}

export function MarkdownPreview({ markdown, activeSources, lineOffset = 0 }: MarkdownPreviewProps) {
  const viewerRef = useRef<HTMLDivElement>(null);
  const { settled, inDrawer } = useMobileDrawerState();

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || !activeSources?.length) return;
    const targets = activeSources.flatMap((source) => {
      const element = viewer.querySelector<HTMLElement>(`[data-tts-line="${source.line}"]`);
      return element ? [{ element, source }] : [];
    });
    if (!targets.length) return;
    for (const { element } of targets) element.dataset.ttsActive = "";

    // Scroll only the preview pane, leaving the editor and page in place.
    const pane = viewer.closest<HTMLElement>(".overflow-y-auto");
    if (settled && pane?.clientHeight) {
      const first = targets[0];
      const last = targets[targets.length - 1];
      const start = first.element.getBoundingClientRect();
      const end = last.element.getBoundingClientRect();
      const startY = start.top + start.height * (first.source.startFraction ?? 0);
      const endY = end.top + end.height * (last.source.endFraction ?? 1);
      const top = startY - pane.getBoundingClientRect().top;
      const height = pane.clientHeight - (inDrawer ? 80 : 0);
      const blockHeight = endY - startY;
      if (top < 8 || top + blockHeight > height - 8) {
        pane.scrollTo({
          top: pane.scrollTop + top - Math.max(8, (height - blockHeight) / 2),
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
        });
      }
    }
    return () => {
      for (const { element } of targets) delete element.dataset.ttsActive;
    };
  }, [activeSources, markdown, settled, inDrawer]);

  const components = useMemo<Components>(() => {
    const sourceLine = (node: ExtraProps["node"]) =>
      node?.position ? lineOffset + node.position.start.line : undefined;
    function block<Tag extends "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "p" | "li" | "tr">(tag: Tag) {
      return ({ node, ...props }: React.ComponentProps<Tag> & ExtraProps) =>
        React.createElement(tag, { ...props, "data-tts-line": sourceLine(node) });
    }
    return {
      h1: block("h1"), h2: block("h2"), h3: block("h3"),
      h4: block("h4"), h5: block("h5"), h6: block("h6"),
      p: block("p"), li: block("li"), tr: block("tr"),
      pre({ children, node, ...props }) {
        const line = sourceLine(node);
        const child = React.Children.only(children) as
          | React.ReactElement<{ className?: string; children?: unknown }>
          | undefined;
        const childClassName = child?.props?.className ?? "";
        // Mermaid renders as a diagram, not a code box.
        if (childClassName.includes("language-mermaid")) {
          return <div data-tts-line={line}>{children}</div>;
        }
        const lang = /language-([\w-]+)/.exec(childClassName)?.[1] ?? "txt";
        const isMarkdown = lang === "markdown" || lang === "md";
        return (
          <div data-tts-line={line} className="code-block my-4 overflow-hidden rounded-xl border border-border">
            <div className="code-block-label border-b border-border bg-secondary/60 px-3 py-1.5 font-mono text-[0.7rem] uppercase tracking-wider text-muted-foreground">
              {lang}
            </div>
            {isMarkdown ? (
              // Render the fence body as real markdown. Recursing reuses the plugins
              // and these overrides, so nested fences get their own labeled boxes.
              // Terminates because fence content is strictly smaller each level.
              <div className="px-4 py-1">
                <MarkdownPreview
                  lineOffset={line}
                  markdown={String(child?.props?.children ?? "").replace(/\n$/, "")}
                />
              </div>
            ) : (
              <pre {...props} className="m-0! p-4 overflow-x-auto rounded-none bg-stone-950 text-stone-100">
                {children}
              </pre>
            )}
          </div>
        );
      },
      table({ children, ...props }) {
        return (
          <div className="markdown-table-wrap my-5 max-w-full overflow-x-auto">
            <table {...props}>{children}</table>
          </div>
        );
      },
      code({ className, children, ...props }) {
        const match = /language-(\w+)/.exec(className ?? "");
        const lang = match ? match[1] : "";
        const source = lang === "mermaid" ? String(children).replace(/\n$/, "") : "";
        if (lang === "mermaid") {
          return <MermaidDiagram source={source} />;
        }
        return (
          <code className={className} {...props}>
            {children}
          </code>
        );
      },
    };
  }, [lineOffset]);

  // Keep the rendered document stable as playback advances.
  return useMemo(() => (
    <div ref={viewerRef} className="markdown-viewer min-w-0 max-w-none prose prose-stone dark:prose-invert prose-headings:font-semibold prose-a:text-primary hover:prose-a:text-accent prose-code:break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        // plainText keeps these as text nodes so String(children) can read the
        // raw source. Mermaid already relied on this by luck (unregistered
        // language); markdown is in lowlight's common set and would arrive tokenized.
        rehypePlugins={[[rehypeHighlight, { plainText: ["markdown", "md", "mermaid"] }]]}
        components={components}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  ), [markdown, components]);
}
