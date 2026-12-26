import { addDays, weekDates, weekStart } from "./streak";
import type { Activity, Log } from "./types";

export const MILESTONES = [3, 7, 15, 30, 50, 100] as const;
export type Milestone = (typeof MILESTONES)[number];

export type DayState = "done" | "missed" | "upcoming" | "pending";

export type WeekDayInfo = {
  date: string;
  state: DayState;
  isToday: boolean;
};

export type DailyStats = {
  currentStreak: number;
  longestStreak: number;
  totalDays: number;
  monthDays: number;
  milestone: Milestone | null;
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isValidIsoDate(date: string): boolean {
  if (!ISO_DATE.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

/** Unique valid active dates on or before today (future and invalid calendar dates never count). */
export function activeDateSet(logs: Log[], today: string): Set<string> {
  const dates = new Set<string>();
  for (const log of logs) {
    if (isValidIsoDate(log.date) && log.date <= today) dates.add(log.date);
  }
  return dates;
}

/**
 * Consecutive active calendar days ending today or yesterday.
 * Today never breaks an existing streak until the day actually ends.
 */
export function currentDailyStreak(logs: Log[], today: string): number {
  const active = activeDateSet(logs, today);
  const yesterday = addDays(today, -1);
  let cursor = active.has(today) ? today : active.has(yesterday) ? yesterday : null;
  if (!cursor) return 0;

  let streak = 0;
  while (active.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** Longest run of consecutive active calendar days on or before today. */
export function longestDailyStreak(logs: Log[], today: string): number {
  const sorted = Array.from(activeDateSet(logs, today)).sort();
  if (!sorted.length) return 0;

  let best = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === addDays(sorted[i - 1], 1)) run++;
    else run = 1;
    if (run > best) best = run;
  }
  return best;
}

/** Total unique active days on or before today. */
export function totalActiveDays(logs: Log[], today: string): number {
  return activeDateSet(logs, today).size;
}

/** Unique active days within today's calendar month (up to today). */
export function activeDaysInMonth(logs: Log[], today: string): number {
  const monthPrefix = today.slice(0, 7);
  let count = 0;
  for (const date of activeDateSet(logs, today)) {
    if (date.startsWith(monthPrefix)) count++;
  }
  return count;
}

/** Returns the milestone when streak matches one exactly, otherwise null. */
export function milestoneFor(streak: number): Milestone | null {
  return (MILESTONES as readonly number[]).includes(streak) ? (streak as Milestone) : null;
}

/** All daily statistics derived directly from activity logs (nothing duplicated in storage). */
export function dailyStats(logs: Log[], today: string): DailyStats {
  const currentStreak = currentDailyStreak(logs, today);
  return {
    currentStreak,
    longestStreak: longestDailyStreak(logs, today),
    totalDays: totalActiveDays(logs, today),
    monthDays: activeDaysInMonth(logs, today),
    milestone: milestoneFor(currentStreak),
  };
}

/** Monday-to-Sunday status for the seven-day footprint path. */
export function currentWeekDays(logs: Log[], today: string): WeekDayInfo[] {
  const active = activeDateSet(logs, today);
  return weekDates(weekStart(today)).map((date) => {
    const isToday = date === today;
    let state: DayState;
    if (active.has(date)) state = "done";
    else if (date > today) state = "upcoming";
    else if (isToday) state = "pending";
    else state = "missed";
    return { date, state, isToday };
  });
}

/** Places walking first when selected, without forcing it on users who did not pick it. */
export function sortActivitiesWalkFirst(activities: Activity[]): Activity[] {
  if (!activities.includes("walk")) return activities;
  return ["walk", ...activities.filter((a) => a !== "walk")];
}
