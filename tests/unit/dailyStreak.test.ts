import { describe, expect, it } from "vitest";
import {
  activeDaysInMonth,
  currentDailyStreak,
  currentWeekDays,
  dailyStats,
  longestDailyStreak,
  milestoneFor,
  MILESTONES,
  sortActivitiesWalkFirst,
  totalActiveDays,
} from "@/lib/dailyStreak";
import { addDays, addLog, removeLog, todayInIndia } from "@/lib/streak";
import type { Activity, Log, State } from "@/lib/types";

const range = (start: string, count: number, activity: Activity = "walk"): Log[] =>
  Array.from({ length: count }, (_, i) => ({ activity, date: addDays(start, i) }));

describe("daily streak calculation", () => {
  it("returns 0 for a new user with no activity", () => {
    const today = "2026-12-25";
    expect(currentDailyStreak([], today)).toBe(0);
    expect(longestDailyStreak([], today)).toBe(0);
    expect(totalActiveDays([], today)).toBe(0);
    expect(activeDaysInMonth([], today)).toBe(0);
    expect(milestoneFor(0)).toBeNull();
  });

  it("counts the first activity logged today as a 1-day streak", () => {
    const today = "2026-12-25";
    const logs = addLog([], "walk", today, today);
    expect(currentDailyStreak(logs, today)).toBe(1);
    expect(longestDailyStreak(logs, today)).toBe(1);
    expect(totalActiveDays(logs, today)).toBe(1);
    expect(activeDaysInMonth(logs, today)).toBe(1);
  });

  it("counts multiple activities on the same day as one active day", () => {
    const today = "2026-12-25";
    let logs = addLog([], "walk", today, today);
    logs = addLog(logs, "yoga", today, today);
    logs = addLog(logs, "cycling", today, today);
    expect(currentDailyStreak(logs, today)).toBe(1);
    expect(totalActiveDays(logs, today)).toBe(1);
    expect(activeDaysInMonth(logs, today)).toBe(1);
  });

  it("prevents duplicate entries for the same activity and day", () => {
    const today = "2026-12-25";
    const once = addLog([], "walk", today, today);
    expect(addLog(once, "walk", today, today)).toEqual(once);
    expect(currentDailyStreak(once, today)).toBe(1);
  });

  it("tracks consecutive active days and matches the Mon-Fri example", () => {
    // 2026-12-21 is Monday, 2026-12-25 is Friday.
    const base: Log[] = [
      { activity: "walk", date: "2026-12-21" }, // Mon = 1
      { activity: "yoga", date: "2026-12-22" }, // Tue = 2
      { activity: "walk", date: "2026-12-23" }, // Wed = 3
      { activity: "cycling", date: "2026-12-23" }, // still 3
    ];
    expect(currentDailyStreak(base, "2026-12-23")).toBe(3);

    // Thursday missed: while Thursday is not over, streak stays 3.
    expect(currentDailyStreak(base, "2026-12-24")).toBe(3);

    // On Friday, Thursday is now a missed completed day, so streak breaks.
    expect(currentDailyStreak(base, "2026-12-25")).toBe(0);

    // Logging Walk on Friday starts a new 1-day streak.
    const fridayLogged = addLog(base, "walk", "2026-12-25", "2026-12-25");
    expect(currentDailyStreak(fridayLogged, "2026-12-25")).toBe(1);

    // Adding forgotten Thursday on Friday restores the 5-day streak.
    const restored = addLog(fridayLogged, "yoga", "2026-12-24", "2026-12-25");
    expect(currentDailyStreak(restored, "2026-12-25")).toBe(5);
    expect(longestDailyStreak(restored, "2026-12-25")).toBe(5);
  });

  it("breaks streak after missing one or several completed days", () => {
    const logs = range("2026-12-10", 4); // Dec 10-13
    expect(currentDailyStreak(logs, "2026-12-14")).toBe(4); // today not yet over
    expect(currentDailyStreak(logs, "2026-12-15")).toBe(0); // missed Dec 14
    expect(currentDailyStreak(logs, "2026-12-20")).toBe(0); // missed several days
    expect(longestDailyStreak(logs, "2026-12-20")).toBe(4);
  });

  it("preserves yesterday's streak until today ends", () => {
    const logs = range("2026-12-20", 5); // Dec 20-24
    expect(currentDailyStreak(logs, "2026-12-25")).toBe(5);
  });

  it("handles undoing one activity vs undoing the only activity on a day", () => {
    const today = "2026-12-25";
    const logs: Log[] = [
      ...range("2026-12-22", 3), // Dec 22, 23, 24
      { activity: "walk", date: today },
      { activity: "yoga", date: today },
    ];
    expect(currentDailyStreak(logs, today)).toBe(4);

    // Undoing one of two activities today keeps the 4-day streak.
    const afterOneUndo = removeLog(logs, "yoga", today);
    expect(currentDailyStreak(afterOneUndo, today)).toBe(4);

    // Undoing the only activity today preserves yesterday's 3-day streak.
    const afterAllTodayUndone = removeLog(afterOneUndo, "walk", today);
    expect(currentDailyStreak(afterAllTodayUndone, today)).toBe(3);

    // Undoing the only activity on Dec 24 breaks continuity with Dec 22-23.
    const afterYesterdayUndone = removeLog(afterAllTodayUndone, "walk", "2026-12-24");
    expect(currentDailyStreak(afterYesterdayUndone, today)).toBe(0);
    expect(longestDailyStreak(afterYesterdayUndone, today)).toBe(2);
  });

  it("ignores future dates", () => {
    const today = "2026-12-25";
    const logs: Log[] = [
      { activity: "walk", date: "2026-12-25" },
      { activity: "walk", date: "2026-12-26" },
      { activity: "walk", date: "2027-01-01" },
    ];
    expect(currentDailyStreak(logs, today)).toBe(1);
    expect(longestDailyStreak(logs, today)).toBe(1);
    expect(totalActiveDays(logs, today)).toBe(1);
    expect(activeDaysInMonth(logs, today)).toBe(1);
  });
});

describe("calendar boundaries and IST midnight", () => {
  it("continues streaks across Monday/Sunday boundaries", () => {
    // 2026-12-27 is Sunday, 2026-12-28 is Monday.
    const logs = range("2026-12-25", 5); // Fri Dec 25 -> Tue Dec 29
    expect(currentDailyStreak(logs, "2026-12-29")).toBe(5);
  });

  it("continues streaks across month boundaries", () => {
    const logs = range("2026-01-30", 4); // Jan 30, Jan 31, Feb 1, Feb 2
    expect(currentDailyStreak(logs, "2026-02-02")).toBe(4);
    expect(activeDaysInMonth(logs, "2026-02-02")).toBe(2);
    expect(totalActiveDays(logs, "2026-02-02")).toBe(4);
  });

  it("continues streaks across year boundaries", () => {
    const logs = range("2026-12-30", 4); // Dec 30, Dec 31, Jan 1, Jan 2
    expect(currentDailyStreak(logs, "2027-01-02")).toBe(4);
    expect(activeDaysInMonth(logs, "2027-01-02")).toBe(2);
  });

  it("handles leap years and non-leap years properly", () => {
    const leapLogs: Log[] = [
      { activity: "walk", date: "2024-02-28" },
      { activity: "walk", date: "2024-02-29" },
      { activity: "walk", date: "2024-03-01" },
    ];
    expect(currentDailyStreak(leapLogs, "2024-03-01")).toBe(3);

    const nonLeapLogs: Log[] = [
      { activity: "walk", date: "2026-02-28" },
      { activity: "walk", date: "2026-03-01" },
    ];
    expect(currentDailyStreak(nonLeapLogs, "2026-03-01")).toBe(2);
  });

  it("flips day at IST midnight rather than UTC midnight", () => {
    const logs: Log[] = [{ activity: "walk", date: "2026-12-24" }];
    const beforeMidnightIST = todayInIndia(new Date("2026-12-25T18:29:59Z"));
    const atMidnightIST = todayInIndia(new Date("2026-12-25T18:30:00Z"));

    expect(beforeMidnightIST).toBe("2026-12-25");
    expect(atMidnightIST).toBe("2026-12-26");
    expect(currentDailyStreak(logs, beforeMidnightIST)).toBe(1);
    expect(currentDailyStreak(logs, atMidnightIST)).toBe(0);
  });
});

describe("stats, milestones, week path, walk ordering, and legacy data", () => {
  it("calculates longest streak separately from current streak", () => {
    const logs: Log[] = [
      ...range("2026-11-01", 8), // best run = 8
      ...range("2026-12-23", 3), // current run = 3
    ];
    const stats = dailyStats(logs, "2026-12-25");
    expect(stats.currentStreak).toBe(3);
    expect(stats.longestStreak).toBe(8);
    expect(stats.totalDays).toBe(11);
    expect(stats.monthDays).toBe(3);
    expect(stats.milestone).toBe(3);
  });

  it("recognizes all configured milestones only on exact hits", () => {
    for (const m of MILESTONES) {
      expect(milestoneFor(m)).toBe(m);
    }
    expect(milestoneFor(1)).toBeNull();
    expect(milestoneFor(2)).toBeNull();
    expect(milestoneFor(4)).toBeNull();
    expect(milestoneFor(14)).toBeNull();
    expect(milestoneFor(101)).toBeNull();
  });

  it("distinguishes done, missed, pending-today, and upcoming days on the week path", () => {
    // 2026-12-21 = Mon, 2026-12-25 = Fri.
    const logs: Log[] = [
      { activity: "walk", date: "2026-12-21" }, // Mon: done
      { activity: "yoga", date: "2026-12-23" }, // Wed: done
    ];
    const path = currentWeekDays(logs, "2026-12-25");
    expect(path.map((d) => d.state)).toEqual([
      "done", // Mon
      "missed", // Tue
      "done", // Wed
      "missed", // Thu
      "pending", // Fri (today)
      "upcoming", // Sat
      "upcoming", // Sun
    ]);
    expect(path.find((d) => d.isToday)?.date).toBe("2026-12-25");
  });

  it("places walking first only when selected", () => {
    expect(sortActivitiesWalkFirst(["yoga", "cycling", "walk"])).toEqual(["walk", "yoga", "cycling"]);
    expect(sortActivitiesWalkFirst(["yoga", "cycling"])).toEqual(["yoga", "cycling"]);
  });

  it("works cleanly with existing saved user data containing legacy weekly goals", () => {
    const legacyState: State = {
      lang: "hi",
      name: "Savitri",
      activities: ["yoga", "walk"],
      goals: [{ weekStart: "2026-12-21", days: 4 }],
      logs: range("2026-12-23", 3),
    };
    const stats = dailyStats(legacyState.logs, "2026-12-25");
    expect(stats.currentStreak).toBe(3);
    expect(stats.longestStreak).toBe(3);
    expect(legacyState.goals).toEqual([{ weekStart: "2026-12-21", days: 4 }]);
  });
});
