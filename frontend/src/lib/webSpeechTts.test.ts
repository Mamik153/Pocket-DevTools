import { afterEach, describe, expect, it, vi } from "vitest";
import type { TtsChunk } from "./markdownTts";
import {
  sortVoicesForLocale,
  WebSpeechQueueController,
  type SpeechAdapter,
  type WebSpeechControllerState,
} from "./webSpeechTts";

function createChunk(index: number, text: string, sectionIndex = 0): TtsChunk {
  return {
    id: `chunk-${index}`,
    index,
    sectionIndex,
    sectionTitle: `Section ${sectionIndex + 1}`,
    sources: [{ line: index + 1, charIndex: 0 }],
    kind: "text",
    text,
  };
}

function createFakeSpeechHarness() {
  const spoken: SpeechSynthesisUtterance[] = [];
  let speaking = false;
  let pending = false;
  let paused = false;
  let cancelCount = 0;
  let pauseCount = 0;
  let resumeCount = 0;

  const adapter: SpeechAdapter = {
    getVoices: () => [],
    createUtterance: (text) =>
      ({
        text,
        rate: 1,
        pitch: 1,
        lang: "",
        voice: null,
        onstart: null,
        onend: null,
        onerror: null,
      }) as unknown as SpeechSynthesisUtterance,
    speak: (utterance) => {
      spoken.push(utterance);
      speaking = true;
      pending = false;
      paused = false;
    },
    cancel: () => {
      cancelCount += 1;
      speaking = false;
      pending = false;
      paused = false;
    },
    pause: () => {
      pauseCount += 1;
      paused = true;
    },
    resume: () => {
      resumeCount += 1;
      paused = false;
    },
    isSpeaking: () => speaking,
    isPending: () => pending,
    isPaused: () => paused,
  };

  const startUtterance = (idx: number) => {
    const utt = spoken[idx];
    speaking = true;
    utt?.onstart?.(new Event("start") as SpeechSynthesisEvent);
  };

  const finishUtterance = (idx: number) => {
    const utt = spoken[idx];
    speaking = false;
    utt?.onend?.(new Event("end") as SpeechSynthesisEvent);
  };

  const failUtterance = (idx: number, errorCode: string) => {
    const utt = spoken[idx];
    speaking = false;
    utt?.onerror?.({ error: errorCode } as unknown as SpeechSynthesisErrorEvent);
  };

  return {
    adapter,
    spoken,
    getCounts: () => ({ cancelCount, pauseCount, resumeCount }),
    setSpeaking: (val: boolean) => {
      speaking = val;
    },
    startUtterance,
    finishUtterance,
    failUtterance,
  };
}

describe("webSpeechTts", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("follows word boundaries only in the active utterance and clears positions on navigation", () => {
    const harness = createFakeSpeechHarness();
    const states: WebSpeechControllerState[] = [];
    const controller = new WebSpeechQueueController({
      adapter: harness.adapter,
      onStateChange: (state) => states.push(state),
    });
    const first = createChunk(0, "First line. Second line.");
    first.sources.push({ line: 3, charIndex: 12 });
    controller.setChunks([first, createChunk(1, "Next.")]);
    controller.play();
    harness.startUtterance(0);
    const word = (index: number, charIndex: number) =>
      harness.spoken[index].onboundary?.({ name: "word", charIndex } as SpeechSynthesisEvent);
    word(0, 0);
    word(0, 6);
    word(1, 0);
    expect(states.map((state) => state.sourceLine)).toEqual([undefined, 1]);
    controller.pause();
    word(0, 12);
    expect(states[states.length - 1].sourceLine).toBe(1);
    controller.resume();
    word(0, 12);
    expect(states[states.length - 1].sourceLine).toBe(3);
    harness.finishUtterance(0);
    word(0, 18);
    expect(states[states.length - 1].sourceLine).toBeUndefined();
    word(1, 0);
    expect(states[states.length - 1].sourceLine).toBe(2);
    controller.previous();
    word(1, 0);
    expect(states[states.length - 1].sourceLine).toBeUndefined();
    controller.dispose();
  });

  it("pre-queues next chunk on start and advances smoothly without gaps", () => {
    const harness = createFakeSpeechHarness();
    const states: WebSpeechControllerState[] = [];
    const controller = new WebSpeechQueueController({
      adapter: harness.adapter,
      onStateChange: (s) => states.push({ ...s }),
    });

    controller.setChunks([
      createChunk(0, "First chunk."),
      createChunk(1, "Second chunk."),
      createChunk(2, "Third chunk."),
    ]);

    controller.play();
    expect(harness.spoken).toHaveLength(1);
    expect(harness.spoken[0].text).toBe("First chunk.");
    expect(states[states.length - 1]).toEqual({ status: "playing", currentChunkIndex: 0, error: null });

    // Pre-queues chunk 1 while chunk 0 is actively speaking.
    harness.startUtterance(0);
    expect(harness.spoken).toHaveLength(2);
    expect(harness.spoken[1].text).toBe("Second chunk.");

    // Ending chunk 0 promotes already-queued chunk 1 without re-calling speak().
    harness.finishUtterance(0);
    expect(harness.spoken).toHaveLength(2);
    expect(states[states.length - 1]).toEqual({ status: "playing", currentChunkIndex: 1, error: null });

    harness.startUtterance(1);
    expect(harness.spoken).toHaveLength(3);
    expect(harness.spoken[2].text).toBe("Third chunk.");

    harness.finishUtterance(1);
    harness.finishUtterance(2);
    expect(states[states.length - 1]).toEqual({ status: "idle", currentChunkIndex: 0, error: null });
    controller.dispose();
  });

  it("chains synchronously on onend if browser does not fire onstart", () => {
    const harness = createFakeSpeechHarness();
    const states: WebSpeechControllerState[] = [];
    const controller = new WebSpeechQueueController({
      adapter: harness.adapter,
      onStateChange: (s) => states.push({ ...s }),
    });

    controller.setChunks([
      createChunk(0, "First."),
      createChunk(1, "Second."),
    ]);

    controller.play();
    harness.finishUtterance(0);
    expect(harness.spoken).toHaveLength(2);
    expect(harness.spoken[1].text).toBe("Second.");
    expect(states[states.length - 1]).toEqual({ status: "playing", currentChunkIndex: 1, error: null });

    harness.finishUtterance(1);
    expect(states[states.length - 1]).toEqual({ status: "idle", currentChunkIndex: 0, error: null });
    controller.dispose();
  });

  it("ignores stale onend callbacks after stop or jumpTo", () => {
    const harness = createFakeSpeechHarness();
    const states: WebSpeechControllerState[] = [];
    const controller = new WebSpeechQueueController({
      adapter: harness.adapter,
      onStateChange: (s) => states.push({ ...s }),
    });

    controller.setChunks([
      createChunk(0, "Chunk zero."),
      createChunk(1, "Chunk one."),
      createChunk(2, "Chunk two."),
    ]);

    controller.play();
    controller.jumpTo(2);
    expect(harness.spoken).toHaveLength(2);
    expect(harness.spoken[1].text).toBe("Chunk two.");

    // Stale onend from chunk 0 must NOT overwrite jump to chunk 2.
    harness.finishUtterance(0);
    expect(harness.spoken).toHaveLength(2);
    expect(states[states.length - 1]).toEqual({ status: "playing", currentChunkIndex: 2, error: null });

    controller.stop();
    harness.finishUtterance(1);
    expect(states[states.length - 1]).toEqual({ status: "idle", currentChunkIndex: 0, error: null });
    controller.dispose();
  });

  it("pauses, resumes natively, and re-speaks if browser dropped paused utterance", () => {
    const harness = createFakeSpeechHarness();
    const states: WebSpeechControllerState[] = [];
    const controller = new WebSpeechQueueController({
      adapter: harness.adapter,
      onStateChange: (s) => states.push({ ...s }),
    });

    controller.setChunks([createChunk(0, "Hello."), createChunk(1, "World.")]);
    controller.play();
    controller.pause();
    expect(states[states.length - 1]?.status).toBe("paused");
    expect(harness.getCounts().pauseCount).toBe(1);

    controller.resume();
    expect(harness.getCounts().resumeCount).toBe(1);
    expect(states[states.length - 1]?.status).toBe("playing");
    expect(harness.spoken).toHaveLength(1);

    // Simulate browser losing the paused state.
    controller.pause();
    harness.adapter.cancel();
    controller.resume();
    expect(harness.spoken).toHaveLength(2);
    expect(harness.spoken[1].text).toBe("Hello.");
    controller.dispose();
  });

  it("applies rate and voice changes immediately while playing", () => {
    const harness = createFakeSpeechHarness();
    const controller = new WebSpeechQueueController({
      adapter: harness.adapter,
      onStateChange: () => {},
    });

    const voiceA = { voiceURI: "voice-a", name: "Voice A", lang: "en-US" } as SpeechSynthesisVoice;
    controller.setChunks([createChunk(0, "Alpha."), createChunk(1, "Beta.")]);
    controller.play();
    expect(harness.spoken[0].rate).toBe(1.15);

    controller.setRate(1.5);
    expect(harness.spoken).toHaveLength(2);
    expect(harness.spoken[1].rate).toBe(1.5);
    expect(harness.spoken[1].text).toBe("Alpha.");

    controller.setVoice(voiceA);
    expect(harness.spoken).toHaveLength(3);
    expect(harness.spoken[2].voice).toBe(voiceA);
    expect(harness.spoken[2].lang).toBe("en-US");
    controller.dispose();
  });

  it("ignores interrupted/canceled errors and reports real synthesis errors", () => {
    const harness = createFakeSpeechHarness();
    const states: WebSpeechControllerState[] = [];
    const controller = new WebSpeechQueueController({
      adapter: harness.adapter,
      onStateChange: (s) => states.push({ ...s }),
    });

    controller.setChunks([createChunk(0, "Alpha.")]);
    controller.play();

    harness.failUtterance(0, "interrupted");
    expect(states[states.length - 1]?.status).toBe("playing");

    controller.play(0);
    harness.failUtterance(1, "network");
    expect(states[states.length - 1]?.status).toBe("error");
    expect(states[states.length - 1]?.error).toContain("Network error");
    controller.dispose();
  });

  it("reports a clear error when playing empty chunks", () => {
    const harness = createFakeSpeechHarness();
    const states: WebSpeechControllerState[] = [];
    const controller = new WebSpeechQueueController({
      adapter: harness.adapter,
      onStateChange: (s) => states.push({ ...s }),
    });

    controller.setChunks([]);
    controller.play();
    expect(states[states.length - 1]).toEqual({
      status: "error",
      currentChunkIndex: 0,
      error: "There is no readable text to speak.",
    });
    controller.dispose();
  });

  it("recovers via watchdog when a browser drops onend", () => {
    vi.useFakeTimers();
    const originalWindow = globalThis.window;
    globalThis.window = {
      setInterval: globalThis.setInterval.bind(globalThis),
      clearInterval: globalThis.clearInterval.bind(globalThis),
    } as unknown as Window & typeof globalThis;

    try {
      const harness = createFakeSpeechHarness();
      const states: WebSpeechControllerState[] = [];
      const controller = new WebSpeechQueueController({
        adapter: harness.adapter,
        onStateChange: (s) => states.push({ ...s }),
      });

      controller.setChunks([createChunk(0, "One."), createChunk(1, "Two.")]);
      controller.play();
      expect(harness.spoken).toHaveLength(1);

      // Browser stops speaking silently without firing onend.
      harness.setSpeaking(false);
      vi.advanceTimersByTime(3100);

      expect(harness.spoken).toHaveLength(2);
      expect(harness.spoken[1].text).toBe("Two.");
      expect(states[states.length - 1]).toEqual({ status: "playing", currentChunkIndex: 1, error: null });
      controller.dispose();
    } finally {
      globalThis.window = originalWindow;
    }
  });

  it("keeps only Rishi, Karen, Samantha, and Tessa and prefers Enhanced/Premium variants", () => {
    const voices = [
      { voiceURI: "com.apple.voice.compact.en-GB.Daniel", name: "Daniel", lang: "en-GB", localService: true, default: false },
      { voiceURI: "com.apple.speech.synthesis.voice.zarvox", name: "Zarvox", lang: "en-US", localService: true, default: false },
      { voiceURI: "Google US English", name: "Google US English", lang: "en-US", localService: false, default: false },
      { voiceURI: "com.apple.voice.compact.en-US.Samantha", name: "Samantha", lang: "en-US", localService: true, default: true },
      { voiceURI: "com.apple.voice.enhanced.en-US.Samantha", name: "Samantha (Enhanced)", lang: "en-US", localService: true, default: false },
      { voiceURI: "com.apple.voice.compact.en-AU.Karen", name: "Karen", lang: "en-AU", localService: true, default: false },
      { voiceURI: "com.apple.voice.premium.en-IN.Rishi", name: "Rishi (Premium)", lang: "en-IN", localService: true, default: false },
      { voiceURI: "com.apple.voice.compact.en-IN.Rishi", name: "Rishi", lang: "en-IN", localService: true, default: false },
      { voiceURI: "com.apple.voice.compact.en-ZA.Tessa", name: "Tessa", lang: "en-ZA", localService: true, default: false },
    ] as unknown as SpeechSynthesisVoice[];

    const sorted = sortVoicesForLocale(voices, "en-US");
    expect(sorted.map((v) => v.name)).toEqual(["Samantha", "Rishi", "Karen", "Tessa"]);
    expect(sorted.find((v) => v.name === "Samantha")?.voiceURI).toBe(
      "com.apple.voice.enhanced.en-US.Samantha",
    );
    expect(sorted.find((v) => v.name === "Rishi")?.voiceURI).toBe(
      "com.apple.voice.premium.en-IN.Rishi",
    );
  });
});
