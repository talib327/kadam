import { afterEach, describe, expect, it, vi } from "vitest";
import { activeDateSet, totalActiveDays } from "@/lib/dailyStreak";
import { finishTimer } from "@/lib/movement";
import { addSteps, walked } from "@/lib/steps";
import { flushActiveSteps, registerActiveStepFlusher, requestStepPermission } from "@/lib/useSteps";
import { SUPPORTED_LANGS } from "@/lib/i18n/languages";
import { BATCH4_MESSAGES } from "@/messages/batch4";
import type { State } from "@/lib/types";

function makeState(overrides: Partial<State> = {}): State {
  return {
    lang: "en",
    name: "Mira",
    activities: ["walk", "yoga"],
    goals: [],
    logs: [],
    ...overrides,
  };
}

describe("Batch 4 audit — finishTimer safeguards", () => {
  it("cancels timer with zero log, zero streak, and zero plant days during countdown", () => {
    const start = 10_000;
    const state = makeState({
      timer: {
        activity: "walk",
        date: "2026-12-27",
        started: start,
        elapsed: 0,
        paused: false,
        countdownEndsAt: start + 3_000,
      },
    });
    const result = finishTimer(state, start + 1_500);
    expect(result).toEqual({ timer: undefined });
    expect(result.logs).toBeUndefined();
    expect(activeDateSet(result.logs ?? state.logs, "2026-12-27").size).toBe(0);
    expect(totalActiveDays(result.logs ?? state.logs, "2026-12-27")).toBe(0);
  });

  it("cancels timer with no log when active elapsed time is zero", () => {
    const start = 20_000;
    const state = makeState({
      timer: {
        activity: "yoga",
        date: "2026-12-27",
        started: start,
        elapsed: 0,
        paused: true,
      },
    });
    const result = finishTimer(state, start + 5_000);
    expect(result).toEqual({ timer: undefined });
    expect(result.logs).toBeUndefined();
  });

  it("cancels timer with no log right when countdown ends (0 ms active elapsed)", () => {
    const start = 30_000;
    const state = makeState({
      timer: {
        activity: "walk",
        date: "2026-12-27",
        started: start,
        elapsed: 0,
        paused: false,
        countdownEndsAt: start + 3_000,
      },
    });
    const result = finishTimer(state, start + 3_000);
    expect(result).toEqual({ timer: undefined });
    expect(result.logs).toBeUndefined();
  });

  it("rejects stale expectedStarted so an old voice command cannot finish a newer timer", () => {
    const newerStart = 50_000;
    const state = makeState({
      timer: {
        activity: "walk",
        date: "2026-12-27",
        started: newerStart,
        elapsed: 0,
        paused: false,
      },
    });
    const result = finishTimer(state, newerStart + 120_000, newerStart - 10_000);
    expect(result).toEqual({});
  });

  it("preserves short positive activity rounding (100 ms active elapsed -> 1 min)", () => {
    const start = 1_000;
    const state = makeState({
      timer: {
        activity: "walk",
        date: "2026-12-27",
        started: start,
        elapsed: 0,
        paused: false,
      },
    });
    const result = finishTimer(state, 1_100, start);
    expect(result.timer).toBeUndefined();
    expect(result.logs).toHaveLength(1);
    expect(result.logs?.[0].minutes).toBe(1);
  });

  it("attaches final flushed steps and omits pace when sensor coverage had a gap", () => {
    const start = 0;
    let timer: NonNullable<State["timer"]> = {
      activity: "walk",
      date: "2026-12-27",
      started: start,
      elapsed: 0,
      paused: false,
    };
    timer = addSteps(timer, 120, 60_000); // > STEP_GAP_MS gap marks missed=true
    const state = makeState({ timer });
    const result = finishTimer(state, 60_000, start);
    expect(result.logs?.[0].steps).toBe(120);
    expect(result.logs?.[0].pace).toBeUndefined();

    // Complete coverage returns a reliable pace.
    const clean = walked({ walk: { steps: 100, seen: 60_000 } }, 60_000);
    expect(clean).toEqual({ steps: 100, pace: 100 });
  });
});

describe("Batch 4 audit — active step flusher & motion permission", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("registers, invokes, and cleanly unregisters active step flusher without leaking", () => {
    const first = vi.fn();
    const second = vi.fn();

    const unregisterFirst = registerActiveStepFlusher(first);
    flushActiveSteps();
    expect(first).toHaveBeenCalledTimes(1);

    const unregisterSecond = registerActiveStepFlusher(second);
    // Unregistering an older session must NOT clear the newer active flusher.
    unregisterFirst();
    flushActiveSteps();
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);

    unregisterSecond();
    flushActiveSteps();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it("handles unsupported, denied, and granted DeviceMotionEvent permissions safely", async () => {
    vi.stubGlobal("window", {});
    vi.stubGlobal("DeviceMotionEvent", undefined);
    expect(await requestStepPermission()).toBe("unsupported");

    vi.stubGlobal("window", { DeviceMotionEvent: {} });
    vi.stubGlobal("DeviceMotionEvent", {
      requestPermission: vi.fn().mockResolvedValue("denied"),
    });
    expect(await requestStepPermission()).toBe("denied");

    vi.stubGlobal("DeviceMotionEvent", {
      requestPermission: vi.fn().mockRejectedValue(new Error("blocked")),
    });
    expect(await requestStepPermission()).toBe("denied");

    vi.stubGlobal("DeviceMotionEvent", {
      requestPermission: vi.fn().mockResolvedValue("granted"),
    });
    expect(await requestStepPermission()).toBe("granted");
  });
});

describe("Batch 4 audit — storage failure protection", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("returns false from update() when localStorage.setItem throws", async () => {
    const listeners = new Set<EventListener>();
    const savedProfile = JSON.stringify(makeState());
    vi.stubGlobal("window", {
      addEventListener: (name: string, fn: EventListener) => {
        if (name === "storage") listeners.add(fn);
      },
      removeEventListener: (name: string, fn: EventListener) => {
        if (name === "storage") listeners.delete(fn);
      },
    });
    vi.stubGlobal("localStorage", {
      getItem: vi.fn(() => savedProfile),
      setItem: vi.fn(() => {
        throw new Error("QuotaExceededError");
      }),
    });

    vi.resetModules();
    const store = await import("@/lib/store");
    const committed = store.update((s) => ({
      logs: [...s.logs, { activity: "walk", date: "2026-12-27", minutes: 10, at: 1000 }],
    }));
    expect(committed).toBe(false);
    // Subsequent reads still see the original unmodified profile.
    const diary = store.readDiary();
    expect(diary && typeof diary === "object" ? diary.logs : null).toEqual([]);
  });
});

describe("Batch 4 audit — 11-language localization parity", () => {
  it("defines every BATCH4_MESSAGES key with non-empty text across all 11 languages", () => {
    const refKeys = Object.keys(BATCH4_MESSAGES.en) as Array<keyof typeof BATCH4_MESSAGES.en>;
    expect(SUPPORTED_LANGS).toHaveLength(11);

    for (const lang of SUPPORTED_LANGS) {
      const dict = BATCH4_MESSAGES[lang];
      expect(dict).toBeDefined();
      for (const key of refKeys) {
        const value = dict[key];
        expect(value, `${lang}.${key} should be defined`).toBeDefined();
        if (typeof value === "function") {
          const sample =
            key === "dailyGoalRemaining" || key === "voiceTimeRem" || key === "standingsStreak" || key === "nearbyBtn" || key === "approxKmTag" || key === "videoSectionTitle" || key === "voiceStepsCount"
              ? (value as (n: number) => string)(5)
              : key === "videoAttribution"
                ? (value as (who: string, min: number) => string)("Akash", 3)
                : key === "voiceTimerStarted"
                  ? (value as (a: string, m?: number) => string)("Walk", 10)
                  : key === "voiceWalkLast"
                    ? (value as (m: number, s?: number) => string)(10, 800)
                    : key === "voiceRecentLast"
                      ? (value as (a: string, m: number) => string)("Walk", 10)
                      : (value as (s: string) => string)("test");
          expect(sample.trim().length, `${lang}.${key}() should be non-empty`).toBeGreaterThan(0);
        } else {
          expect((value as string).trim().length, `${lang}.${key} should be non-empty`).toBeGreaterThan(0);
        }
      }
    }
  });
});
