import { describe, expect, it } from "vitest";
import { EXERCISE_CATALOG, EXERCISE_CATEGORIES, filterExercisesByCategory } from "@/lib/exercise/catalog";
import {
  applyConfirmedExerciseLog,
  formatTimer,
  INITIAL_SESSION_STATE,
  sessionReducer,
} from "@/lib/exercise/session";
import type { ExerciseItem } from "@/lib/exercise/types";
import { DEV_VOICE_SAMPLES, MockVoiceService, parseVoiceCommand } from "@/lib/exercise/voice";

const sampleDemo = EXERCISE_CATALOG[0];
const sampleApproved: ExerciseItem = {
  ...sampleDemo,
  id: "approved-walk-test",
  activityType: "walk",
  reviewStatus: "approved",
  reviewedBy: "Test Reviewer",
  reviewedAt: "2026-12-25",
};

describe("exercise catalog", () => {
  it("covers all 6 categories and marks all initial items as demo", () => {
    const categoriesPresent = new Set(EXERCISE_CATALOG.map((e) => e.category));
    for (const category of EXERCISE_CATEGORIES) {
      expect(categoriesPresent.has(category)).toBe(true);
    }
    for (const item of EXERCISE_CATALOG) {
      expect(item.reviewStatus).toBe("demo");
      expect(item.steps.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("filters exercises by category cleanly", () => {
    const all = filterExercisesByCategory(EXERCISE_CATALOG, "all");
    expect(all.length).toBe(EXERCISE_CATALOG.length);

    const chair = filterExercisesByCategory(EXERCISE_CATALOG, "chair_based");
    expect(chair.length).toBeGreaterThan(0);
    expect(chair.every((e) => e.category === "chair_based")).toBe(true);
  });
});

describe("exercise session state machine", () => {
  it("follows IDLE -> STARTING -> INSTRUCTION -> ACTIVE -> PAUSED -> ACTIVE -> COMPLETED", () => {
    let s = INITIAL_SESSION_STATE;
    expect(s.status).toBe("IDLE");

    s = sessionReducer(s, { type: "START", exercise: sampleDemo });
    expect(s.status).toBe("STARTING");
    expect(s.stepIndex).toBe(0);
    expect(s.remainingSeconds).toBe(sampleDemo.steps[0].durationSeconds);

    s = sessionReducer(s, { type: "SHOW_INSTRUCTION" });
    expect(s.status).toBe("INSTRUCTION");

    s = sessionReducer(s, { type: "BEGIN_STEP" });
    expect(s.status).toBe("ACTIVE");

    s = sessionReducer(s, { type: "TICK" });
    expect(s.elapsedSeconds).toBe(1);
    expect(s.remainingSeconds).toBe((sampleDemo.steps[0].durationSeconds ?? 0) - 1);

    // Pause freezes both elapsed and remaining timers.
    s = sessionReducer(s, { type: "PAUSE" });
    expect(s.status).toBe("PAUSED");
    const elapsedWhenPaused = s.elapsedSeconds;
    const remainingWhenPaused = s.remainingSeconds;
    s = sessionReducer(s, { type: "TICK" });
    expect(s.elapsedSeconds).toBe(elapsedWhenPaused);
    expect(s.remainingSeconds).toBe(remainingWhenPaused);

    // Resume continues from where it left off.
    s = sessionReducer(s, { type: "RESUME" });
    expect(s.status).toBe("ACTIVE");
    s = sessionReducer(s, { type: "TICK" });
    expect(s.elapsedSeconds).toBe(elapsedWhenPaused + 1);

    // Advance through remaining steps to COMPLETED.
    for (let i = 0; i < sampleDemo.steps.length; i++) {
      s = sessionReducer(s, { type: "NEXT" });
    }
    expect(s.status).toBe("COMPLETED");
  });

  it("supports previous, repeat, slower, help, and immediate stop", () => {
    let s = sessionReducer(INITIAL_SESSION_STATE, { type: "START", exercise: sampleDemo });
    s = sessionReducer(s, { type: "SHOW_INSTRUCTION" });

    // Previous on step 0 stays at 0.
    s = sessionReducer(s, { type: "PREVIOUS" });
    expect(s.stepIndex).toBe(0);

    // Next then Previous revisits step 0.
    s = sessionReducer(s, { type: "NEXT" });
    expect(s.stepIndex).toBe(1);
    s = sessionReducer(s, { type: "PREVIOUS" });
    expect(s.stepIndex).toBe(0);

    // Repeat resets current step duration and increments repeatCount.
    s = sessionReducer(s, { type: "BEGIN_STEP" });
    s = sessionReducer(s, { type: "TICK" });
    s = sessionReducer(s, { type: "REPEAT" });
    expect(s.repeatCount).toBe(1);
    expect(s.remainingSeconds).toBe(sampleDemo.steps[0].durationSeconds);

    // Slower & Help toggles.
    s = sessionReducer(s, { type: "SLOWER" });
    expect(s.slower).toBe(true);
    s = sessionReducer(s, { type: "HELP" });
    expect(s.helpVisible).toBe(true);
    s = sessionReducer(s, { type: "DISMISS_HELP" });
    expect(s.helpVisible).toBe(false);

    // Immediate stop transitions straight to EXITED.
    s = sessionReducer(s, { type: "STOP" });
    expect(s.status).toBe("EXITED");
    const elapsedAfterExit = s.elapsedSeconds;
    s = sessionReducer(s, { type: "TICK" });
    expect(s.elapsedSeconds).toBe(elapsedAfterExit);
  });

  it("formats countdown and elapsed timers cleanly", () => {
    expect(formatTimer(0)).toBe("0:00");
    expect(formatTimer(15)).toBe("0:15");
    expect(formatTimer(75)).toBe("1:15");
    expect(formatTimer(-5)).toBe("0:00");
  });
});

describe("mock voice service and command parsing", () => {
  it("parses all Hindi and Kannada sample commands to their intents", () => {
    for (const lang of ["hi", "kn", "en"] as const) {
      for (const sample of DEV_VOICE_SAMPLES[lang]) {
        expect(parseVoiceCommand(sample.phrase, lang)).toBe(sample.intent);
      }
    }
    expect(parseVoiceCommand("अगला बताओ", "hi")).toBe("NEXT");
    expect(parseVoiceCommand("फिर से बताओ", "hi")).toBe("REPEAT");
    expect(parseVoiceCommand("धीरे बोलो", "hi")).toBe("SLOWER");
    expect(parseVoiceCommand("रुक जाओ", "hi")).toBe("PAUSE");
    expect(parseVoiceCommand("पिछला बताओ", "hi")).toBe("PREVIOUS");
    expect(parseVoiceCommand("ಮುಂದೆ", "kn")).toBe("NEXT");
    expect(parseVoiceCommand("ಮತ್ತೆ ಹೇಳಿ", "kn")).toBe("REPEAT");
    expect(parseVoiceCommand("ನಿಲ್ಲಿಸಿ", "kn")).toBe("PAUSE");
    expect(parseVoiceCommand("random unrelated phrase", "hi")).toBeNull();
  });

  it("flags mock service clearly and handles failure gracefully", async () => {
    const okService = new MockVoiceService();
    expect(okService.isMock).toBe(true);
    const spoken = await okService.speak("Hello", { lang: "hi", rate: "slow" });
    expect(spoken.spoken).toBe(true);

    const failingService = new MockVoiceService({ shouldFail: true });
    await expect(failingService.speak("Hello", { lang: "hi", rate: "normal" })).rejects.toThrow();
    expect(() => failingService.simulateCommand("अगला बताओ", "hi")).toThrow();
  });
});

describe("confirmed exercise completion logging", () => {
  const today = "2026-12-25";

  it("never logs unapproved demo sessions even when user taps Yes", () => {
    const result = applyConfirmedExerciseLog([], sampleDemo, today, true, false);
    expect(result.didLog).toBe(false);
    expect(result.reason).toBe("demo");
    expect(result.logs).toEqual([]);
  });

  it("never logs when user declines confirmation", () => {
    const result = applyConfirmedExerciseLog([], sampleApproved, today, false, false);
    expect(result.didLog).toBe(false);
    expect(result.reason).toBe("declined");
  });

  it("logs approved exercise when confirmed and prevents duplicates", () => {
    const first = applyConfirmedExerciseLog([], sampleApproved, today, true, false);
    expect(first.didLog).toBe(true);
    expect(first.reason).toBe("logged");
    expect(first.logs).toEqual([{ activity: "walk", date: today }]);

    const secondSessionFlag = applyConfirmedExerciseLog(first.logs, sampleApproved, today, true, true);
    expect(secondSessionFlag.didLog).toBe(false);
    expect(secondSessionFlag.reason).toBe("already_logged");

    const dupSameDay = applyConfirmedExerciseLog(first.logs, sampleApproved, today, true, false);
    expect(dupSameDay.didLog).toBe(false);
    expect(dupSameDay.reason).toBe("duplicate");
  });
});
