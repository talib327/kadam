import { describe, expect, it } from "vitest";
import { rankOptedInMembers } from "@/lib/community/leaderboard";
import { distanceKm, filterWithinRadius, roundCoord } from "@/lib/community/near";
import { VIDEO_GUIDES, isVideoGuideAudioLangSupported } from "@/lib/exercise/videoGuides";
import { SUPPORTED_LANGS } from "@/lib/i18n/languages";
import {
  countdownSecondsLeft,
  elapsed,
  finishTimer,
  getDailyGoalMinutes,
  isInCountdown,
  remainingTargetMs,
} from "@/lib/movement";
import { shouldInvokePrismFallback } from "@/lib/prism/activityClassifier";
import { addSteps, STEP_GAP_MS, stepCounter, walked } from "@/lib/steps";
import type { State, TimerState } from "@/lib/types";
import { validateVoiceResponse } from "@/lib/voice/contract";
import { POSTER_MESSAGES } from "@/messages/poster";

describe("Batch 4A & 4B — Step counter & walking results", () => {
  it("counts rhythmic walking peaks after 6 consecutive steps and ignores single bumps", () => {
    const count = stepCounter();
    let total = 0;
    // Simulate 10 rhythmic walking cycles (~500 ms per step, oscillating around 9.8 m/s^2).
    for (let i = 0; i < 100; i++) {
      const t = i * 100;
      const accel = 9.8 + Math.sin((t / 500) * Math.PI * 2) * 2.2;
      total += count(accel, t);
    }
    expect(total).toBeGreaterThanOrEqual(6);

    // Single isolated bump returns 0 steps.
    const bump = stepCounter();
    expect(bump(9.8, 0)).toBe(0);
    expect(bump(15.0, 100)).toBe(0);
    expect(bump(9.8, 200)).toBe(0);
  });

  it("omits pace when sensor coverage has a gap > STEP_GAP_MS", () => {
    const baseTimer: TimerState = { activity: "walk", date: "2026-12-27", started: 0, elapsed: 0, paused: false };
    const withSteps = addSteps(baseTimer, 120, 4_000);
    expect(walked(withSteps, 60_000)).toEqual({ steps: 120 }); // gap at end > 5s -> no pace!

    const continuous = addSteps(
      { activity: "walk", date: "2026-12-27", started: 0, elapsed: 0, paused: false, walk: { steps: 100, seen: 58_000 } },
      20,
      60_000,
    );
    expect(walked(continuous, 60_000)).toEqual({ steps: 120, pace: 120 });

    const gapped = addSteps(baseTimer, 100, STEP_GAP_MS + 1_000);
    expect(gapped.walk?.missed).toBe(true);
    expect(walked(gapped, STEP_GAP_MS + 1_000).pace).toBeUndefined();
  });
});

describe("Batch 4C & 4D — Countdown, duration targets, daily goal, backward compatibility", () => {
  it("excludes countdown seconds and paused time, and uses measured elapsed time on finish", () => {
    const t: TimerState = {
      activity: "walk",
      date: "2026-12-27",
      started: 1_000,
      elapsed: 0,
      paused: false,
      countdownEndsAt: 4_000,
      targetMinutes: 15,
    };
    expect(isInCountdown(t, 2_000)).toBe(true);
    expect(countdownSecondsLeft(t, 2_000)).toBe(2);
    expect(elapsed(t, 2_000)).toBe(0); // countdown NOT counted!
    expect(elapsed(t, 64_000)).toBe(60_000); // exactly 1 active min
    expect(remainingTargetMs(t, 64_000)).toBe(14 * 60_000);

    const state: State = {
      lang: "en",
      name: "Mira",
      activities: ["walk"],
      goals: [],
      logs: [],
      timer: t,
    };
    expect(getDailyGoalMinutes(state)).toBe(10); // PRD §7.2 default!
    const finished = finishTimer(state, 124_000); // 2 active mins (NOT 15!)
    expect(finished.timer).toBeUndefined();
    expect(finished.logs?.[0].minutes).toBe(2);
  });

  it("keeps old saved timers without countdown/target/walk fields working", () => {
    const oldTimer: TimerState = { activity: "yoga", date: "2026-12-27", started: 10_000, elapsed: 30_000, paused: false };
    expect(isInCountdown(oldTimer, 20_000)).toBe(false);
    expect(elapsed(oldTimer, 40_000)).toBe(60_000);
    expect(remainingTargetMs(oldTimer, 40_000)).toBeNull();
  });
});

describe("Batch 4E — Staged video guides (provisional, zero public serving)", () => {
  it("lists all 21 guides attributed to Akash, strictly provisional and not publicly served", () => {
    expect(VIDEO_GUIDES).toHaveLength(21);
    for (const guide of VIDEO_GUIDES) {
      expect(guide.reviewStatus).toBe("provisional");
      expect(guide.isPubliclyServed).toBe(false);
      expect(guide.availableAudioLangs).toEqual(["en", "hi", "kn"]);
      expect(guide.attribution).toContain("Akash");
    }
    expect(isVideoGuideAudioLangSupported("en")).toBe(true);
    expect(isVideoGuideAudioLangSupported("hi")).toBe(true);
    expect(isVideoGuideAudioLangSupported("kn")).toBe(true);
    expect(isVideoGuideAudioLangSupported("bn")).toBe(false);
  });
});

describe("Batch 4F, 4G, 4H — Voice timer/status, nearby filter, leaderboard", () => {
  it("validates timer_control and status_query strictly", () => {
    expect(validateVoiceResponse({ intent: "timer_control", timerAction: "start", activity: "walk", minutes: 15 })).toMatchObject({
      intent: "timer_control",
      timerAction: "start",
      activity: "walk",
      minutes: 15,
    });
    expect(validateVoiceResponse({ intent: "timer_control", timerAction: "destroy" }).intent).toBe("clarify");
    expect(validateVoiceResponse({ intent: "status_query", statusQuery: "steps_current_walk" })).toMatchObject({
      intent: "status_query",
      statusQuery: "steps_current_walk",
    });
    expect(validateVoiceResponse({ intent: "status_query", statusQuery: "secret_data" }).intent).toBe("clarify");
  });

  it("calculates local rounded Haversine distance and filters within radius", () => {
    expect(roundCoord(12.9716)).toBe(12.97);
    const d = distanceKm({ lat: 12.97, lon: 77.59 }, { lat: 13.0, lon: 77.62 });
    expect(d).toBeGreaterThan(3);
    expect(d).toBeLessThan(6);
    const found = filterWithinRadius(
      [{ locality: "Gandhi Nagar" }, { locality: "Shanti Puram" }, { locality: "Nehru Colony" }],
      { lat: 12.97, lon: 77.59 },
      10,
    );
    expect(found.map((f) => f.locality)).toContain("Gandhi Nagar");
    expect(found.map((f) => f.locality)).toContain("Shanti Puram");
    expect(found.map((f) => f.locality)).not.toContain("Nehru Colony");
  });

  it("ranks opted-in members with shared tie places and leaves zero-streak members unranked", () => {
    const ranked = rankOptedInMembers([
      { userId: "a", displayName: "A", streak: 10, optedIn: true },
      { userId: "b", displayName: "B", streak: 7, optedIn: true },
      { userId: "c", displayName: "C", streak: 7, optedIn: true },
      { userId: "d", displayName: "D", streak: 3, optedIn: true },
      { userId: "e", displayName: "E", streak: 0, optedIn: true },
      { userId: "f", displayName: "Hidden", streak: 50, optedIn: false },
    ]);
    expect(ranked.map((r) => ({ id: r.userId, place: r.place }))).toEqual([
      { id: "a", place: 1 },
      { id: "b", place: 2 },
      { id: "c", place: 2 },
      { id: "d", place: 4 },
      { id: "e", place: undefined },
    ]);
  });
});

describe("Batch 4J — Poster 11-language localization & Prism positive-evidence guard", () => {
  it("provides complete non-empty POSTER_MESSAGES for all 11 languages", () => {
    for (const lang of SUPPORTED_LANGS) {
      const m = POSTER_MESSAGES[lang];
      expect(m.modeManual.trim().length).toBeGreaterThan(0);
      expect(m.modeScan.trim().length).toBeGreaterThan(0);
      expect(m.sourceLabels.extracted.trim().length).toBeGreaterThan(0);
      expect(m.sampleLabels.hiYoga.trim().length).toBeGreaterThan(0);
    }
  });

  it("requires positive multilingual evidence before invoking Prism", () => {
    const clarify = validateVoiceResponse({ intent: "clarify" });
    expect(shouldInvokePrismFallback(clarify, "hello how are you", null)).toBe(false);
    expect(shouldInvokePrismFallback(clarify, "क्या मौसम है आज", null)).toBe(false);
    expect(shouldInvokePrismFallback(clarify, "ನೋವು ಇದೆ", null)).toBe(false);
    expect(shouldInvokePrismFallback(clarify, "Maine 20 minute walk kiya", null)).toBe(true);
    expect(shouldInvokePrismFallback(clarify, "मैंने आज योग किया", null)).toBe(true);
  });
});
