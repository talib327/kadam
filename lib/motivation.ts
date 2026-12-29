import { activeDateSet, currentDailyStreak } from "./dailyStreak";
import { formatNumber } from "./i18n/formatting";
import { minutesOn } from "./movement";
import { addDays } from "./streak";
import type { Lang, Log } from "./types";
import type { MotivationCategory, MotivationMessages } from "@/messages/motivation/types";

const MS_PER_DAY = 86_400_000;

const indianHour = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  hour12: false,
});

/** Current hour (0–23) in Indian Standard Time (Asia/Kolkata). */
export function currentIstHour(now = new Date()): number {
  const raw = Number(indianHour.format(now));
  return raw === 24 ? 0 : raw;
}

/** True before 12:00 IST. */
export function isMorningInIndia(now = new Date()): boolean {
  return currentIstHour(now) < 12;
}

/**
 * Continuous calendar-day index from an IST "YYYY-MM-DD" date string.
 * Increments by exactly +1 across month, leap-year, and year boundaries.
 */
export function calendarDayIndex(date: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return 0;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return Math.floor(Date.UTC(year, month - 1, day) / MS_PER_DAY);
}

export type MotivationSelection = {
  category: MotivationCategory;
  index: number;
  text: string;
  streakDays: number;
};

export type MotivationInput = {
  logs: Log[];
  today: string;
  dailyGoalMinutes: number;
  isMorning: boolean;
  lang: Lang;
  catalog: MotivationMessages;
};

/** Counts unique active dates during the 6 days immediately preceding `today`. */
function recentSixDayCount(active: Set<string>, today: string): number {
  let count = 0;
  for (let offset = 1; offset <= 6; offset++) {
    if (active.has(addDays(today, -offset))) count++;
  }
  return count;
}

/**
 * Chooses the motivational category using the approved priority order:
 * 1. goalAchieved
 * 2. activityCompleted
 * 3. firstTime
 * 4. streak (>= 2 consecutive days ending yesterday)
 * 5. returning (last active date >= 3 days ago)
 * 6. restDay (active >= 4 of last 6 days, or Sunday with prior activity)
 * 7. morning (before 12:00 IST)
 * 8. noActivityToday
 */
export function selectMotivationCategory(input: {
  logs: Log[];
  today: string;
  dailyGoalMinutes: number;
  isMorning: boolean;
}): { category: MotivationCategory; streakDays: number } {
  const { logs, today, dailyGoalMinutes, isMorning } = input;
  const active = activeDateSet(logs, today);
  const todayMinutes = minutesOn(logs, today);
  const streakDays = currentDailyStreak(logs, today);

  if (todayMinutes > 0 && todayMinutes >= dailyGoalMinutes) {
    return { category: "goalAchieved", streakDays };
  }
  if (active.has(today)) {
    return { category: "activityCompleted", streakDays };
  }
  if (active.size === 0) {
    return { category: "firstTime", streakDays: 0 };
  }
  if (streakDays >= 2) {
    return { category: "streak", streakDays };
  }

  let latestActive = "";
  for (const d of active) {
    if (d > latestActive) latestActive = d;
  }
  if (latestActive && latestActive <= addDays(today, -3)) {
    return { category: "returning", streakDays };
  }

  const isSunday = new Date(`${today}T00:00:00Z`).getUTCDay() === 0;
  if (recentSixDayCount(active, today) >= 4 || isSunday) {
    return { category: "restDay", streakDays };
  }
  if (isMorning) {
    return { category: "morning", streakDays };
  }
  return { category: "noActivityToday", streakDays };
}

/**
 * Deterministic daily motivational message selection using only local activity data
 * and a continuous IST calendar-day index (zero additional storage, zero network calls).
 */
export function getDailyMotivation(input: MotivationInput): MotivationSelection {
  const { logs, today, dailyGoalMinutes, isMorning, lang, catalog } = input;
  const { category, streakDays } = selectMotivationCategory({
    logs,
    today,
    dailyGoalMinutes,
    isMorning,
  });
  const pool = catalog[category];
  const dayIndex = calendarDayIndex(today);
  const index = ((dayIndex % pool.length) + pool.length) % pool.length;
  const raw = pool[index];
  const text = category === "streak" ? raw.replace("{days}", formatNumber(streakDays, lang)) : raw;
  return { category, index, text, streakDays };
}
