"use client";

import { useSyncExternalStore } from "react";
import { todayInIndia } from "./streak";
import { ACTIVITIES, type Lang, type State } from "./types";
import { isSupportedLang } from "./i18n/languages";

const KEY = "kadam.v1";
const listeners = new Set<() => void>();
let cachedText: string | null = null;
type Diary = State | null | "blocked" | "damaged";
let cachedState: Diary = null;
let failedLanguage: Lang | null = null;

function validDate(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value + "T00:00:00Z");
  return Number.isFinite(d.valueOf()) && d.toISOString().startsWith(value);
}

function parseDiary(text: string): Diary {
  try {
    const s = JSON.parse(text) as State;
    if (!s || typeof s.name !== "string" ||
        (s.plantName != null && typeof s.plantName !== "string") ||
        !Array.isArray(s.activities) || !s.activities.every(a => ACTIVITIES.includes(a)) ||
        !Array.isArray(s.logs) || !s.logs.every(l => l && ACTIVITIES.includes(l.activity) &&
          validDate(l.date) && (l.minutes === undefined || (Number.isInteger(l.minutes) && l.minutes >= 0)) &&
          (l.at === undefined || Number.isFinite(l.at))) ||
        (s.goals !== undefined && (!Array.isArray(s.goals) ||
          !s.goals.every(g => g && validDate(g.weekStart) && Number.isInteger(g.days))))) return "damaged";

    const timer = s.timer;
    if (timer !== undefined && (!timer || !ACTIVITIES.includes(timer.activity) ||
        !validDate(timer.date) || typeof timer.paused !== "boolean" ||
        !Number.isFinite(timer.started) || !Number.isFinite(timer.elapsed) || timer.elapsed < 0)) return "damaged";

    // Sanitize newly added optional fields in memory so invalid optional metadata
    // NEVER destroys an otherwise valid diary or old saved timer/log.
    const cleanLogs = s.logs.map((l) => {
      const stepsOk = l.steps === undefined || (Number.isInteger(l.steps) && l.steps >= 0 && l.steps <= 200_000);
      const paceOk = l.pace === undefined || (Number.isInteger(l.pace) && l.pace >= 0 && l.pace <= 300);
      if (stepsOk && paceOk) return l;
      const copy = { ...l };
      if (!stepsOk) delete copy.steps;
      if (!paceOk) delete copy.pace;
      return copy;
    });

    const cleanTimer = timer
      ? {
          ...timer,
          countdownEndsAt:
            timer.countdownEndsAt !== undefined && Number.isFinite(timer.countdownEndsAt)
              ? timer.countdownEndsAt
              : undefined,
          targetMinutes:
            timer.targetMinutes !== undefined &&
            Number.isInteger(timer.targetMinutes) &&
            timer.targetMinutes >= 1 &&
            timer.targetMinutes <= 180
              ? timer.targetMinutes
              : undefined,
          walk:
            timer.walk &&
            Number.isInteger(timer.walk.steps) &&
            timer.walk.steps >= 0 &&
            Number.isFinite(timer.walk.seen) &&
            timer.walk.seen >= 0
              ? {
                  steps: timer.walk.steps,
                  seen: timer.walk.seen,
                  ...(timer.walk.missed === true ? { missed: true } : {}),
                }
              : undefined,
        }
      : undefined;

    const cleanDailyGoal =
      s.dailyGoalMinutes !== undefined &&
      Number.isInteger(s.dailyGoalMinutes) &&
      s.dailyGoalMinutes >= 5 &&
      s.dailyGoalMinutes <= 180
        ? s.dailyGoalMinutes
        : undefined;

    // Only repair the in-memory view. Never rewrite a diary while loading it.
    return {
      ...s,
      logs: cleanLogs,
      timer: cleanTimer,
      dailyGoalMinutes: cleanDailyGoal,
      showHomeMoveRing: typeof s.showHomeMoveRing === "boolean" ? s.showHomeMoveRing : undefined,
      leaderboardOptIn: typeof s.leaderboardOptIn === "boolean" ? s.leaderboardOptIn : undefined,
      goals: s.goals ?? [],
      lang: isSupportedLang(s.lang) ? s.lang : "en",
    };
  } catch {
    return "damaged";
  }
}

export function readDiary(): Diary {
  let text: string | null;
  try {
    text = localStorage.getItem(KEY);
  } catch {
    return "blocked";
  }
  if (text !== cachedText) {
    cachedState = text === null ? null : parseDiary(text);
    cachedText = text;
  }
  return cachedState;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function notify() {
  listeners.forEach(listener => listener());
}

function write(state: State, lang: Lang) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    failedLanguage = null;
  } catch {
    failedLanguage = lang;
  }
  notify();
  return failedLanguage === null;
}

export function save(state: State) {
  // Another tab may have created a diary while this tab was in setup.
  if (readDiary() !== null) {
    notify();
    return false;
  }
  return write(state, state.lang);
}

export function useSaveFailure() {
  return useSyncExternalStore(subscribe, () => failedLanguage, () => null);
}

export function dismissSaveFailure() {
  failedLanguage = null;
  notify();
}

/** Applies a change to the latest saved state, so quick taps never overwrite each other. */
export function update(change: (state: State) => Partial<State>) {
  const state = readDiary();
  if (!state || typeof state === "string") {
    notify();
    return false;
  }
  return write({ ...state, ...change(state) }, state.lang);
}

/** undefined while loading, null before setup. */
export function useKadam(): Diary | undefined {
  return useSyncExternalStore<Diary | undefined>(subscribe, readDiary, () => undefined);
}

function subscribeToDay(listener: () => void) {
  const timer = setInterval(listener, 30_000);
  document.addEventListener("visibilitychange", listener);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", listener);
  };
}

/** Moves to the new day when the app stays open past midnight. */
export function useToday(): string {
  return useSyncExternalStore(subscribeToDay, () => todayInIndia(), () => "");
}
