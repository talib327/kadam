import { activeDays, weekStart } from "@/lib/streak";
import { currentDailyStreak } from "@/lib/dailyStreak";
import { minutesOn } from "@/lib/movement";
import { ACTIVITIES, type Activity, type Log } from "@/lib/types";

export const VOICE_INTENTS = [
  "log",
  "find_guide",
  "find_group",
  "progress",
  "health",
  "help",
  "silence",
] as const;
export type VoiceIntent = (typeof VOICE_INTENTS)[number];

export const PROGRESS_QUERIES = [
  "active_days_this_week",
  "current_streak",
  "minutes_today",
] as const;
export type ProgressQuery = (typeof PROGRESS_QUERIES)[number];

export const VOICE_DAYS = ["today", "yesterday"] as const;
export type VoiceDay = (typeof VOICE_DAYS)[number];

export const MAX_VOICE_ENTRIES = 5;
export const MIN_VOICE_MINUTES = 1;
export const MAX_VOICE_MINUTES = 180;

export type VoiceEntry = {
  activity: Activity;
  day: VoiceDay;
  minutes: number | null;
  note: "";
};

export type VoiceResponse = {
  intent: VoiceIntent;
  entries: VoiceEntry[];
  activity: Activity | null;
  query: ProgressQuery | null;
  period: VoiceDay;
};

export function isVoiceIntent(value: unknown): value is VoiceIntent {
  return typeof value === "string" && (VOICE_INTENTS as readonly string[]).includes(value);
}

export function isVoiceActivity(value: unknown): value is Activity {
  return typeof value === "string" && (ACTIVITIES as readonly string[]).includes(value);
}

export function isVoiceDay(value: unknown): value is VoiceDay {
  return value === "today" || value === "yesterday";
}

export function isProgressQuery(value: unknown): value is ProgressQuery {
  return typeof value === "string" && (PROGRESS_QUERIES as readonly string[]).includes(value);
}

export function isValidVoiceMinutes(value: unknown): value is number | null {
  if (value === null) return true;
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= MIN_VOICE_MINUTES &&
    value <= MAX_VOICE_MINUTES
  );
}

export function sanitizeVoiceEntries(raw: unknown): VoiceEntry[] {
  if (!Array.isArray(raw)) return [];
  const valid: VoiceEntry[] = [];
  for (const item of raw.slice(0, MAX_VOICE_ENTRIES)) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    if (!isVoiceActivity(rec.activity)) continue;
    if (!isVoiceDay(rec.day)) continue;
    if (!isValidVoiceMinutes(rec.minutes)) continue;
    valid.push({
      activity: rec.activity,
      day: rec.day,
      minutes: rec.minutes,
      note: "",
    });
  }
  return valid;
}

/**
 * Strict allowlist validator shared by BOTH server (/api/voice) and client (Speak.tsx).
 * Drops every unexpected property and never passes arbitrary model-generated text through.
 * Backward-compatible with existing `{ intent: "log", entries }` test mocks.
 */
export function validateVoiceResponse(raw: unknown): VoiceResponse {
  const fallback: VoiceResponse = {
    intent: "help",
    entries: [],
    activity: null,
    query: null,
    period: "today",
  };

  if (!raw || typeof raw !== "object") return fallback;
  const obj = raw as Record<string, unknown>;
  const intent = isVoiceIntent(obj.intent) ? obj.intent : "help";

  if (intent === "silence") {
    return { ...fallback, intent: "silence" };
  }

  if (intent === "health") {
    // Health requests can NEVER log activities or carry arbitrary text.
    return { ...fallback, intent: "health" };
  }

  if (intent === "help") {
    return fallback;
  }

  if (intent === "log") {
    const entries = sanitizeVoiceEntries(obj.entries);
    if (!entries.length) return fallback;
    return {
      intent: "log",
      entries,
      activity: null,
      query: null,
      period: entries[0].day,
    };
  }

  if (intent === "find_guide") {
    return {
      intent: "find_guide",
      entries: [],
      activity: isVoiceActivity(obj.activity) ? obj.activity : null,
      query: null,
      period: "today",
    };
  }

  if (intent === "find_group") {
    return {
      intent: "find_group",
      entries: [],
      activity: isVoiceActivity(obj.activity) ? obj.activity : null,
      query: null,
      period: "today",
    };
  }

  if (intent === "progress") {
    if (!isProgressQuery(obj.query)) return fallback;
    return {
      intent: "progress",
      entries: [],
      activity: null,
      query: obj.query,
      period: "today",
    };
  }

  return fallback;
}

/**
 * Deterministic progress calculation using local IST activity logs.
 * The language model never calculates or invents statistics.
 */
export function computeProgressValue(
  logs: Log[],
  today: string,
  query: ProgressQuery,
): number {
  switch (query) {
    case "active_days_this_week":
      return activeDays(logs, weekStart(today));
    case "current_streak":
      return currentDailyStreak(logs, today);
    case "minutes_today":
      return minutesOn(logs, today);
  }
}

/** Deduplicates identical entries within a single confirmation batch while preserving order. */
export function deduplicateEntries(entries: readonly VoiceEntry[]): VoiceEntry[] {
  const seen = new Set<string>();
  const result: VoiceEntry[] = [];
  for (const entry of entries) {
    const key = `${entry.activity}|${entry.day}|${entry.minutes ?? "null"}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(entry);
  }
  return result;
}
