import { addDays, weekDates, weekStart } from "./streak";
import { activeDateSet } from "./dailyStreak";
import { walked } from "./steps";
import type { Activity, Log, State, TimerState } from "./types";

export type Timer = TimerState;

export const DEFAULT_DAILY_GOAL_MINUTES = 10;
export const DAILY_GOAL_CHOICES = [10, 15, 20, 30, 45, 60] as const;

export function getDailyGoalMinutes(state: Pick<State, "dailyGoalMinutes">): number {
  return state.dailyGoalMinutes ?? DEFAULT_DAILY_GOAL_MINUTES;
}

/** True while a 3-2-1-Go pre-start countdown is still ticking. */
export function isInCountdown(timer: Timer, now: number): boolean {
  return timer.countdownEndsAt !== undefined && now < timer.countdownEndsAt && !timer.paused;
}

/** Remaining whole countdown seconds (3, 2, 1, or 0 when done). */
export function countdownSecondsLeft(timer: Timer, now: number): number {
  if (timer.countdownEndsAt === undefined || now >= timer.countdownEndsAt) return 0;
  return Math.max(0, Math.ceil((timer.countdownEndsAt - now) / 1000));
}

/**
 * Active elapsed movement time in ms.
 * - Excludes pre-start countdown seconds (`countdownEndsAt`).
 * - Excludes paused duration.
 * - Backward compatible with old saved timers lacking `countdownEndsAt`.
 */
export function elapsed(timer: Timer, now: number): number {
  if (timer.paused) return Math.max(0, timer.elapsed);
  const effectiveStart =
    timer.countdownEndsAt !== undefined ? Math.max(timer.started, timer.countdownEndsAt) : timer.started;
  if (now < effectiveStart) return Math.max(0, timer.elapsed);
  return Math.max(0, timer.elapsed + (now - effectiveStart));
}

/** Remaining ms for an optional duration-based timer, or null if open-ended. */
export function remainingTargetMs(timer: Timer, now: number): number | null {
  if (timer.targetMinutes === undefined) return null;
  const targetMs = timer.targetMinutes * 60_000;
  return Math.max(0, targetMs - elapsed(timer, now));
}

export function minutesOn(logs: Log[], date: string, activity?: Activity) {
  return logs.reduce(
    (n, l) => n + (l.date === date && (!activity || l.activity === activity) ? (l.minutes ?? 0) : 0),
    0,
  );
}

/**
 * Finishes an active timer using MEASURED active elapsed time (never auto-credits targetMinutes).
 * - If still in countdown OR active elapsed time is 0 ms, cancels the timer WITHOUT creating any log.
 * - Preserves existing short-activity rounding (activeMs > 0 -> at least 1 min, capped at 180 min).
 * - Attaches estimated walking steps and pace (only when sensor coverage was complete).
 * - Optional `expectedStarted` guards against stale voice commands finishing a newer timer.
 */
export function finishTimer(state: State, now: number, expectedStarted?: number): Partial<State> {
  const timer = state.timer;
  if (!timer) return {};
  if (expectedStarted !== undefined && timer.started !== expectedStarted) return {};
  if (isInCountdown(timer, now)) {
    return { timer: undefined };
  }
  const activeMs = Math.min(10_800_000, elapsed(timer, now));
  if (activeMs <= 0) {
    return { timer: undefined };
  }
  const minutes = Math.min(180, Math.max(1, Math.floor(activeMs / 60_000)));
  const walkSummary = timer.activity === "walk" ? walked(timer, activeMs) : {};
  const entry: Log = {
    activity: timer.activity,
    date: timer.date,
    minutes,
    at: now,
    ...walkSummary,
  };
  return {
    timer: undefined,
    logs: [...state.logs, entry],
  };
}

export function removeLatest(logs: Log[], activity: Activity, date: string) {
  const last = logs.map((l) => l.date === date && l.activity === activity).lastIndexOf(true);
  return logs.filter((_, i) => i !== last);
}

// Separate from the consecutive-day metric. Only closed weeks can break this run.
export function weeklyRun(logs: Log[], today: string) {
  const dates = [...activeDateSet(logs, today)].sort();
  const weeks = new Map<string, string[]>();
  for (const date of dates) {
    const monday = weekStart(date);
    weeks.set(monday, [...(weeks.get(monday) ?? []), date]);
  }
  const thisWeek = weekStart(today);
  if (!weeks.has(thisWeek)) weeks.set(thisWeek, []);
  let previous = "",
    current = 0,
    best = 0,
    needed = 0;
  for (const [monday, active] of weeks) {
    if (previous && addDays(previous, 7) !== monday) current = 0;
    const days = weekDates(monday);
    const beforeStart = current === 0 && active.length ? days.indexOf(active[0]) : 0;
    const missing = Math.max(0, 4 - beforeStart - active.length);
    current += active.length;
    best = Math.max(current, best);
    if (monday !== thisWeek && missing > 0) current = 0;
    if (monday === thisWeek && current > 0) {
      const remaining = days.filter((d) => d >= today && !active.includes(d)).length;
      if (remaining >= missing && remaining - missing <= 1) needed = missing;
    }
    previous = monday;
  }
  return { current, best, needed };
}
