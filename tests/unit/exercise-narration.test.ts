import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ExerciseAudioPlayer,
  NORMAL_PLAYBACK_RATE,
  SLOW_PLAYBACK_RATE,
  type AudioElementLike,
} from "../../lib/exercise/audioPlayer";
import { EXERCISE_CATALOG } from "../../lib/exercise/catalog";
import {
  buildExerciseAudioPath,
  resolveNarrationAsset,
  resolveStartNarrationQueue,
  SAFETY_LINE_ID,
} from "../../lib/exercise/narration";
import { buildNarrationManifest } from "../../lib/exercise/narrationManifest";
import {
  applyConfirmedExerciseLog,
  INITIAL_SESSION_STATE,
  sessionReducer,
} from "../../lib/exercise/session";
import type { ExerciseItem } from "../../lib/exercise/types";

class FakeAudio implements AudioElementLike {
  src: string;
  currentTime = 0;
  playbackRate = 1;
  preservesPitch = false;
  webkitPreservesPitch = false;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onloadedmetadata: (() => void) | null = null;
  playCalls = 0;
  pauseCalls = 0;
  private playImpl?: () => Promise<void>;

  constructor(src: string, playImpl?: () => Promise<void>) {
    this.src = src;
    this.playImpl = playImpl;
  }

  async play(): Promise<void> {
    this.playCalls += 1;
    if (this.playImpl) return this.playImpl();
  }

  pause(): void {
    this.pauseCalls += 1;
  }
}

const blockedFetch = vi.fn(async (input: RequestInfo | URL) => {
  throw new Error(`Unexpected external/TTS request blocked during exercise playback: ${String(input)}`);
});

const demoExercise = EXERCISE_CATALOG[0];
const approvedExercise: ExerciseItem = {
  ...demoExercise,
  id: "approved-neck-test",
  reviewStatus: "approved",
  reviewedBy: "Yoga Teacher",
  reviewedAt: "2026-12-27",
};

describe("Phase 4 — Exercise narration asset resolution & safety", () => {
  it("1–4: resolves English, Hindi, and Kannada paths deterministically and rejects unsafe segments", () => {
    for (const lang of ["en", "hi", "kn"] as const) {
      const asset = resolveNarrationAsset(demoExercise, demoExercise.steps[0].id, lang);
      expect(asset?.src).toBe(`/audio/exercises/${demoExercise.id}/${lang}/${demoExercise.steps[0].id}.mp3`);
      expect(asset?.lang).toBe(lang);
      expect(asset?.text).toBe(demoExercise.steps[0].instruction[lang]);
      expect(asset?.isApproved).toBe(false);
    }

    // Path traversal / unsafe IDs rejected
    expect(buildExerciseAudioPath("../secret", "en", "step-1")).toBeNull();
    expect(buildExerciseAudioPath("safe-id", "en", "../../etc")).toBeNull();
    expect(buildExerciseAudioPath("safe-id", "fr" as "en", "step-1")).toBeNull();
    expect(resolveNarrationAsset(demoExercise, "non-existent-step", "hi")).toBeNull();
  });

  it("keeps the first instruction pending through a paused intro and ignores stale completion", async () => {
    const queue = resolveStartNarrationQueue(approvedExercise, "en", {en: "fixture"});
    const clips: AudioElementLike[] = [];
    const sources: string[] = [];
    const player = new ExerciseAudioPlayer({
      createAudio(src) {
        const clip: AudioElementLike = {src, currentTime: 0, playbackRate: 1,
          onended: null, onerror: null, onloadedmetadata: null, play: async () => {}, pause() {}};
        sources.push(src);
        clips.push(clip);
        return clip;
      },
      callbacks: {onEnded() {
        const next = queue.shift();
        if (next) void player.play(next.src);
      }},
    });
    await player.play(queue.shift()!.src);
    const ended = clips[0].onended!;
    clips[0].currentTime = 1.5;
    player.pause();
    ended();
    expect(clips).toHaveLength(1);
    await player.resume();
    expect(player.getSavedTime()).toBe(1.5);
    clips[0].onended!();
    ended();
    expect(sources).toEqual([
      buildExerciseAudioPath(approvedExercise.id, "en", SAFETY_LINE_ID),
      buildExerciseAudioPath(approvedExercise.id, "en", approvedExercise.steps[0].id),
    ]);
    player.stopAndReset();
  });

  it("6 & 27: queues approved safety introduction first and never plays mismatched language", () => {
    const safetyText = {
      en: "Stop if you feel pain or dizziness.",
      hi: "दर्द या चक्कर आने पर रुकिए।",
    };

    const enQueue = resolveStartNarrationQueue(approvedExercise, "en", safetyText);
    expect(enQueue.map((q) => q.lineId)).toEqual([SAFETY_LINE_ID, approvedExercise.steps[0].id]);

    // Kannada safety text missing -> must NOT substitute English/Hindi safety text
    const knQueue = resolveStartNarrationQueue(approvedExercise, "kn", safetyText);
    expect(knQueue).toEqual([]);

    // Demo exercise never marks itself approved even if safetyText is passed
    const demoQueue = resolveStartNarrationQueue(demoExercise, "en", safetyText);
    expect(demoQueue.every((q) => q.isApproved === false)).toBe(true);
    expect(demoQueue[0].lineId).toBe(demoExercise.steps[0].id);
  });

  it("verifies local synthetic WAV test fixtures exist outside public/audio/", () => {
    const fixtureDir = path.join(process.cwd(), "tests", "fixtures", "audio");
    for (const file of ["safety-tone.wav", "step-1-tone.wav", "step-2-tone.wav", "silence.wav"]) {
      const buf = fs.readFileSync(path.join(fixtureDir, file));
      expect(buf.toString("ascii", 0, 4)).toBe("RIFF");
      expect(buf.toString("ascii", 8, 12)).toBe("WAVE");
    }
    expect(fs.existsSync(path.join(process.cwd(), "public", "audio"))).toBe(false);
  });
});

describe("Phase 4 — ExerciseAudioPlayer playback, lifecycle & zero network", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", blockedFetch);
    vi.clearAllMocks();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("5, 7–10: does not auto-play, pauses preserving position, resumes, repeats, and slows to 0.8x", async () => {
    const created: FakeAudio[] = [];
    const player = new ExerciseAudioPlayer({
      createAudio: (src) => {
        const el = new FakeAudio(src);
        created.push(el);
        return el;
      },
    });
    expect(player.getStatus()).toBe("idle");
    expect(created).toHaveLength(0);

    // Play step 1
    expect(await player.play("/audio/exercises/ex/en/step-1.mp3")).toBe("playing");
    const first = created[0];
    expect(first.playbackRate).toBe(NORMAL_PLAYBACK_RATE);

    // Slower playback changes local rate and preserves pitch
    player.setSlow(true);
    expect(first.playbackRate).toBe(SLOW_PLAYBACK_RATE);
    expect(first.preservesPitch).toBe(true);

    // Pause saves currentTime
    first.currentTime = 4.2;
    player.pause();
    expect(player.getStatus()).toBe("paused");
    expect(first.pauseCalls).toBe(1);
    expect(player.getSavedTime()).toBeCloseTo(4.2, 2);

    // Resume keeps saved time & slower rate
    expect(await player.resume()).toBe("playing");
    expect(first.currentTime).toBeCloseTo(4.2, 2);
    expect(first.playbackRate).toBe(SLOW_PLAYBACK_RATE);

    // Repeat while paused stays paused and resets time to 0
    player.pause();
    expect(await player.repeat(true)).toBe("paused");
    expect(player.getSavedTime()).toBe(0);

    // Repeat while playing restarts current clip cleanly
    expect(await player.repeat(false)).toBe("playing");
    expect(blockedFetch).not.toHaveBeenCalled();
  });

  it("11–18, 24–25, 28: prevents overlap on rapid navigation, handles errors/autoplay, ignores stale events, cleans up", async () => {
    const created: FakeAudio[] = [];
    let mode: "ok" | "error" | "autoplay" | "hang" = "ok";
    const player = new ExerciseAudioPlayer({
      createAudio: (src) => {
        const el = new FakeAudio(src, async () => {
          if (mode === "autoplay") throw new DOMException("Blocked", "NotAllowedError");
          if (mode === "error") throw new Error("Decode error");
          if (mode === "hang") return new Promise<void>(() => {});
        });
        created.push(el);
        return el;
      },
    });

    // Next/Previous stops previous clip immediately
    await player.play("/audio/exercises/ex/hi/step-1.mp3");
    const s1 = created[0];
    await player.play("/audio/exercises/ex/hi/step-2.mp3");
    expect(s1.pauseCalls).toBeGreaterThanOrEqual(1);
    expect(s1.src).toBe("");
    // Stale ended event from s1 must NOT change status
    const statusBefore = player.getStatus();
    s1.onended?.();
    expect(player.getStatus()).toBe(statusBefore);

    // Missing / invalid external path produces safe unavailable fallback
    expect(await player.play("https://evil.example/a.mp3")).toBe("unavailable");
    expect(await player.play("")).toBe("unavailable");

    // Autoplay rejection handled cleanly
    mode = "autoplay";
    expect(await player.play("/audio/exercises/ex/kn/step-1.mp3")).toBe("autoplay_blocked");

    // Audio error handled cleanly
    mode = "error";
    expect(await player.play("/audio/exercises/ex/kn/step-2.mp3")).toBe("unavailable");

    // Cancelled delayed load ignores late events & stops cleanly
    mode = "hang";
    const delayed = player.play("/audio/exercises/ex/en/step-1.mp3");
    player.stopAndReset();
    expect(player.getStatus()).toBe("idle");
    expect(player.getCurrentSrc()).toBeNull();
    void delayed;

    // Zero fetch/TTS calls across all operations
    expect(blockedFetch).not.toHaveBeenCalled();
  });

  it("19, 22–23: session REPEAT while paused stays paused and narration never logs demo/duplicate activity", () => {
    let s = sessionReducer(INITIAL_SESSION_STATE, { type: "START", exercise: demoExercise });
    s = sessionReducer(s, { type: "SHOW_INSTRUCTION" });
    s = sessionReducer(s, { type: "BEGIN_STEP" });
    s = sessionReducer(s, { type: "PAUSE" });
    s = sessionReducer(s, { type: "REPEAT" });
    expect(s.status).toBe("PAUSED");
    expect(s.repeatCount).toBe(1);

    // Demo session never logs even on Yes
    expect(applyConfirmedExerciseLog([], demoExercise, "2026-12-27", true, false).didLog).toBe(false);
    // Approved session logs only once
    const first = applyConfirmedExerciseLog([], approvedExercise, "2026-12-27", true, false);
    expect(first.didLog).toBe(true);
    expect(applyConfirmedExerciseLog(first.logs, approvedExercise, "2026-12-27", true, true).didLog).toBe(false);
  });
});

describe("Phase 4 — Dry-run Bulbul narration manifest validator", () => {
  it("20–21, 26: rejects demo/unapproved scripts, emotion tags, missing languages, swapped L/R, and unsafe paths", () => {
    const baseInput = {
      exerciseId: "chair-stretch",
      reviewStatus: "approved" as const,
      englishSourceLines: ["Raise your right hand gently."],
      lines: [
        {
          lineId: "step-1",
          tone: "calm",
          text: {
            en: "Raise your right hand gently.",
            hi: "अपना दायाँ हाथ धीरे से उठाएँ।",
            kn: "ನಿಮ್ಮ ಬಲ ಕೈಯನ್ನು ನಿಧಾನವಾಗಿ ಎತ್ತಿ.",
          },
        },
      ],
    };

    const ok = buildNarrationManifest(baseInput);
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.entries).toHaveLength(3);
      expect(ok.entries[0].model).toBe("bulbul:v4-flash");
      expect(ok.entries[0].outputPath).toBe("public/audio/exercises/chair-stretch/en/step-1.mp3");
    }

    // Rejects demo status
    expect(buildNarrationManifest({ ...baseInput, reviewStatus: "demo" }).ok).toBe(false);

    // Rejects emotion/SSML tag inside spoken text
    expect(
      buildNarrationManifest({
        ...baseInput,
        lines: [{ ...baseInput.lines[0], text: { ...baseInput.lines[0].text, en: "[calm] Raise your right hand gently." } }],
      }).ok,
    ).toBe(false);

    // Rejects unsafe path segment
    expect(buildNarrationManifest({ ...baseInput, exerciseId: "../bad" }).ok).toBe(false);

    // Rejects missing language
    expect(
      buildNarrationManifest({
        ...baseInput,
        lines: [{ ...baseInput.lines[0], text: { ...baseInput.lines[0].text, kn: "" } }],
      }).ok,
    ).toBe(false);

    // Rejects swapped left/right
    expect(
      buildNarrationManifest({
        ...baseInput,
        lines: [{ ...baseInput.lines[0], text: { ...baseInput.lines[0].text, hi: "अपना बायाँ हाथ धीरे से उठाएँ।" } }],
      }).ok,
    ).toBe(false);
  });
});
