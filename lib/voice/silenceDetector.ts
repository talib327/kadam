export type SilenceStopReason = "silence" | "initial_silence" | "max_duration" | "manual" | "cancel";

export type SilenceDetectorConfig = {
  /** Sustained silence after detected speech before auto-stopping. */
  silenceAfterSpeechMs: number;
  /** Maximum time to wait for initial speech before stopping without uploading. */
  initialWaitMs: number;
  /** Sustained above-threshold audio required before counting as speech. */
  minSpeechMs: number;
  /** Hard maximum total recording duration. */
  maxRecordingMs: number;
  /** Initial window used to measure ambient noise floor. */
  calibrationMs: number;
  /** Polling interval for RMS level checks. */
  pollIntervalMs: number;
  /** Absolute minimum RMS energy required to trigger speech. */
  minSpeechRms: number;
  /** Maximum clamped noise floor so loud fans do not lock out speech. */
  maxNoiseFloorRms: number;
  /** Trigger threshold multiplier relative to calibrated noise floor. */
  triggerMultiplier: number;
  /** Lower release threshold multiplier (hysteresis) while already speaking. */
  releaseMultiplier: number;
};

/**
 * Initial engineering defaults for automatic end-of-speech detection.
 * NOT yet validated as accessibility thresholds with real older-adult testers.
 */
export const DEFAULT_SILENCE_CONFIG: SilenceDetectorConfig = {
  silenceAfterSpeechMs: 1800,
  initialWaitMs: 7000,
  minSpeechMs: 300,
  maxRecordingMs: 25000,
  calibrationMs: 400,
  pollIntervalMs: 50,
  minSpeechRms: 0.025,
  maxNoiseFloorRms: 0.15,
  triggerMultiplier: 2.5,
  releaseMultiplier: 1.6,
};

export type SilenceDetectorCallbacks = {
  onLevel?: (level: number) => void;
  onSpeechStart?: () => void;
  onAutoStop: (reason: Exclude<SilenceStopReason, "manual" | "cancel">) => void;
};

export type SilenceDetectorHandle = {
  readonly supported: boolean;
  readonly hasSpeech: () => boolean;
  stop: () => void;
};

export function computeRms(samples: Uint8Array): number {
  if (!samples.length) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    const centered = (samples[i] - 128) / 128;
    sum += centered * centered;
  }
  return Math.sqrt(sum / samples.length);
}

/**
 * Pure state-machine analyzer separated from Web Audio objects for deterministic testing.
 */
export class SilenceStateMachine {
  private readonly cfg: SilenceDetectorConfig;
  private startMs: number;
  private calibrationSum = 0;
  private calibrationCount = 0;
  private noiseFloor = 0.01;
  private speechStarted = false;
  private aboveAccumMs = 0;
  private silenceAccumMs = 0;
  private lastSampleMs: number;
  private finished = false;

  constructor(startMs: number, config: Partial<SilenceDetectorConfig> = {}) {
    this.cfg = { ...DEFAULT_SILENCE_CONFIG, ...config };
    this.startMs = startMs;
    this.lastSampleMs = startMs;
  }

  get hasSpeech(): boolean {
    return this.speechStarted;
  }

  get noiseFloorRms(): number {
    return this.noiseFloor;
  }

  process(
    rms: number,
    nowMs: number,
  ): {
    level: number;
    justStartedSpeech: boolean;
    stopReason: Exclude<SilenceStopReason, "manual" | "cancel"> | null;
  } {
    if (this.finished) {
      return { level: 0, justStartedSpeech: false, stopReason: null };
    }

    const elapsed = Math.max(0, nowMs - this.startMs);
    const dt = Math.max(0, nowMs - this.lastSampleMs);
    this.lastSampleMs = nowMs;

    // Normalized visual level (0..1)
    const level = Math.min(1, Math.max(0, rms / 0.25));

    if (elapsed >= this.cfg.maxRecordingMs) {
      this.finished = true;
      return {
        level,
        justStartedSpeech: false,
        stopReason: this.speechStarted ? "max_duration" : "initial_silence",
      };
    }

    // Calibrate ambient floor during initial window (clamped so loud fans do not lock out speech).
    if (elapsed < this.cfg.calibrationMs) {
      this.calibrationSum += rms;
      this.calibrationCount += 1;
      const avg = this.calibrationSum / this.calibrationCount;
      this.noiseFloor = Math.min(this.cfg.maxNoiseFloorRms, Math.max(0.005, avg));
      return { level, justStartedSpeech: false, stopReason: null };
    }

    const triggerThreshold = Math.max(this.cfg.minSpeechRms, this.noiseFloor * this.cfg.triggerMultiplier);
    const releaseThreshold = Math.max(
      this.cfg.minSpeechRms * 0.75,
      this.noiseFloor * this.cfg.releaseMultiplier,
    );

    let justStartedSpeech = false;

    if (!this.speechStarted) {
      if (rms >= triggerThreshold) {
        this.aboveAccumMs += dt;
        if (this.aboveAccumMs >= this.cfg.minSpeechMs) {
          this.speechStarted = true;
          this.silenceAccumMs = 0;
          justStartedSpeech = true;
        }
      } else {
        // Decay spike accumulation so isolated claps or bangs do not trigger speech.
        this.aboveAccumMs = Math.max(0, this.aboveAccumMs - dt * 2);
      }

      if (!this.speechStarted && elapsed >= this.cfg.initialWaitMs) {
        this.finished = true;
        return { level, justStartedSpeech: false, stopReason: "initial_silence" };
      }
      return { level, justStartedSpeech, stopReason: null };
    }

    // After sustained speech has started, use hysteresis release threshold.
    if (rms >= releaseThreshold) {
      this.silenceAccumMs = 0;
    } else {
      this.silenceAccumMs += dt;
      if (this.silenceAccumMs >= this.cfg.silenceAfterSpeechMs) {
        this.finished = true;
        return { level, justStartedSpeech: false, stopReason: "silence" };
      }
    }

    return { level, justStartedSpeech, stopReason: null };
  }
}

type AudioContextCtor = new () => AudioContext;

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

/**
 * Starts native Web Audio energy-based end-of-speech monitoring on an active MediaStream.
 * Energy-based detection cannot distinguish all background TV/voices from human speech.
 * If Web Audio is unavailable, returns `{ supported: false }` so callers keep manual stop + 25s limit.
 */
export function startSilenceDetector(
  stream: MediaStream,
  callbacks: SilenceDetectorCallbacks,
  config: Partial<SilenceDetectorConfig> = {},
): SilenceDetectorHandle {
  const Ctor = getAudioContextCtor();
  if (!Ctor) {
    return {
      supported: false,
      hasSpeech: () => false,
      stop: () => {},
    };
  }

  const cfg = { ...DEFAULT_SILENCE_CONFIG, ...config };
  let context: AudioContext | null = null;
  let source: MediaStreamAudioSourceNode | null = null;
  let analyser: AnalyserNode | null = null;
  let timerId: ReturnType<typeof setInterval> | null = null;
  let stopped = false;

  try {
    context = new Ctor();
    source = context.createMediaStreamSource(stream);
    analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    source.connect(analyser);
  } catch {
    try {
      source?.disconnect();
      analyser?.disconnect();
      if (context && context.state !== "closed") void context.close().catch(() => {});
    } catch {
      // Ignore cleanup errors during fallback.
    }
    return {
      supported: false,
      hasSpeech: () => false,
      stop: () => {},
    };
  }

  const samples = new Uint8Array(analyser.fftSize);
  const machine = new SilenceStateMachine(Date.now(), cfg);

  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
    try {
      source?.disconnect();
    } catch {
      // Ignore disconnect errors.
    }
    try {
      analyser?.disconnect();
    } catch {
      // Ignore disconnect errors.
    }
    if (context && context.state !== "closed") {
      try {
        void context.close().catch(() => {});
      } catch {
        // Ignore close errors.
      }
    }
    source = null;
    analyser = null;
    context = null;
  };

  if (context.state === "suspended") {
    void context.resume().catch(() => {});
  }

  timerId = setInterval(() => {
    if (stopped || !analyser) return;
    analyser.getByteTimeDomainData(samples);
    const rms = computeRms(samples);
    const step = machine.process(rms, Date.now());
    callbacks.onLevel?.(step.level);
    if (step.justStartedSpeech) callbacks.onSpeechStart?.();
    if (step.stopReason) {
      const reason = step.stopReason;
      stop();
      callbacks.onAutoStop(reason);
    }
  }, cfg.pollIntervalMs);

  return {
    supported: true,
    hasSpeech: () => machine.hasSpeech,
    stop,
  };
}
