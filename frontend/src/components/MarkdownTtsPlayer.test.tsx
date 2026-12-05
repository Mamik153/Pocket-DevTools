import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { UseMarkdownTtsResult } from "@/hooks/useMarkdownTts";
import { MarkdownTtsButton, MarkdownTtsPlayerBar } from "./MarkdownTtsPlayer";

function createMockTts(overrides: Partial<UseMarkdownTtsResult> = {}): UseMarkdownTtsResult {
  const chunks = [
    {
      id: "tts-chunk-0",
      index: 0,
      sectionIndex: 0,
      sectionTitle: "Overview",
      kind: "heading" as const,
      text: "Overview",
    },
    {
      id: "tts-chunk-1",
      index: 1,
      sectionIndex: 0,
      sectionTitle: "Overview",
      kind: "text" as const,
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
    estimatedSeconds: 4,
    voices: [],
    selectedVoiceURI: "",
    rate: 1,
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
  it("renders Listen button and disables it when Web Speech API is unsupported", () => {
    const supportedHtml = renderToStaticMarkup(
      <MarkdownTtsButton tts={createMockTts()} onActivate={vi.fn()} />,
    );
    expect(supportedHtml).toContain("Listen");
    expect(supportedHtml).not.toContain('disabled=""');

    const unsupportedHtml = renderToStaticMarkup(
      <MarkdownTtsButton
        tts={createMockTts({ isSupported: false })}
        onActivate={vi.fn()}
      />,
    );
    expect(unsupportedHtml).toContain("TTS Unsupported");
    expect(unsupportedHtml).toContain('disabled=""');
  });

  it("renders active playback status, progress, and sanitized snippet in player bar", () => {
    const html = renderToStaticMarkup(
      <MarkdownTtsPlayerBar
        tts={createMockTts({
          status: "playing",
          currentChunkIndex: 1,
          currentChunk: {
            id: "tts-chunk-1",
            index: 1,
            sectionIndex: 0,
            sectionTitle: "Overview",
            kind: "text",
            text: "Clean sanitized paragraph without markdown tokens.",
          },
        })}
        onClose={vi.fn()}
      />,
    );

    expect(html).toContain("Overview");
    expect(html).toContain("2/2");
    expect(html).toContain("Clean sanitized paragraph without markdown tokens.");
    expect(html).toContain('aria-label="Pause speech"');
  });
});
