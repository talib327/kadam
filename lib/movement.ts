import { addDays, weekDates, weekStart } from "./streak";
import { activeDateSet } from "./dailyStreak";
import type { Activity, Log, State } from "./types";

export type Timer = NonNullable<State["timer"]>;

export function elapsed(timer: Timer, now: number) {
  return Math.max(0, timer.elapsed + (timer.paused ? 0 : now - timer.started));
}

export function minutesOn(logs: Log[], date: string, activity?: Activity) {
  return logs.reduce(
    (n, l) => n + (l.date === date && (!activity || l.activity === activity) ? (l.minutes ?? 0) : 0),
    0,
  );
}

export function finishTimer(state: State, now: number) {
  const timer = state.timer;
  if (!timer) return {};
  const minutes = Math.min(180, Math.max(1, Math.floor(elapsed(timer, now) / 60000)));
  return {
    timer: undefined,
    logs: [...state.logs, { activity: timer.activity, date: timer.date, minutes, at: now }],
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
