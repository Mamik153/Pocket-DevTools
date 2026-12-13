import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  prepareMarkdownForTts,
  type TtsChunk,
  type TtsSource,
  type TtsSectionSummary,
} from "@/lib/markdownTts";
import {
  createBrowserSpeechAdapter,
  DEFAULT_TTS_RATE,
  isWebSpeechSupported,
  sortVoicesForLocale,
  WebSpeechQueueController,
  type SpeechVoiceOption,
  type TtsPlaybackStatus,
} from "@/lib/webSpeechTts";

export interface UseMarkdownTtsResult {
  isSupported: boolean;
  status: TtsPlaybackStatus;
  error: string | null;
  chunks: TtsChunk[];
  sections: TtsSectionSummary[];
  currentChunkIndex: number;
  currentChunk: TtsChunk | null;
  activeSources: TtsSource[];
  estimatedSeconds: number;
  voices: SpeechVoiceOption[];
  selectedVoiceURI: string;
  rate: number;
  skipCodeBlocks: boolean;
  play: (startIndex?: number) => void;
  pause: () => void;
  resume: () => void;
  togglePlayPause: () => void;
  stop: () => void;
  nextChunk: () => void;
  prevChunk: () => void;
  jumpToChunk: (index: number) => void;
  jumpToSection: (sectionIndex: number) => void;
  setSelectedVoiceURI: (uri: string) => void;
  setRate: (rate: number) => void;
  setSkipCodeBlocks: (skip: boolean) => void;
}

export function useMarkdownTts(markdown: string): UseMarkdownTtsResult {
  const isSupported = isWebSpeechSupported();
  const [status, setStatus] = useState<TtsPlaybackStatus>("idle");
  const [currentChunkIndex, setCurrentChunkIndex] = useState(0);
  const [sourceLine, setSourceLine] = useState<number>();
  const [error, setError] = useState<string | null>(null);
  const [voices, setVoices] = useState<SpeechVoiceOption[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURIState] = useState<string>("");
  const [rate, setRateState] = useState(DEFAULT_TTS_RATE);
  const [skipCodeBlocks, setSkipCodeBlocksState] = useState<boolean>(false);

  const selectedVoiceOption = useMemo(
    () => voices.find((v) => v.voiceURI === selectedVoiceURI) ?? voices[0] ?? null,
    [voices, selectedVoiceURI],
  );
  // Local system voices (Rishi, Karen, Samantha, Tessa) handle longer paragraphs
  // smoothly without Chrome's ~15s cloud-voice timeout, avoiding wobbly prosody resets.
  const maxChunkChars = selectedVoiceOption?.localService === false ? 220 : 900;

  const prepared = useMemo(
    () =>
      prepareMarkdownForTts(markdown, {
        maxChunkChars,
        codeBlockMode: skipCodeBlocks ? "summary" : "read",
      }),
    [markdown, maxChunkChars, skipCodeBlocks],
  );

  const controllerRef = useRef<WebSpeechQueueController | null>(null);
  const statusRef = useRef<TtsPlaybackStatus>("idle");
  statusRef.current = status;

  useEffect(() => {
    const adapter = createBrowserSpeechAdapter();
    if (!adapter) return;

    const controller = new WebSpeechQueueController({
      adapter,
      onStateChange: (next) => {
        setStatus(next.status);
        setCurrentChunkIndex(next.currentChunkIndex);
        setSourceLine(next.sourceLine);
        setError(next.error);
      },
    });
    controllerRef.current = controller;

    const refreshVoices = () => {
      const sorted = sortVoicesForLocale(adapter.getVoices());
      setVoices(sorted);
      setSelectedVoiceURIState((prev) => {
        if (prev && sorted.some((v) => v.voiceURI === prev)) {
          return prev;
        }
        return sorted[0]?.voiceURI ?? "";
      });
    };

    refreshVoices();
    const removeListener = adapter.addVoicesChangedListener?.(refreshVoices);

    return () => {
      removeListener?.();
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  // Keep chunks synchronized and stop active speech if source content/options change.
  const prevChunksKeyRef = useRef<string>("");
  useEffect(() => {
    const controller = controllerRef.current;
    if (!controller) return;
    const chunksKey = `${skipCodeBlocks ? "1" : "0"}:${markdown}`;
    const changed = prevChunksKeyRef.current !== "" && prevChunksKeyRef.current !== chunksKey;
    prevChunksKeyRef.current = chunksKey;

    if (changed && (statusRef.current === "playing" || statusRef.current === "paused")) {
      controller.stop();
    }
    controller.setChunks(prepared.chunks);
  }, [prepared.chunks, markdown, skipCodeBlocks]);

  // Apply selected voice object to controller.
  useEffect(() => {
    const controller = controllerRef.current;
    if (!controller) return;
    const matched = voices.find((v) => v.voiceURI === selectedVoiceURI)?.raw ?? null;
    controller.setVoice(matched);
  }, [voices, selectedVoiceURI]);

  // Apply playback rate to controller.
  useEffect(() => {
    controllerRef.current?.setRate(rate);
  }, [rate]);

  const play = useCallback(
    (startIndex?: number) => {
      if (!isSupported) {
        setStatus("error");
        setError("Text-to-speech is not supported in this browser.");
        return;
      }
      controllerRef.current?.setChunks(prepared.chunks);
      controllerRef.current?.play(startIndex);
    },
    [isSupported, prepared.chunks],
  );

  const pause = useCallback(() => {
    controllerRef.current?.pause();
  }, []);

  const resume = useCallback(() => {
    controllerRef.current?.resume();
  }, []);

  const togglePlayPause = useCallback(() => {
    if (statusRef.current === "playing") {
      controllerRef.current?.pause();
    } else if (statusRef.current === "paused") {
      controllerRef.current?.resume();
    } else {
      play();
    }
  }, [play]);

  const stop = useCallback(() => {
    controllerRef.current?.stop();
  }, []);

  const nextChunk = useCallback(() => {
    controllerRef.current?.next();
  }, []);

  const prevChunk = useCallback(() => {
    controllerRef.current?.previous();
  }, []);

  const jumpToChunk = useCallback((index: number) => {
    controllerRef.current?.jumpTo(index);
  }, []);

  const jumpToSection = useCallback(
    (sectionIndex: number) => {
      const section = prepared.sections[sectionIndex];
      if (!section) return;
      controllerRef.current?.jumpTo(section.firstChunkIndex);
    },
    [prepared.sections],
  );

  const setSelectedVoiceURI = useCallback((uri: string) => {
    setSelectedVoiceURIState(uri);
  }, []);

  const setRate = useCallback((nextRate: number) => {
    setRateState(nextRate);
  }, []);

  const setSkipCodeBlocks = useCallback((skip: boolean) => {
    setSkipCodeBlocksState(skip);
  }, []);

  const currentChunk = prepared.chunks[currentChunkIndex] ?? null;
  const activeSources = useMemo(() => {
    if (!currentChunk || (status !== "playing" && status !== "paused")) return [];
    return sourceLine
      ? currentChunk.sources.filter((source) => source.line === sourceLine)
      : currentChunk.sources;
  }, [currentChunk, sourceLine, status]);

  return {
    isSupported,
    status,
    error,
    chunks: prepared.chunks,
    sections: prepared.sections,
    currentChunkIndex,
    currentChunk,
    activeSources,
    estimatedSeconds: Math.round(prepared.estimatedSeconds / rate),
    voices,
    selectedVoiceURI,
    rate,
    skipCodeBlocks,
    play,
    pause,
    resume,
    togglePlayPause,
    stop,
    nextChunk,
    prevChunk,
    jumpToChunk,
    jumpToSection,
    setSelectedVoiceURI,
    setRate,
    setSkipCodeBlocks,
  };
}
