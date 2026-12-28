import { normalizeIndicDigits } from "@/lib/i18n/formatting";
import type { Activity } from "@/lib/types";
import { MAX_VOICE_MINUTES, MIN_VOICE_MINUTES, type VoiceDay, type VoiceEntry } from "./contract";

export const CONVERSATION_TTL_MS = 60_000;
export const ACTIVITY_CONFIRM_TTL_MS = 30_000;

export type ActivityConfirmSnapshot = {
  sessionId: number;
  nonce: number;
  entries: VoiceEntry[];
  expiresAt: number;
};

export function createActivityConfirmSnapshot(
  entries: VoiceEntry[],
  sessionId: number,
  nonce: number,
  now = Date.now(),
): ActivityConfirmSnapshot {
  return {
    sessionId,
    nonce,
    entries: entries.map((e) => ({ ...e })),
    expiresAt: now + ACTIVITY_CONFIRM_TTL_MS,
  };
}

export function doesActivityConfirmMatch(
  current: ActivityConfirmSnapshot | null,
  expected: ActivityConfirmSnapshot | null,
  now = Date.now(),
): boolean {
  if (!current || !expected) return false;
  if (current.expiresAt <= now || expected.expiresAt <= now) return false;
  return current.sessionId === expected.sessionId && current.nonce === expected.nonce;
}

export type ConversationTask =
  | "idle"
  | "exercise_discover"
  | "group_find"
  | "activity_log"
  | "navigate";

export type PendingQuestion =
  | "which_exercise"
  | "which_group_activity"
  | "activity_duration"
  | "confirm_activity"
  | "confirm_exercise"
  | null;

/**
 * Short-lived, in-memory structured conversation state (Phase 6C).
 * - Never stores raw audio or full conversation transcripts.
 * - Never persisted to localStorage, analytics, or application logs.
 * - Auto-expires after CONVERSATION_TTL_MS of inactivity.
 */
export type ConversationState = {
  sessionId: number;
  activeTask: ConversationTask;
  pendingQuestion: PendingQuestion;
  selectedExerciseId: string | null;
  selectedGroupActivity: Activity | null;
  pendingActivity: Activity | null;
  pendingDay: VoiceDay | null;
  pendingMinutes: number | null;
  confirmationNonce: number | null;
  expiresAt: number;
};

export function createConversationState(sessionId = 0): ConversationState {
  return {
    sessionId,
    activeTask: "idle",
    pendingQuestion: null,
    selectedExerciseId: null,
    selectedGroupActivity: null,
    pendingActivity: null,
    pendingDay: null,
    pendingMinutes: null,
    confirmationNonce: null,
    expiresAt: 0,
  };
}

export function isConversationActive(
  state: ConversationState,
  now = Date.now(),
): boolean {
  return state.activeTask !== "idle" && state.expiresAt > now;
}

export function updateConversation(
  current: ConversationState,
  patch: Partial<Omit<ConversationState, "sessionId" | "expiresAt">>,
  now = Date.now(),
): ConversationState {
  const nextTask = patch.activeTask ?? current.activeTask;
  return {
    ...current,
    ...patch,
    activeTask: nextTask,
    expiresAt: nextTask === "idle" ? 0 : now + CONVERSATION_TTL_MS,
  };
}

export function clearConversation(nextSessionId: number): ConversationState {
  return createConversationState(nextSessionId);
}

// Common spoken number words (English + Hindi/Hinglish) mapped to integer minutes.
const NUMBER_WORDS: ReadonlyArray<readonly [string, number]> = [
  ["forty five", 45],
  ["thirty five", 35],
  ["twenty five", 25],
  ["forty-five", 45],
  ["thirty-five", 35],
  ["twenty-five", 25],
  ["पैंतालीस", 45],
  ["चालीस", 40],
  ["पच्चीस", 25],
  ["पंद्रह", 15],
  ["तीस", 30],
  ["बीस", 20],
  ["साठ", 60],
  ["पाँच", 5],
  ["पांच", 5],
  ["दस", 10],
  ["sixty", 60],
  ["fifty", 50],
  ["forty", 40],
  ["thirty", 30],
  ["twenty", 20],
  ["fifteen", 15],
  ["ten", 10],
  ["five", 5],
  ["one", 1],
  ["एक", 1],
  ["pachis", 25],
  ["pandrah", 15],
  ["tees", 30],
  ["bees", 20],
  ["das", 10],
  ["paanch", 5],
];

/**
 * Parses explicit integer minutes from digits (including all 9 Indic numeral scripts)
 * or common spoken number words. Returns null if missing, ambiguous, or out of 1..180.
 * Rejects times of day, health/pain statements, and exercise counts so unrelated numbers
 * are never misread as activity durations. Never invents a duration.
 */
export function parseSpokenMinutes(raw: string): number | null {
  const normalized = normalizeIndicDigits(raw).trim().toLowerCase();
  if (!normalized) return null;

  // Reject times of day (e.g. "6:30", "6 am", "7 बजे", "5 o'clock").
  if (/\d{1,2}:\d{2}/.test(normalized)) return null;
  if (/\b(am|pm|o'clock|oclock|baje)\b/.test(normalized) || /बजे|ಗಂಟೆ|বাজে|மணி|గంట/.test(normalized)) {
    return null;
  }

  // Reject health/pain statements and exercise counts (reps/sets/steps).
  if (
    /\b(pain|hurt|ache|dizzy|fever|medicine|tablet|pill|doctor|reps?|sets?|steps?|rounds?|km|kilometer|metre|meter)\b/.test(
      normalized,
    ) ||
    /दर्द|चोट|चक्कर|दवा|डॉक्टर|नोव|कदम/.test(normalized)
  ) {
    return null;
  }

  // Reject ambiguous sentences containing multiple distinct numbers.
  const allDigits = normalized.match(/\b\d+\b/g);
  if (allDigits && new Set(allDigits).size > 1) return null;

  const digitMatch = normalized.match(/\b(\d{1,3})\b/);
  if (digitMatch) {
    const value = Number(digitMatch[1]);
    if (Number.isInteger(value) && value >= MIN_VOICE_MINUTES && value <= MAX_VOICE_MINUTES) {
      return value;
    }
    return null;
  }

  const matchedWordValues = new Set<number>();
  let remaining = normalized;
  for (const [word, value] of NUMBER_WORDS) {
    if (remaining.includes(word)) {
      if (value >= MIN_VOICE_MINUTES && value <= MAX_VOICE_MINUTES) {
        matchedWordValues.add(value);
      }
      remaining = remaining.replaceAll(word, " ");
    }
  }

  if (matchedWordValues.size !== 1) return null;
  return Array.from(matchedWordValues)[0] ?? null;
}
