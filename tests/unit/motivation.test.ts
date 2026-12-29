import { describe, expect, it } from "vitest";
import { SUPPORTED_LANGS } from "@/lib/i18n/languages";
import { loadMessages } from "@/lib/i18n/loadMessages";
import {
  calendarDayIndex,
  currentIstHour,
  getDailyMotivation,
  isMorningInIndia,
  selectMotivationCategory,
} from "@/lib/motivation";
import { addDays, todayInIndia } from "@/lib/streak";
import { motivationMessages, type MotivationCategory } from "@/messages/motivation";

const CATEGORIES: MotivationCategory[] = [
  "goalAchieved",
  "activityCompleted",
  "firstTime",
  "streak",
  "returning",
  "restDay",
  "morning",
  "noActivityToday",
];

describe("Daily Personalized Motivational Messages", () => {
  it.each(SUPPORTED_LANGS)("provides 32 distinct, non-empty, safe messages for %s", (lang) => {
    const catalog = motivationMessages[lang];
    const seen = new Set<string>();
    for (const category of CATEGORIES) {
      expect(catalog[category]).toHaveLength(4);
      for (const message of catalog[category]) {
        const trimmed = message.trim();
        expect(trimmed.length).toBeGreaterThan(8);
        expect(trimmed).not.toContain("undefined");
        expect(trimmed).not.toContain("NaN");
        expect(trimmed).not.toContain("[object Object]");
        expect(seen.has(trimmed)).toBe(false);
        seen.add(trimmed);
      }
    }
    expect(seen.size).toBe(32);

    // Every streak message must contain the {days} interpolation placeholder.
    for (const message of catalog.streak) {
      expect(message).toContain("{days}");
    }
  });

  it("keeps total catalog at 352 messages and keeps Marathi distinct from Hindi", () => {
    let total = 0;
    for (const lang of SUPPORTED_LANGS) {
      for (const category of CATEGORIES) {
        total += motivationMessages[lang][category].length;
      }
    }
    expect(total).toBe(352);

    for (const category of CATEGORIES) {
      for (let i = 0; i < 4; i++) {
        expect(motivationMessages.mr[category][i]).not.toBe(motivationMessages.hi[category][i]);
      }
    }
  });

  it("avoids guilt, pressure, and unsupported health claims in English copy", () => {
    const forbidden = /\b(cure|disease|medicine|doctor|calories|weight loss|lazy|failed|guilty|shame|must|should feel bad)\b/i;
    for (const category of CATEGORIES) {
      for (const msg of motivationMessages.en[category]) {
        expect(msg).not.toMatch(forbidden);
      }
    }
  });

  it("includes motivation inside lazy-loaded language bundles", async () => {
    for (const lang of SUPPORTED_LANGS) {
      const bundle = await loadMessages(lang);
      expect(bundle.motivation).toEqual(motivationMessages[lang]);
    }
  });

  it("rotates continuously across month, leap-year, and year boundaries without repeating", () => {
    expect(calendarDayIndex("2026-12-31") + 1).toBe(calendarDayIndex("2027-01-01"));
    expect(calendarDayIndex("2026-01-31") + 1).toBe(calendarDayIndex("2026-02-01"));
    expect(calendarDayIndex("2024-02-28") + 1).toBe(calendarDayIndex("2024-02-29"));
    expect(calendarDayIndex("2024-02-29") + 1).toBe(calendarDayIndex("2024-03-01"));

    // Verify no consecutive repetition across 60 continuous calendar days
    let prevIndex = -1;
    let date = "2026-12-01";
    for (let i = 0; i < 60; i++) {
      const sel = getDailyMotivation({
        logs: [],
        today: date,
        dailyGoalMinutes: 10,
        isMorning: true,
        lang: "en",
        catalog: motivationMessages.en,
      });
      expect(sel.index).not.toBe(prevIndex);
      prevIndex = sel.index;
      date = addDays(date, 1);
    }
  });

  it("handles IST midnight transition and noon morning-to-afternoon transition", () => {
    // 2026-12-29 23:59:59 IST = 2026-12-29T18:29:59Z
    const beforeMidnight = new Date("2026-12-29T18:29:59Z");
    // 2026-12-30 00:00:00 IST = 2026-12-29T18:30:00Z
    const afterMidnight = new Date("2026-12-29T18:30:00Z");
    expect(todayInIndia(beforeMidnight)).toBe("2026-12-29");
    expect(todayInIndia(afterMidnight)).toBe("2026-12-30");

    const day1 = getDailyMotivation({
      logs: [],
      today: todayInIndia(beforeMidnight),
      dailyGoalMinutes: 10,
      isMorning: isMorningInIndia(beforeMidnight),
      lang: "en",
      catalog: motivationMessages.en,
    });
    const day2 = getDailyMotivation({
      logs: [],
      today: todayInIndia(afterMidnight),
      dailyGoalMinutes: 10,
      isMorning: isMorningInIndia(afterMidnight),
      lang: "en",
      catalog: motivationMessages.en,
    });
    expect(day1.text).not.toBe(day2.text);

    // 11:59 IST = 06:29 UTC, 12:00 IST = 06:30 UTC
    const beforeNoon = new Date("2026-12-29T06:29:00Z");
    const atNoon = new Date("2026-12-29T06:30:00Z");
    expect(currentIstHour(beforeNoon)).toBe(11);
    expect(currentIstHour(atNoon)).toBe(12);
    expect(isMorningInIndia(beforeNoon)).toBe(true);
    expect(isMorningInIndia(atNoon)).toBe(false);
  });

  it("stays identical across repeated calls for the same IST date and category", () => {
    const logs = [{ activity: "walk" as const, date: "2026-12-28", minutes: 10 }];
    const first = getDailyMotivation({
      logs,
      today: "2026-12-29",
      dailyGoalMinutes: 10,
      isMorning: false,
      lang: "hi",
      catalog: motivationMessages.hi,
    });
    const second = getDailyMotivation({
      logs,
      today: "2026-12-29",
      dailyGoalMinutes: 10,
      isMorning: false,
      lang: "hi",
      catalog: motivationMessages.hi,
    });
    expect(second).toEqual(first);
  });

  it("selects all 8 categories in the approved priority order", () => {
    // Use a Tuesday so Sunday rest-day rule doesn't interfere with morning/noActivityToday checks.
    const tuesday = "2026-12-29";
    const sunday = "2026-12-27";

    // 1. goalAchieved beats everything else
    expect(
      selectMotivationCategory({
        logs: [
          { activity: "walk", date: "2026-12-28", minutes: 10 },
          { activity: "walk", date: tuesday, minutes: 10 },
        ],
        today: tuesday,
        dailyGoalMinutes: 10,
        isMorning: true,
      }).category,
    ).toBe("goalAchieved");

    // 2. activityCompleted (logged today, below goal)
    expect(
      selectMotivationCategory({
        logs: [{ activity: "walk", date: tuesday, minutes: 5 }],
        today: tuesday,
        dailyGoalMinutes: 10,
        isMorning: true,
      }).category,
    ).toBe("activityCompleted");

    // 3. firstTime (no valid active days on or before today)
    expect(
      selectMotivationCategory({
        logs: [],
        today: tuesday,
        dailyGoalMinutes: 10,
        isMorning: true,
      }).category,
    ).toBe("firstTime");

    // 4. streak (>= 2 consecutive active days ending yesterday)
    const streakRes = selectMotivationCategory({
      logs: [
        { activity: "walk", date: "2026-12-26", minutes: 10 },
        { activity: "walk", date: "2026-12-27", minutes: 10 },
        { activity: "walk", date: "2026-12-28", minutes: 10 },
      ],
      today: tuesday,
      dailyGoalMinutes: 10,
      isMorning: true,
    });
    expect(streakRes.category).toBe("streak");
    expect(streakRes.streakDays).toBe(3);

    // 5. returning (last active date >= 3 days ago)
    expect(
      selectMotivationCategory({
        logs: [{ activity: "walk", date: "2026-12-25", minutes: 10 }],
        today: tuesday,
        dailyGoalMinutes: 10,
        isMorning: true,
      }).category,
    ).toBe("returning");

    // 6. restDay (active >= 4 of last 6 days, missed yesterday only — 2 days ago)
    expect(
      selectMotivationCategory({
        logs: [
          { activity: "walk", date: "2026-12-23", minutes: 10 },
          { activity: "walk", date: "2026-12-24", minutes: 10 },
          { activity: "walk", date: "2026-12-25", minutes: 10 },
          { activity: "walk", date: "2026-12-27", minutes: 10 },
        ],
        today: tuesday,
        dailyGoalMinutes: 10,
        isMorning: true,
      }).category,
    ).toBe("restDay");

    // 6b. restDay on Sunday with prior activity
    expect(
      selectMotivationCategory({
        logs: [{ activity: "walk", date: "2026-12-26", minutes: 10 }],
        today: sunday,
        dailyGoalMinutes: 10,
        isMorning: true,
      }).category,
    ).toBe("restDay");

    // 7. morning (prior activity yesterday only, before noon IST)
    expect(
      selectMotivationCategory({
        logs: [{ activity: "walk", date: "2026-12-28", minutes: 10 }],
        today: tuesday,
        dailyGoalMinutes: 10,
        isMorning: true,
      }).category,
    ).toBe("morning");

    // 8. noActivityToday (prior activity yesterday only, noon or later IST)
    expect(
      selectMotivationCategory({
        logs: [{ activity: "walk", date: "2026-12-28", minutes: 10 }],
        today: tuesday,
        dailyGoalMinutes: 10,
        isMorning: false,
      }).category,
    ).toBe("noActivityToday");
  });

  it("personalizes streak message with localized digits", () => {
    const logs = [
      { activity: "walk" as const, date: "2026-12-26", minutes: 10 },
      { activity: "walk" as const, date: "2026-12-27", minutes: 10 },
      { activity: "walk" as const, date: "2026-12-28", minutes: 10 },
    ];
    const enSel = getDailyMotivation({
      logs,
      today: "2026-12-29",
      dailyGoalMinutes: 10,
      isMorning: false,
      lang: "en",
      catalog: motivationMessages.en,
    });
    const hiSel = getDailyMotivation({
      logs,
      today: "2026-12-29",
      dailyGoalMinutes: 10,
      isMorning: false,
      lang: "hi",
      catalog: motivationMessages.hi,
    });
    expect(enSel.text).toContain("3");
    expect(enSel.text).not.toContain("{days}");
    expect(hiSel.text).not.toContain("{days}");
  });
});
