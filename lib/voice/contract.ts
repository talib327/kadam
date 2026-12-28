import { activeDays, weekStart } from "@/lib/streak";
import { currentDailyStreak } from "@/lib/dailyStreak";
import { minutesOn } from "@/lib/movement";
import { ACTIVITIES, type Activity, type Log } from "@/lib/types";
import type { ExerciseCategory } from "@/lib/exercise/types";

export const VOICE_INTENTS = [
  "log",
  "navigate",
  "back",
  "cancel",
  "clarify",
  "find_guide",
  "find_group",
  "exercise_discover",
  "exercise_select",
  "exercise_confirm",
  "exercise_control",
  "activity_confirm",
  "provide_duration",
  "community_action",
  "timer_control",
  "status_query",
  "progress",
  "health",
  "help",
  "silence",
] as const;
export type VoiceIntent = (typeof VOICE_INTENTS)[number];

export const TIMER_ACTIONS = ["start", "pause", "resume", "finish"] as const;
export type TimerAction = (typeof TIMER_ACTIONS)[number];

export const STATUS_QUERIES = [
  "steps_current_walk",
  "time_remaining",
  "daily_goal_remaining",
  "recent_activity",
  "walking_results",
  "group_standings",
] as const;
export type StatusQuery = (typeof STATUS_QUERIES)[number];

export const COMMUNITY_ACTIONS = [
  "open_groups",
  "open_discussion",
  "read_latest_message",
  "write_message",
  "stop_reading",
] as const;
export type CommunityAction = (typeof COMMUNITY_ACTIONS)[number];

/** Strictly allowlisted in-app destinations for Kadam Saathi (Phase 6A/6B). */
export const NAV_TARGETS = [
  "home",
  "exercise",
  "learn",
  "groups",
  "plant",
  "language_settings",
] as const;
export type NavTarget = (typeof NAV_TARGETS)[number];

export const EXERCISE_CATEGORY_ALLOWLIST = [
  "morning_movement",
  "chair_based",
  "gentle_stretching",
  "beginner_yoga",
  "guided_walking",
  "breathing",
] as const satisfies readonly ExerciseCategory[];

export const EXERCISE_ACTIONS = [
  "start",
  "pause",
  "resume",
  "repeat",
  "next",
  "previous",
  "slower",
  "stop",
  "help",
] as const;
export type ExerciseAction = (typeof EXERCISE_ACTIONS)[number];

export const CONFIRM_DECISIONS = ["yes", "no"] as const;
export type ConfirmDecision = (typeof CONFIRM_DECISIONS)[number];

export const VOICE_CONTEXTS = [
  "general",
  "library",
  "confirm",
  "player",
  "guide",
] as const;
export type VoiceContext = (typeof VOICE_CONTEXTS)[number];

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
export const MAX_EXERCISE_POSITION = 20;
export const MAX_EXERCISE_QUERY_CHARS = 60;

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
  target: NavTarget | null;
  category?: ExerciseCategory | null;
  position?: number | null;
  exerciseQuery?: string | null;
  action?: ExerciseAction | null;
  communityAction?: CommunityAction | null;
  timerAction?: TimerAction | null;
  statusQuery?: StatusQuery | null;
  decision?: ConfirmDecision | null;
  minutes?: number | null;
  period: VoiceDay;
};

export function isVoiceIntent(value: unknown): value is VoiceIntent {
  return typeof value === "string" && (VOICE_INTENTS as readonly string[]).includes(value);
}

export function isNavTarget(value: unknown): value is NavTarget {
  return typeof value === "string" && (NAV_TARGETS as readonly string[]).includes(value);
}

export function isExerciseCategory(value: unknown): value is ExerciseCategory {
  return typeof value === "string" && (EXERCISE_CATEGORY_ALLOWLIST as readonly string[]).includes(value);
}

export function isExerciseAction(value: unknown): value is ExerciseAction {
  return typeof value === "string" && (EXERCISE_ACTIONS as readonly string[]).includes(value);
}

export function isCommunityAction(value: unknown): value is CommunityAction {
  return typeof value === "string" && (COMMUNITY_ACTIONS as readonly string[]).includes(value);
}

export function isTimerAction(value: unknown): value is TimerAction {
  return typeof value === "string" && (TIMER_ACTIONS as readonly string[]).includes(value);
}

export function isStatusQuery(value: unknown): value is StatusQuery {
  return typeof value === "string" && (STATUS_QUERIES as readonly string[]).includes(value);
}

export function isConfirmDecision(value: unknown): value is ConfirmDecision {
  return typeof value === "string" && (CONFIRM_DECISIONS as readonly string[]).includes(value);
}

export function isVoiceContext(value: unknown): value is VoiceContext {
  return typeof value === "string" && (VOICE_CONTEXTS as readonly string[]).includes(value);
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

function sanitizeExerciseQuery(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F<>]/g, "").trim();
  if (!cleaned || cleaned.length > MAX_EXERCISE_QUERY_CHARS) return null;
  // Never accept URLs or executable syntax as an exercise search query.
  if (/https?:\/\/|javascript:/i.test(cleaned)) return null;
  return cleaned;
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
 * Drops every unexpected property and never passes arbitrary model-generated text,
 * URLs, or unsupported destinations/actions through.
 * Backward-compatible with existing Phase 1–6A responses and test mocks.
 */
export function validateVoiceResponse(raw: unknown): VoiceResponse {
  const fallback: VoiceResponse = {
    intent: "help",
    entries: [],
    activity: null,
    query: null,
    target: null,
    period: "today",
  };

  if (!raw || typeof raw !== "object") return fallback;
  const obj = raw as Record<string, unknown>;
  const intent = isVoiceIntent(obj.intent) ? obj.intent : "help";

  if (intent === "silence") return { ...fallback, intent: "silence" };
  if (intent === "health") return { ...fallback, intent: "health" };
  if (intent === "help") return fallback;
  if (intent === "back") return { ...fallback, intent: "back" };
  if (intent === "cancel") return { ...fallback, intent: "cancel" };
  if (intent === "clarify") return { ...fallback, intent: "clarify" };

  if (intent === "navigate") {
    if (!isNavTarget(obj.target)) {
      return { ...fallback, intent: "clarify" };
    }
    return {
      intent: "navigate",
      entries: [],
      activity: isVoiceActivity(obj.activity) ? obj.activity : null,
      query: null,
      target: obj.target,
      period: "today",
    };
  }

  if (intent === "exercise_discover") {
    return {
      ...fallback,
      intent: "exercise_discover",
      activity: isVoiceActivity(obj.activity) ? obj.activity : null,
      category: isExerciseCategory(obj.category) ? obj.category : null,
      exerciseQuery: sanitizeExerciseQuery(obj.exerciseQuery),
    };
  }

  if (intent === "exercise_select") {
    const position =
      typeof obj.position === "number" &&
      Number.isInteger(obj.position) &&
      obj.position >= 1 &&
      obj.position <= MAX_EXERCISE_POSITION
        ? obj.position
        : null;
    const category = isExerciseCategory(obj.category) ? obj.category : null;
    const exerciseQuery = sanitizeExerciseQuery(obj.exerciseQuery);
    const activity = isVoiceActivity(obj.activity) ? obj.activity : null;
    if (position === null && category === null && exerciseQuery === null && activity === null) {
      return { ...fallback, intent: "clarify" };
    }
    return {
      ...fallback,
      intent: "exercise_select",
      position,
      category,
      exerciseQuery,
      activity,
    };
  }

  if (intent === "exercise_confirm") {
    if (!isConfirmDecision(obj.decision)) {
      return { ...fallback, intent: "clarify" };
    }
    return {
      ...fallback,
      intent: "exercise_confirm",
      decision: obj.decision,
    };
  }

  if (intent === "activity_confirm") {
    if (!isConfirmDecision(obj.decision)) {
      return { ...fallback, intent: "clarify" };
    }
    return {
      ...fallback,
      intent: "activity_confirm",
      decision: obj.decision,
    };
  }

  if (intent === "exercise_control") {
    if (!isExerciseAction(obj.action)) {
      return { ...fallback, intent: "clarify" };
    }
    return {
      ...fallback,
      intent: "exercise_control",
      action: obj.action,
    };
  }

  if (intent === "provide_duration") {
    if (typeof obj.minutes !== "number" || !isValidVoiceMinutes(obj.minutes)) {
      return { ...fallback, intent: "clarify" };
    }
    return {
      ...fallback,
      intent: "provide_duration",
      minutes: obj.minutes,
    };
  }

  if (intent === "community_action") {
    if (!isCommunityAction(obj.communityAction)) {
      return { ...fallback, intent: "clarify" };
    }
    return {
      ...fallback,
      intent: "community_action",
      communityAction: obj.communityAction,
      activity: isVoiceActivity(obj.activity) ? obj.activity : null,
    };
  }

  if (intent === "timer_control") {
    if (!isTimerAction(obj.timerAction)) {
      return { ...fallback, intent: "clarify" };
    }
    const validTargetMinutes =
      typeof obj.minutes === "number" && Number.isInteger(obj.minutes) && obj.minutes >= 1 && obj.minutes <= 180
        ? obj.minutes
        : null;
    return {
      ...fallback,
      intent: "timer_control",
      timerAction: obj.timerAction,
      activity: isVoiceActivity(obj.activity) ? obj.activity : null,
      minutes: validTargetMinutes,
    };
  }

  if (intent === "status_query") {
    if (!isStatusQuery(obj.statusQuery)) {
      return { ...fallback, intent: "clarify" };
    }
    return {
      ...fallback,
      intent: "status_query",
      statusQuery: obj.statusQuery,
    };
  }

  if (intent === "log") {
    const entries = sanitizeVoiceEntries(obj.entries);
    if (!entries.length) return fallback;
    return {
      intent: "log",
      entries,
      activity: null,
      query: null,
      target: null,
      period: entries[0].day,
    };
  }

  if (intent === "find_guide") {
    return {
      intent: "find_guide",
      entries: [],
      activity: isVoiceActivity(obj.activity) ? obj.activity : null,
      query: null,
      target: null,
      period: "today",
    };
  }

  if (intent === "find_group") {
    return {
      intent: "find_group",
      entries: [],
      activity: isVoiceActivity(obj.activity) ? obj.activity : null,
      query: null,
      target: null,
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
      target: null,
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
