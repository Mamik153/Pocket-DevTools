import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { UseMarkdownTtsResult } from "@/hooks/useMarkdownTts";
import {
  MarkdownTtsButton,
  MarkdownTtsDynamicIsland,
} from "./MarkdownTtsPlayer";

function createMockTts(overrides: Partial<UseMarkdownTtsResult> = {}): UseMarkdownTtsResult {
  const chunks = [
    {
      id: "tts-chunk-0",
      index: 0,
      sectionIndex: 0,
      sectionTitle: "Overview",
      kind: "heading" as const,
      sources: [{ line: 1, charIndex: 0 }],
      text: "Overview",
    },
    {
      id: "tts-chunk-1",
      index: 1,
      sectionIndex: 0,
      sectionTitle: "Overview",
      kind: "text" as const,
      sources: [{ line: 3, charIndex: 0 }],
      text: "Clean sanitized paragraph without markdown tokens.",
    },
  ];

  return {
    isSupported: true,
    status: "idle",
    error: null,
    chunks,
    sections: [
      {
        index: 0,
        title: "Overview",
        firstChunkIndex: 0,
        chunkCount: 2,
      },
    ],
    currentChunkIndex: 0,
    currentChunk: chunks[0],
    activeSources: [],
    estimatedSeconds: 4,
    voices: [],
    selectedVoiceURI: "",
    rate: 1.15,
    skipCodeBlocks: false,
    play: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    togglePlayPause: vi.fn(),
    stop: vi.fn(),
    nextChunk: vi.fn(),
    prevChunk: vi.fn(),
    jumpToChunk: vi.fn(),
    jumpToSection: vi.fn(),
    setSelectedVoiceURI: vi.fn(),
    setRate: vi.fn(),
    setSkipCodeBlocks: vi.fn(),
    ...overrides,
  };
}

describe("MarkdownTtsPlayer", () => {
  it("renders Listen button with secondary hierarchy and disables when unsupported", () => {
    const supportedHtml = renderToStaticMarkup(
      <MarkdownTtsButton tts={createMockTts()} onActivate={vi.fn()} />,
    );
    expect(supportedHtml).toContain("Listen");
    expect(supportedHtml).toContain("bg-secondary");
    expect(supportedHtml).not.toContain('disabled=""');

    const unsupportedHtml = renderToStaticMarkup(
      <MarkdownTtsButton
        tts={createMockTts({ isSupported: false })}
        onActivate={vi.fn()}
      />,
    );
    expect(unsupportedHtml).toContain("TTS Unsupported");
    expect(unsupportedHtml).toContain('disabled=""');

    const iconOnlyHtml = renderToStaticMarkup(
      <MarkdownTtsButton tts={createMockTts()} onActivate={vi.fn()} iconOnly />,
    );
    expect(iconOnlyHtml).toContain('aria-label="Listen"');
    expect(iconOnlyHtml).not.toContain("<span>Listen</span>");
  });

  it("renders top dynamic island pill with section title, compact controls, and no seek slider", () => {
    const html = renderToStaticMarkup(
      <MarkdownTtsDynamicIsland
        open
        onClose={vi.fn()}
        tts={createMockTts({
          status: "playing",
          currentChunkIndex: 1,
          currentChunk: {
            id: "tts-chunk-1",
            index: 1,
            sectionIndex: 0,
            sectionTitle: "Overview",
            kind: "text",
            sources: [{ line: 3, charIndex: 0 }],
            text: "Clean sanitized paragraph without markdown tokens.",
          },
        })}
      />,
    );

    expect(html).toContain("Overview");
    expect(html).toContain("2/2");
    expect(html).toContain("1.15x");
    expect(html).toContain("Clean sanitized paragraph without markdown tokens.");
    expect(html).toContain("rounded-full");
    expect(html).toContain("md:bottom-auto");
    expect(html).toContain('aria-label="Pause speech"');
    expect(html).toContain('aria-label="Close speech player"');
    expect(html).not.toContain('type="range"');
  });
});
