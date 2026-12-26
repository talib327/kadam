import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  computeRms,
  DEFAULT_SILENCE_CONFIG,
  SilenceStateMachine,
  startSilenceDetector,
} from "../../lib/voice/silenceDetector";

function fillRms(samples: Uint8Array, rms: number) {
  const offset = Math.round(rms * 128);
  for (let i = 0; i < samples.length; i++) {
    samples[i] = i % 2 === 0 ? Math.min(255, 128 + offset) : Math.max(0, 128 - offset);
  }
}

describe("SilenceStateMachine", () => {
  it("computes RMS accurately for silence and non-silent signal", () => {
    const silent = new Uint8Array(128).fill(128);
    expect(computeRms(silent)).toBe(0);
    const loud = new Uint8Array(128);
    fillRms(loud, 0.25);
    expect(computeRms(loud)).toBeGreaterThan(0.2);
  });

  it("detects sustained speech followed by 1.8s silence and stops automatically", () => {
    const m = new SilenceStateMachine(0);
    // 0..400ms calibration (quiet room)
    for (let t = 50; t <= 400; t += 50) {
      expect(m.process(0.005, t).stopReason).toBeNull();
    }
    // 450..800ms sustained speech
    let started = false;
    for (let t = 450; t <= 800; t += 50) {
      const s = m.process(0.12, t);
      if (s.justStartedSpeech) started = true;
      expect(s.stopReason).toBeNull();
    }
    expect(started).toBe(true);
    expect(m.hasSpeech).toBe(true);

    // 1.0s pause (should NOT stop yet)
    for (let t = 850; t <= 1800; t += 50) {
      expect(m.process(0.005, t).stopReason).toBeNull();
    }
    // Speak again (resets silence accumulator)
    expect(m.process(0.1, 1850).stopReason).toBeNull();
    expect(m.process(0.1, 1900).stopReason).toBeNull();

    // Now sustained 1.8s silence -> stops with "silence"
    let reason = null;
    for (let t = 1950; t <= 3800; t += 50) {
      const r = m.process(0.004, t).stopReason;
      if (r) {
        reason = r;
        break;
      }
    }
    expect(reason).toBe("silence");
  });

  it("ignores isolated noise spikes and handles continuous fan noise calibration", () => {
    const m = new SilenceStateMachine(0);
    // Moderate ceiling-fan noise during calibration (~0.04 RMS)
    for (let t = 50; t <= 400; t += 50) {
      m.process(0.04, t);
    }
    expect(m.noiseFloorRms).toBeCloseTo(0.04, 2);

    // Brief single spike at 500ms
    m.process(0.25, 500);
    m.process(0.04, 550);
    m.process(0.04, 600);
    expect(m.hasSpeech).toBe(false);

    // Fan stays steady -> never falsely triggers speech
    for (let t = 650; t <= 3000; t += 50) {
      m.process(0.045, t);
    }
    expect(m.hasSpeech).toBe(false);

    // Quiet speaker still triggers above calibrated threshold
    for (let t = 3050; t <= 3450; t += 50) {
      m.process(0.12, t);
    }
    expect(m.hasSpeech).toBe(true);
  });

  it("triggers initial_silence timeout when no speech occurs within 7s", () => {
    const m = new SilenceStateMachine(0);
    let reason = null;
    for (let t = 50; t <= DEFAULT_SILENCE_CONFIG.initialWaitMs + 100; t += 50) {
      const r = m.process(0.003, t).stopReason;
      if (r) {
        reason = r;
        break;
      }
    }
    expect(reason).toBe("initial_silence");
  });

  it("triggers max_duration at 25s during continuous speech", () => {
    const m = new SilenceStateMachine(0);
    let reason = null;
    for (let t = 50; t <= DEFAULT_SILENCE_CONFIG.maxRecordingMs + 100; t += 50) {
      const rms = t <= 400 ? 0.005 : 0.15;
      const r = m.process(rms, t).stopReason;
      if (r) {
        reason = r;
        break;
      }
    }
    expect(reason).toBe("max_duration");
  });
});

describe("startSilenceDetector lifecycle & fallback", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("falls back cleanly when Web Audio API is unavailable", () => {
    vi.stubGlobal("window", {});
    const handle = startSilenceDetector({} as MediaStream, { onAutoStop: vi.fn() });
    expect(handle.supported).toBe(false);
    expect(handle.hasSpeech()).toBe(false);
    expect(() => handle.stop()).not.toThrow();
  });

  it("cleans up AudioContext and nodes on stop/cancel and on auto-stop", () => {
    let currentRms = 0.005;
    const disconnectSource = vi.fn();
    const disconnectAnalyser = vi.fn();
    const closeCtx = vi.fn(async () => {});
    const onAutoStop = vi.fn();
    const onSpeechStart = vi.fn();

    class FakeAudioContext {
      state = "running";
      createMediaStreamSource() {
        return { connect: vi.fn(), disconnect: disconnectSource };
      }
      createAnalyser() {
        return {
          fftSize: 256,
          disconnect: disconnectAnalyser,
          getByteTimeDomainData(buf: Uint8Array) {
            fillRms(buf, currentRms);
          },
        };
      }
      close = closeCtx;
      resume = vi.fn(async () => {});
    }

    vi.stubGlobal("window", { AudioContext: FakeAudioContext });
    const handle = startSilenceDetector({} as MediaStream, { onAutoStop, onSpeechStart });
    expect(handle.supported).toBe(true);

    // Rapid manual stop cleans up everything and never fires onAutoStop
    handle.stop();
    handle.stop(); // idempotent
    expect(disconnectSource).toHaveBeenCalledTimes(1);
    expect(disconnectAnalyser).toHaveBeenCalledTimes(1);
    expect(closeCtx).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(10000);
    expect(onAutoStop).not.toHaveBeenCalled();

    // Auto-stop path also releases all resources
    const closeCtx2 = vi.fn(async () => {});
    class FakeAudioContext2 extends FakeAudioContext {
      override close = closeCtx2;
    }
    vi.stubGlobal("window", { AudioContext: FakeAudioContext2 });
    const autoStop2 = vi.fn();
    const handle2 = startSilenceDetector({} as MediaStream, { onAutoStop: autoStop2 });
    vi.advanceTimersByTime(450); // calibrate
    currentRms = 0.18;
    vi.advanceTimersByTime(500); // sustained speech
    expect(handle2.hasSpeech()).toBe(true);
    currentRms = 0.003;
    vi.advanceTimersByTime(2000); // sustained silence
    expect(autoStop2).toHaveBeenCalledWith("silence");
    expect(closeCtx2).toHaveBeenCalledTimes(1);
  });
});
