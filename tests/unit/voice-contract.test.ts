import { describe, expect, it } from "vitest";
import {
  computeProgressValue,
  deduplicateEntries,
  NAV_TARGETS,
  validateVoiceResponse,
} from "../../lib/voice/contract";
import { MAX_NAV_HISTORY, popNavHistory, pushNavHistory } from "../../lib/voice/navigation";
import type { Screen } from "../../components/BottomNav";
import type { Log } from "../../lib/types";

describe("validateVoiceResponse", () => {
  it("accepts valid multi-entry log responses and drops extra fields", () => {
    const out = validateVoiceResponse({
      intent: "log",
      entries: [
        { activity: "walk", day: "today", minutes: 30, extra: "ignore me" },
        { activity: "badminton", day: "yesterday", minutes: null },
      ],
      message: "Ignore arbitrary LLM text",
      script: "<script>alert(1)</script>",
    });
    expect(out).toEqual({
      intent: "log",
      entries: [
        { activity: "walk", day: "today", minutes: 30, note: "" },
        { activity: "badminton", day: "yesterday", minutes: null, note: "" },
      ],
      activity: null,
      query: null,
      target: null,
      period: "today",
    });
    expect("message" in out).toBe(false);
    expect("script" in out).toBe(false);
  });

  it("downgrades log with zero valid entries to help", () => {
    const out = validateVoiceResponse({
      intent: "log",
      entries: [
        { activity: "running", day: "today", minutes: 20 },
        { activity: "walk", day: "tomorrow", minutes: 10 },
        { activity: "walk", day: "today", minutes: 0 },
        { activity: "walk", day: "today", minutes: 181 },
        { activity: "walk", day: "today", minutes: 12.5 },
      ],
    });
    expect(out.intent).toBe("help");
    expect(out.entries).toEqual([]);
  });

  it("supports find_guide and find_group with optional allowlisted activity", () => {
    expect(validateVoiceResponse({ intent: "find_guide", activity: "yoga" })).toMatchObject({
      intent: "find_guide",
      activity: "yoga",
      entries: [],
    });
    expect(validateVoiceResponse({ intent: "find_group", activity: "walk" })).toMatchObject({
      intent: "find_group",
      activity: "walk",
      entries: [],
    });
    expect(validateVoiceResponse({ intent: "find_group", activity: "swimming" })).toMatchObject({
      intent: "find_group",
      activity: null,
      entries: [],
    });
  });

  it("validates progress queries strictly", () => {
    expect(validateVoiceResponse({ intent: "progress", query: "active_days_this_week" })).toMatchObject({
      intent: "progress",
      query: "active_days_this_week",
    });
    expect(validateVoiceResponse({ intent: "progress", query: "current_streak" })).toMatchObject({
      intent: "progress",
      query: "current_streak",
    });
    expect(validateVoiceResponse({ intent: "progress", query: "minutes_today" })).toMatchObject({
      intent: "progress",
      query: "minutes_today",
    });
    expect(validateVoiceResponse({ intent: "progress", query: "calories_burned" }).intent).toBe("help");
  });

  it("strips entries and arbitrary text on health requests (prompt-injection safe)", () => {
    const out = validateVoiceResponse({
      intent: "health",
      entries: [{ activity: "walk", day: "today", minutes: 30 }],
      advice: "Take 2 painkillers",
      query: "current_streak",
      activity: "yoga",
    });
    expect(out).toEqual({
      intent: "health",
      entries: [],
      activity: null,
      query: null,
      target: null,
      period: "today",
    });
  });

  it("validates all 6 allowlisted navigate targets, back, and clarify (rejecting URLs/scripts)", () => {
    for (const target of NAV_TARGETS) {
      expect(validateVoiceResponse({ intent: "navigate", target })).toEqual({
        intent: "navigate",
        entries: [],
        activity: null,
        query: null,
        target,
        period: "today",
      });
    }
    expect(validateVoiceResponse({ intent: "navigate", target: "exercise", activity: "yoga" })).toMatchObject({
      intent: "navigate",
      target: "exercise",
      activity: "yoga",
    });
    expect(validateVoiceResponse({ intent: "back" }).intent).toBe("back");
    expect(validateVoiceResponse({ intent: "cancel" })).toEqual({
      intent: "cancel",
      entries: [],
      activity: null,
      query: null,
      target: null,
      period: "today",
    });
    // Cancel must strip any injected navigation target or log entries.
    expect(
      validateVoiceResponse({
        intent: "cancel",
        target: "home",
        entries: [{ activity: "walk", day: "today", minutes: 30 }],
      }),
    ).toEqual({
      intent: "cancel",
      entries: [],
      activity: null,
      query: null,
      target: null,
      period: "today",
    });
    expect(validateVoiceResponse({ intent: "clarify" }).intent).toBe("clarify");
    for (const badTarget of ["https://evil.example", "javascript:alert(1)", "admin", "progress", null, undefined]) {
      expect(validateVoiceResponse({ intent: "navigate", target: badTarget }).intent).toBe("clarify");
    }
  });

  it("remains backward-compatible when legacy voice mocks omit target", () => {
    expect(
      validateVoiceResponse({
        intent: "log",
        entries: [{ activity: "walk", day: "today", minutes: 20 }],
      }),
    ).toMatchObject({ intent: "log", target: null, entries: [{ activity: "walk", day: "today", minutes: 20 }] });
  });

  it("validates activity_confirm and community_action strictly", () => {
    expect(validateVoiceResponse({ intent: "activity_confirm", decision: "yes" })).toMatchObject({
      intent: "activity_confirm",
      decision: "yes",
    });
    expect(validateVoiceResponse({ intent: "activity_confirm", decision: "maybe" }).intent).toBe("clarify");
    expect(validateVoiceResponse({ intent: "community_action", communityAction: "open_discussion", activity: "walk" })).toMatchObject({
      intent: "community_action",
      communityAction: "open_discussion",
      activity: "walk",
    });
    expect(validateVoiceResponse({ intent: "community_action", communityAction: "delete_database" }).intent).toBe("clarify");
  });

  it("downgrades unsupported intents and malformed payloads to help", () => {
    for (const bad of [
      null,
      undefined,
      "log",
      42,
      { intent: "delete_all_data" },
      { intent: "execute_js", code: "alert(1)" },
      { intent: "__proto__" },
    ]) {
      expect(validateVoiceResponse(bad).intent).toBe("help");
    }
  });

  it("deduplicates identical entries within a batch without dropping distinct durations", () => {
    const entries = deduplicateEntries([
      { activity: "walk", day: "today", minutes: 30, note: "" },
      { activity: "walk", day: "today", minutes: 30, note: "" },
      { activity: "walk", day: "today", minutes: 15, note: "" },
      { activity: "walk", day: "yesterday", minutes: 30, note: "" },
    ]);
    expect(entries).toHaveLength(3);
  });
});

describe("computeProgressValue (deterministic IST)", () => {
  // 2026-12-26 is Saturday; week starts Monday 2026-12-21.
  const today = "2026-12-26";
  const logs: Log[] = [
    { activity: "walk", date: "2026-12-20", minutes: 20 }, // previous Sunday
    { activity: "walk", date: "2026-12-24", minutes: 15 }, // Thursday
    { activity: "yoga", date: "2026-12-25", minutes: 10 }, // Friday
    { activity: "walk", date: "2026-12-26", minutes: 25 }, // Saturday (today)
    { activity: "badminton", date: "2026-12-26", minutes: 15 }, // today again
  ];

  it("calculates active days this week (Mon-Sun)", () => {
    expect(computeProgressValue(logs, today, "active_days_this_week")).toBe(3);
  });

  it("calculates current consecutive-day streak", () => {
    expect(computeProgressValue(logs, today, "current_streak")).toBe(3);
  });

  it("calculates today's total minutes across activities", () => {
    expect(computeProgressValue(logs, today, "minutes_today")).toBe(40);
  });

  it("returns zero when there are no logs", () => {
    expect(computeProgressValue([], today, "active_days_this_week")).toBe(0);
    expect(computeProgressValue([], today, "current_streak")).toBe(0);
    expect(computeProgressValue([], today, "minutes_today")).toBe(0);
  });
});

describe("bounded internal navigation history", () => {
  it("supports multiple consecutive Back commands without ping-ponging", () => {
    let h: Screen[] = [];
    h = pushNavHistory(h, "today", "community");
    h = pushNavHistory(h, "community", "community"); // duplicate ignored
    h = pushNavHistory(h, "community", "exercise");
    h = pushNavHistory(h, "exercise", "settings");
    expect(h).toEqual(["today", "community", "exercise"]);

    const s1 = popNavHistory(h, "settings");
    expect(s1.target).toBe("exercise");
    const s2 = popNavHistory(s1.history, "exercise");
    expect(s2.target).toBe("community");
    const s3 = popNavHistory(s2.history, "community");
    expect(s3.target).toBe("today");
    const s4 = popNavHistory(s3.history, "today");
    expect(s4.target).toBe("today");
    expect(s4.history).toEqual([]);
  });

  it("caps history length at MAX_NAV_HISTORY", () => {
    let h: Screen[] = [];
    const seq: Screen[] = ["today", "community", "exercise", "plant", "settings"];
    let cur: Screen = "today";
    for (let i = 0; i < 20; i++) {
      const next = seq[(i + 1) % seq.length];
      h = pushNavHistory(h, cur, next);
      cur = next;
    }
    expect(h.length).toBeLessThanOrEqual(MAX_NAV_HISTORY);
  });
});
