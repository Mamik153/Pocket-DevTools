import type { TtsChunk } from "@/lib/markdownTts";

export type TtsPlaybackStatus = "idle" | "playing" | "paused" | "error";
export const DEFAULT_TTS_RATE = 1.15;

export interface SpeechVoiceOption {
  voiceURI: string;
  name: string;
  lang: string;
  localService: boolean;
  default: boolean;
  raw: SpeechSynthesisVoice;
}

export interface SpeechAdapter {
  getVoices: () => SpeechSynthesisVoice[];
  speak: (utterance: SpeechSynthesisUtterance) => void;
  cancel: () => void;
  pause: () => void;
  resume: () => void;
  isSpeaking: () => boolean;
  isPending: () => boolean;
  isPaused: () => boolean;
  createUtterance: (text: string) => SpeechSynthesisUtterance;
  addVoicesChangedListener?: (listener: () => void) => () => void;
}

export interface WebSpeechControllerState {
  status: TtsPlaybackStatus;
  currentChunkIndex: number;
  sourceLine?: number;
  error: string | null;
}

export interface WebSpeechControllerOptions {
  adapter: SpeechAdapter;
  onStateChange: (state: WebSpeechControllerState) => void;
}

export function isWebSpeechSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

export function createBrowserSpeechAdapter(): SpeechAdapter | null {
  if (!isWebSpeechSupported()) return null;
  const synth = window.speechSynthesis;

  return {
    getVoices: () => synth.getVoices(),
    speak: (utterance) => synth.speak(utterance),
    cancel: () => synth.cancel(),
    pause: () => synth.pause(),
    resume: () => synth.resume(),
    isSpeaking: () => synth.speaking,
    isPending: () => synth.pending,
    isPaused: () => synth.paused,
    createUtterance: (text) => new SpeechSynthesisUtterance(text),
    addVoicesChangedListener: (listener) => {
      if (typeof synth.addEventListener === "function") {
        synth.addEventListener("voiceschanged", listener);
        return () => synth.removeEventListener("voiceschanged", listener);
      }
      const prev = synth.onvoiceschanged;
      synth.onvoiceschanged = () => {
        listener();
      };
      return () => {
        synth.onvoiceschanged = prev ?? null;
      };
    },
  };
}

export const ALLOWED_TTS_VOICE_NAMES = [
  "Rishi",
  "Karen",
  "Samantha",
  "Tessa",
] as const;

function matchAllowedVoiceBaseName(voiceName: string): string | null {
  const trimmed = voiceName.trim();
  for (const allowed of ALLOWED_TTS_VOICE_NAMES) {
    const lowerAllowed = allowed.toLowerCase();
    const lowerName = trimmed.toLowerCase();
    if (
      lowerName === lowerAllowed ||
      lowerName.startsWith(`${lowerAllowed} (`) ||
      lowerName.startsWith(`${lowerAllowed} -`)
    ) {
      return allowed;
    }
  }
  return null;
}

function getVoiceQualityScore(voice: SpeechSynthesisVoice): number {
  const meta = `${voice.name} ${voice.voiceURI}`.toLowerCase();
  let score = 0;
  if (meta.includes("premium")) score += 400;
  else if (meta.includes("enhanced")) score += 300;
  else if (meta.includes("natural") || meta.includes("siri")) score += 200;
  if (meta.includes("compact") || meta.includes("eloquence")) score -= 100;
  if (voice.localService) score += 50;
  if (voice.default) score += 25;
  return score;
}

export function sortVoicesForLocale(
  voices: SpeechSynthesisVoice[],
  preferredLang = typeof navigator !== "undefined" ? navigator.language : "en-US",
): SpeechVoiceOption[] {
  const bestByBaseName = new Map<string, SpeechVoiceOption>();
  const normalizedPref = preferredLang.toLowerCase();
  const basePref = normalizedPref.split("-")[0] ?? "en";

  for (const voice of voices) {
    const baseName = matchAllowedVoiceBaseName(voice.name);
    if (!baseName) continue;

    const existing = bestByBaseName.get(baseName);
    if (!existing || getVoiceQualityScore(voice) > getVoiceQualityScore(existing.raw)) {
      bestByBaseName.set(baseName, {
        voiceURI: voice.voiceURI,
        name: baseName,
        lang: voice.lang,
        localService: voice.localService,
        default: Boolean(existing?.default || voice.default),
        raw: voice,
      });
    } else if (voice.default && !existing.default) {
      existing.default = true;
    }
  }

  return Array.from(bestByBaseName.values()).sort((a, b) => {
    const score = (v: SpeechVoiceOption) => {
      let s = 0;
      const lang = v.lang.toLowerCase();
      if (v.default) s += 100;
      if (lang === normalizedPref) s += 50;
      else if (lang.startsWith(`${basePref}-`) || lang === basePref) s += 30;
      return s;
    };
    const diff = score(b) - score(a);
    if (diff !== 0) return diff;
    return (
      ALLOWED_TTS_VOICE_NAMES.indexOf(a.name as (typeof ALLOWED_TTS_VOICE_NAMES)[number]) -
      ALLOWED_TTS_VOICE_NAMES.indexOf(b.name as (typeof ALLOWED_TTS_VOICE_NAMES)[number])
    );
  });
}

function mapSpeechErrorMessage(errorCode: string | undefined): string {
  switch (errorCode) {
    case "audio-busy":
      return "Audio output is busy in another tab or app.";
    case "audio-hardware":
      return "No audio output device is available.";
    case "network":
      return "Network error while loading the selected voice. Try a local voice.";
    case "not-allowed":
      return "Speech playback was blocked by the browser. Click Play to retry.";
    case "language-unavailable":
    case "voice-unavailable":
      return "The selected voice is unavailable. Switch to another voice.";
    default:
      return "Speech synthesis failed. Try again or pick another voice.";
  }
}

export class WebSpeechQueueController {
  private readonly adapter: SpeechAdapter;
  private readonly onStateChange: (state: WebSpeechControllerState) => void;

  private chunks: TtsChunk[] = [];
  private rate = DEFAULT_TTS_RATE;
  private voice: SpeechSynthesisVoice | null = null;
  private state: WebSpeechControllerState = {
    status: "idle",
    currentChunkIndex: 0,
    error: null,
  };

  private sessionId = 0;
  // Keep strong references to prevent Chromium from GC'ing active/queued utterances.
  private activeUtterance: SpeechSynthesisUtterance | null = null;
  private queuedUtterance: SpeechSynthesisUtterance | null = null;
  private queuedIndex: number | null = null;
  private stallTimerId: number | null = null;
  private silentTicks = 0;

  constructor(options: WebSpeechControllerOptions) {
    this.adapter = options.adapter;
    this.onStateChange = options.onStateChange;
  }

  setChunks(chunks: TtsChunk[]): void {
    this.chunks = chunks;
    if (this.state.currentChunkIndex >= chunks.length) {
      this.updateState({ currentChunkIndex: 0 });
    }
  }

  setRate(rate: number): void {
    const clamped = Math.min(2.5, Math.max(0.5, rate));
    if (this.rate === clamped) return;
    this.rate = clamped;
    if (this.state.status === "playing") {
      this.speakChunkAt(this.state.currentChunkIndex);
    }
  }

  setVoice(voice: SpeechSynthesisVoice | null): void {
    const prevUri = this.voice?.voiceURI ?? null;
    const nextUri = voice?.voiceURI ?? null;
    this.voice = voice;
    if (prevUri !== nextUri && this.state.status === "playing") {
      this.speakChunkAt(this.state.currentChunkIndex);
    }
  }

  play(startIndex?: number): void {
    if (this.chunks.length === 0) {
      this.updateState({
        status: "error",
        currentChunkIndex: 0,
        error: "There is no readable text to speak.",
      });
      return;
    }

    if (startIndex === undefined && this.state.status === "paused") {
      this.resume();
      return;
    }

    const targetIndex =
      startIndex !== undefined
        ? Math.min(Math.max(0, startIndex), this.chunks.length - 1)
        : this.state.currentChunkIndex < this.chunks.length
          ? this.state.currentChunkIndex
          : 0;

    this.speakChunkAt(targetIndex);
  }

  pause(): void {
    if (this.state.status !== "playing") return;
    this.clearWatchdog();
    this.adapter.pause();
    this.updateState({ status: "paused", error: null });
  }

  resume(): void {
    if (this.state.status !== "paused") return;
    if (this.adapter.isPaused()) {
      this.adapter.resume();
      this.updateState({ status: "playing", error: null });
      this.startWatchdog(this.sessionId, this.state.currentChunkIndex);
      return;
    }
    // If browser dropped the paused utterance, seamlessly re-speak the current chunk.
    this.speakChunkAt(this.state.currentChunkIndex);
  }

  stop(): void {
    this.sessionId += 1;
    this.clearWatchdog();
    this.activeUtterance = null;
    this.queuedUtterance = null;
    this.queuedIndex = null;
    this.cancelIfActive();
    this.updateState({
      status: "idle",
      currentChunkIndex: 0,
      error: null,
    });
  }

  next(): void {
    if (this.chunks.length === 0) return;
    const nextIndex = Math.min(this.chunks.length - 1, this.state.currentChunkIndex + 1);
    this.jumpTo(nextIndex);
  }

  previous(): void {
    if (this.chunks.length === 0) return;
    const prevIndex = Math.max(0, this.state.currentChunkIndex - 1);
    this.jumpTo(prevIndex);
  }

  jumpTo(index: number): void {
    if (this.chunks.length === 0) return;
    const clamped = Math.min(Math.max(0, index), this.chunks.length - 1);
    if (this.state.status === "playing") {
      this.speakChunkAt(clamped);
    } else {
      this.sessionId += 1;
      this.clearWatchdog();
      this.activeUtterance = null;
      this.queuedUtterance = null;
      this.queuedIndex = null;
      this.cancelIfActive();
      this.updateState({
        status: this.state.status === "paused" ? "paused" : "idle",
        currentChunkIndex: clamped,
        error: null,
      });
    }
  }

  dispose(): void {
    this.sessionId += 1;
    this.clearWatchdog();
    this.activeUtterance = null;
    this.queuedUtterance = null;
    this.queuedIndex = null;
    this.cancelIfActive();
  }

  private cancelIfActive(): void {
    if (this.adapter.isSpeaking() || this.adapter.isPending() || this.adapter.isPaused()) {
      this.adapter.cancel();
    }
  }

  private buildUtterance(index: number, token: number): SpeechSynthesisUtterance {
    const chunk = this.chunks[index];
    const utterance = this.adapter.createUtterance(chunk.text);
    utterance.rate = this.rate;
    if (this.voice) {
      utterance.voice = this.voice;
      if (this.voice.lang) {
        utterance.lang = this.voice.lang;
      }
    }

    utterance.onstart = () => {
      if (token !== this.sessionId || this.state.status !== "playing") return;
      const nextIndex = index + 1;
      if (nextIndex < this.chunks.length && this.queuedIndex !== nextIndex) {
        const nextUtterance = this.buildUtterance(nextIndex, token);
        this.queuedUtterance = nextUtterance;
        this.queuedIndex = nextIndex;
        this.adapter.speak(nextUtterance);
      }
    };

    // Some voices omit word boundaries. Until one arrives Preview follows
    // the entire chunk. Only notify React when crossing a block boundary.
    let sourceIndex = 0;
    utterance.onboundary = (event) => {
      if (token !== this.sessionId || this.activeUtterance !== utterance ||
          this.state.status !== "playing" || event.name === "sentence") return;
      while (chunk.sources[sourceIndex + 1]?.charIndex <= event.charIndex) {
        sourceIndex++;
      }
      const sourceLine = chunk.sources[sourceIndex].line;
      if (sourceLine !== this.state.sourceLine) this.updateState({ sourceLine });
    };

    utterance.onend = () => {
      if (token !== this.sessionId) return;
      this.clearWatchdog();
      const nextIndex = index + 1;
      if (nextIndex < this.chunks.length) {
        if (this.queuedUtterance && this.queuedIndex === nextIndex) {
          this.activeUtterance = this.queuedUtterance;
          this.queuedUtterance = null;
          this.queuedIndex = null;
          this.updateState({
            status: "playing",
            currentChunkIndex: nextIndex,
            error: null,
          });
          this.startWatchdog(token, nextIndex);
        } else {
          this.speakChunkAt(nextIndex);
        }
      } else {
        this.activeUtterance = null;
        this.queuedUtterance = null;
        this.queuedIndex = null;
        this.updateState({
          status: "idle",
          currentChunkIndex: 0,
          error: null,
        });
      }
    };

    utterance.onerror = (event) => {
      if (token !== this.sessionId) return;
      const errorCode = (event as SpeechSynthesisErrorEvent | undefined)?.error;
      if (errorCode === "interrupted" || errorCode === "canceled") {
        return;
      }
      this.clearWatchdog();
      this.activeUtterance = null;
      this.queuedUtterance = null;
      this.queuedIndex = null;
      this.updateState({
        status: "error",
        error: mapSpeechErrorMessage(errorCode),
      });
    };

    return utterance;
  }

  private speakChunkAt(index: number): void {
    if (index < 0 || index >= this.chunks.length) {
      this.stop();
      return;
    }

    const token = ++this.sessionId;
    this.clearWatchdog();
    this.queuedUtterance = null;
    this.queuedIndex = null;
    this.cancelIfActive();

    const utterance = this.buildUtterance(index, token);
    this.activeUtterance = utterance;
    this.updateState({
      status: "playing",
      currentChunkIndex: index,
      error: null,
    });

    this.adapter.speak(utterance);
    this.startWatchdog(token, index);
  }

  private startWatchdog(token: number, index: number): void {
    if (typeof window === "undefined" || typeof window.setInterval !== "function") return;
    this.silentTicks = 0;
    this.stallTimerId = window.setInterval(() => {
      if (token !== this.sessionId || this.state.status !== "playing") {
        this.clearWatchdog();
        return;
      }
      if (!this.adapter.isSpeaking() && !this.adapter.isPending() && !this.adapter.isPaused()) {
        this.silentTicks += 1;
        // If three consecutive checks (~3s) show speech stopped without firing `onend`,
        // advance cleanly so playback never hangs silently.
        if (this.silentTicks >= 3) {
          this.clearWatchdog();
          const nextIndex = index + 1;
          if (nextIndex < this.chunks.length) {
            this.speakChunkAt(nextIndex);
          } else {
            this.activeUtterance = null;
            this.updateState({ status: "idle", currentChunkIndex: 0, error: null });
          }
        }
      } else {
        this.silentTicks = 0;
      }
    }, 1000);
  }

  private clearWatchdog(): void {
    if (this.stallTimerId !== null && typeof window !== "undefined") {
      window.clearInterval(this.stallTimerId);
    }
    this.stallTimerId = null;
    this.silentTicks = 0;
  }

  private updateState(partial: Partial<WebSpeechControllerState>): void {
    this.state = { ...this.state, ...partial };
    if (partial.currentChunkIndex !== undefined) delete this.state.sourceLine;
    this.onStateChange(this.state);
  }
}
