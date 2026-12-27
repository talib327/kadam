export type NarrationPlaybackStatus =
  | "idle"
  | "loading"
  | "playing"
  | "paused"
  | "ended"
  | "unavailable"
  | "autoplay_blocked";

export const NORMAL_PLAYBACK_RATE = 1.0;
export const SLOW_PLAYBACK_RATE = 0.8;

export interface AudioElementLike {
  src: string;
  currentTime: number;
  playbackRate: number;
  preservesPitch?: boolean;
  webkitPreservesPitch?: boolean;
  onended: (() => void) | null;
  onerror: (() => void) | null;
  onloadedmetadata: (() => void) | null;
  play(): Promise<void>;
  pause(): void;
}

export type AudioPlayerCallbacks = {
  onStatus?: (status: NarrationPlaybackStatus) => void;
  onEnded?: (src: string) => void;
};

/**
 * Single-clip local HTMLAudioElement controller for Exercise Companion narration.
 * - Zero network/API calls to Sarvam or any external TTS provider.
 * - Prevents overlapping clips, stale events after cancellation, and memory leaks.
 * - Preserves playback position on pause/resume and pitch when slowed (0.8x).
 */
export class ExerciseAudioPlayer {
  private audio: AudioElementLike | null = null;
  private currentSrc: string | null = null;
  private savedTime = 0;
  private rate = NORMAL_PLAYBACK_RATE;
  private loadToken = 0;
  private status: NarrationPlaybackStatus = "idle";
  private readonly createAudio: (src: string) => AudioElementLike;
  private readonly callbacks: AudioPlayerCallbacks;

  constructor(options?: {
    createAudio?: (src: string) => AudioElementLike;
    callbacks?: AudioPlayerCallbacks;
  }) {
    this.createAudio =
      options?.createAudio ??
      ((src) => {
        const el = new Audio(src);
        return el as unknown as AudioElementLike;
      });
    this.callbacks = options?.callbacks ?? {};
  }

  getStatus(): NarrationPlaybackStatus {
    return this.status;
  }

  getCurrentSrc(): string | null {
    return this.currentSrc;
  }

  getRate(): number {
    return this.rate;
  }

  getSavedTime(): number {
    return this.audio ? this.audio.currentTime : this.savedTime;
  }

  private emitStatus(next: NarrationPlaybackStatus) {
    this.status = next;
    this.callbacks.onStatus?.(next);
  }

  private applyRate(el: AudioElementLike) {
    el.playbackRate = this.rate;
    if ("preservesPitch" in el) {
      el.preservesPitch = true;
    }
    if ("webkitPreservesPitch" in el) {
      el.webkitPreservesPitch = true;
    }
  }

  private detachAudio() {
    const prev = this.audio;
    this.audio = null;
    if (prev) {
      prev.onended = null;
      prev.onerror = null;
      prev.onloadedmetadata = null;
      try {
        prev.pause();
      } catch {
        // Ignore pause errors during teardown.
      }
      prev.src = "";
    }
  }

  private stopLocalSpeechSynthesis() {
    if (typeof window !== "undefined") {
      try {
        window.speechSynthesis?.cancel();
      } catch {
        // Ignore if unavailable.
      }
    }
  }

  setSlow(slow: boolean): void {
    this.rate = slow ? SLOW_PLAYBACK_RATE : NORMAL_PLAYBACK_RATE;
    if (this.audio) {
      this.applyRate(this.audio);
    }
  }

  async play(src: string, startAtSeconds = 0): Promise<NarrationPlaybackStatus> {
    if (!src || !src.startsWith("/")) {
      this.stopAndReset();
      this.emitStatus("unavailable");
      return "unavailable";
    }

    // Cancel any existing narration or local speech synthesis to prevent overlapping audio.
    this.stopLocalSpeechSynthesis();
    this.detachAudio();
    const token = ++this.loadToken;
    this.currentSrc = src;
    this.savedTime = Math.max(0, startAtSeconds);

    let el: AudioElementLike;
    try {
      el = this.createAudio(src);
    } catch {
      if (token !== this.loadToken) return this.status;
      this.emitStatus("unavailable");
      return "unavailable";
    }

    this.audio = el;
    this.applyRate(el);
    this.emitStatus("loading");

    el.onloadedmetadata = () => {
      if (token !== this.loadToken || this.audio !== el) return;
      if (this.savedTime > 0) {
        try {
          el.currentTime = this.savedTime;
        } catch {
          // Ignore seek errors on unready mock elements.
        }
      }
    };

    // A resume invalidates the previous play promise but keeps the same element.
    el.onended = () => {
      if (this.audio !== el || this.status === "paused" || this.status === "ended") return;
      this.savedTime = 0;
      this.emitStatus("ended");
      this.callbacks.onEnded?.(src);
    };

    el.onerror = () => {
      if (this.audio !== el) return;
      this.detachAudio();
      this.emitStatus("unavailable");
    };

    try {
      if (this.savedTime > 0) {
        el.currentTime = this.savedTime;
      }
      await el.play();
      if (token !== this.loadToken || this.audio !== el) return this.status;
      this.emitStatus("playing");
      return "playing";
    } catch (err) {
      if (token !== this.loadToken || this.audio !== el) return this.status;
      const isAutoplayBlocked =
        err instanceof DOMException
          ? err.name === "NotAllowedError"
          : typeof err === "object" && err !== null && (err as { name?: string }).name === "NotAllowedError";
      if (isAutoplayBlocked) {
        this.emitStatus("autoplay_blocked");
        return "autoplay_blocked";
      }
      this.detachAudio();
      this.emitStatus("unavailable");
      return "unavailable";
    }
  }

  pause(): void {
    this.loadToken += 1;
    if (!this.audio) return;
    this.savedTime = Math.max(0, this.audio.currentTime || this.savedTime);
    try {
      this.audio.pause();
    } catch {
      // Ignore pause errors.
    }
    this.emitStatus("paused");
  }

  async resume(): Promise<NarrationPlaybackStatus> {
    if (!this.currentSrc) {
      this.emitStatus("idle");
      return "idle";
    }
    if (this.audio && this.status === "paused") {
      this.stopLocalSpeechSynthesis();
      const token = ++this.loadToken;
      this.applyRate(this.audio);
      try {
        this.audio.currentTime = this.savedTime;
        await this.audio.play();
        if (token !== this.loadToken) return this.status;
        this.emitStatus("playing");
        return "playing";
      } catch (err) {
        if (token !== this.loadToken) return this.status;
        const isAutoplayBlocked =
          err instanceof DOMException && err.name === "NotAllowedError";
        this.emitStatus(isAutoplayBlocked ? "autoplay_blocked" : "unavailable");
        return this.status;
      }
    }
    return this.play(this.currentSrc, this.savedTime);
  }

  /**
   * Restarts only the current narration line.
   * When `stayPaused` is true, resets playback position to 0 without auto-playing.
   */
  async repeat(stayPaused = false): Promise<NarrationPlaybackStatus> {
    if (!this.currentSrc) return "idle";
    this.savedTime = 0;
    if (stayPaused) {
      if (this.audio) {
        try {
          this.audio.currentTime = 0;
          this.audio.pause();
        } catch {
          // Ignore errors.
        }
      }
      this.emitStatus("paused");
      return "paused";
    }
    return this.play(this.currentSrc, 0);
  }

  stopAndReset(): void {
    this.loadToken += 1;
    this.stopLocalSpeechSynthesis();
    this.detachAudio();
    this.currentSrc = null;
    this.savedTime = 0;
    this.emitStatus("idle");
  }
}
