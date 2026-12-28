import type { Activity, Lang } from "@/lib/types";
import type { ExerciseCategory, ExerciseItem } from "./types";

export const CONFIRM_TTL_MS = 30_000;

export type PendingExerciseConfirm = {
  exercise: ExerciseItem;
  nonce: number;
  expiresAt: number;
  sessionId: number;
};

/**
 * Immutable snapshot captured at the moment a voice recording starts.
 * Prevents a delayed "Yes" from confirming a newer/different exercise or session.
 */
export type ConfirmationSnapshot = {
  exerciseId: string;
  nonce: number;
  expiresAt: number;
  sessionId: number;
};

export type ExerciseMatchResult =
  | { kind: "unique"; item: ExerciseItem }
  | { kind: "multiple"; items: ExerciseItem[] }
  | { kind: "none" };

/** Reviewed aliases mapping common spoken terms (EN + Indic/Hinglish) to catalog categories. */
const CATEGORY_ALIASES: Record<ExerciseCategory, readonly string[]> = {
  morning_movement: ["morning", "warm up", "warmup", "subah", "সকাল", "காலை", "ఉదయం", "सकाळ", "સવાર", "രാവിലെ", "ਸਵੇਰ", "ସକାଳ"],
  chair_based: ["chair", "seated", "kursi", "sitting", "चेयर", "कुर्सी", "ಕುರ್ಚಿ", "চেয়ার", "நாற்காலி", "కుర్చీ", "खुर्ची", "ખુરશી", "കസേര", "ਕੁਰਸੀ", "ଚୌକି"],
  gentle_stretching: ["stretch", "stretching", "flexibility", "khinchav", "खिंचाव", "ಸ್ಟ್ರೆಚ್", "স্ট্রেচ", "நீட்சி", "స్ట్రెచ్", "ताण", "સ્ટ્રેચ", "സ്ട്രെച്ച്", "ਖਿਚਾਅ", "ଷ୍ଟ୍ରେଚ"],
  beginner_yoga: ["yoga", "yog", "beginner yoga", "योग", "ಯೋಗ", "যোগ", "யோகா", "యోగా", "યોગ", "യോഗ", "ਯੋਗ", "ଯୋଗ"],
  guided_walking: ["walk", "walking", "walk together", "sair", "टहल", "ನಡಿಗೆ", "হাঁটা", "நடை", "నడక", "चाल", "ચાલ", "നടത്ത", "ਸੈਰ", "ଚାଲି"],
  breathing: ["breath", "breathing", "calm breath", "saans", "साँस", "सांस", "ಉಸಿರಾಟ", "শ্বাস", "மூச்சு", "శ్వాస", "श्वास", "શ્વાસ", "ശ്വാസ", "ਸਾਹ", "ଶ୍ୱାସ"],
};

function cleanQuery(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .slice(0, 60);
}

/**
 * Resolves a spoken category, activity, query text, or 1-based displayed position
 * STRICTLY against the currently displayed exercise list.
 * Never invents an exercise and never returns hidden/filtered-out items.
 */
export function resolveDisplayedExercise(
  displayed: readonly ExerciseItem[],
  options: {
    lang: Lang;
    category?: ExerciseCategory | null;
    activity?: Activity | null;
    position?: number | null;
    query?: string | null;
  },
): ExerciseMatchResult {
  if (!displayed.length) return { kind: "none" };

  // 1. Positional selection ("first", "second", ...) strictly against current displayed order.
  if (typeof options.position === "number" && Number.isInteger(options.position)) {
    const idx = options.position - 1;
    if (idx >= 0 && idx < displayed.length) {
      return { kind: "unique", item: displayed[idx] };
    }
    return { kind: "none" };
  }

  // 2. Explicit category filter match.
  if (options.category) {
    const matches = displayed.filter((item) => item.category === options.category);
    if (matches.length === 1) return { kind: "unique", item: matches[0] };
    if (matches.length > 1) return { kind: "multiple", items: matches };
    return { kind: "none" };
  }

  // 3. Spoken title / alias / catalog ID match across active language + English aliases.
  const query = options.query ? cleanQuery(options.query) : "";
  if (query) {
    const exactId = displayed.find((item) => item.id.toLowerCase() === query);
    if (exactId) return { kind: "unique", item: exactId };

    const titleMatches = displayed.filter((item) => {
      const localTitle = item.title[options.lang].toLowerCase();
      const enTitle = item.title.en.toLowerCase();
      if (localTitle.includes(query) || enTitle.includes(query)) return true;
      const aliases = CATEGORY_ALIASES[item.category] ?? [];
      return aliases.some((alias) => query.includes(alias.toLowerCase()) || alias.toLowerCase().includes(query));
    });
    if (titleMatches.length === 1) return { kind: "unique", item: titleMatches[0] };
    if (titleMatches.length > 1) return { kind: "multiple", items: titleMatches };
    return { kind: "none" };
  }

  // 4. Fallback to activity type (note: multiple catalog sessions can share an activityType).
  if (options.activity) {
    const matches = displayed.filter((item) => item.activityType === options.activity);
    if (matches.length === 1) return { kind: "unique", item: matches[0] };
    if (matches.length > 1) return { kind: "multiple", items: matches };
    return { kind: "none" };
  }

  return { kind: "none" };
}

export function isConfirmationValid(
  pending: PendingExerciseConfirm | null,
  expectedNonce?: number,
  now = Date.now(),
): pending is PendingExerciseConfirm {
  if (!pending) return false;
  if (now >= pending.expiresAt) return false;
  if (expectedNonce !== undefined && pending.nonce !== expectedNonce) return false;
  return true;
}

export function doesConfirmationSnapshotMatch(
  pending: PendingExerciseConfirm | null,
  snapshot: ConfirmationSnapshot | null,
  now = Date.now(),
): pending is PendingExerciseConfirm {
  if (!pending || !snapshot) return false;
  if (now >= pending.expiresAt || now >= snapshot.expiresAt) return false;
  if (pending.exercise.id !== snapshot.exerciseId) return false;
  if (pending.nonce !== snapshot.nonce) return false;
  if (pending.sessionId !== snapshot.sessionId) return false;
  return true;
}

export function toConfirmationSnapshot(
  pending: PendingExerciseConfirm | null,
): ConfirmationSnapshot | null {
  if (!pending) return null;
  return {
    exerciseId: pending.exercise.id,
    nonce: pending.nonce,
    expiresAt: pending.expiresAt,
    sessionId: pending.sessionId,
  };
}

export function createExerciseConfirm(
  exercise: ExerciseItem,
  nonce: number,
  sessionId = 0,
  now = Date.now(),
): PendingExerciseConfirm {
  return {
    exercise,
    nonce,
    sessionId,
    expiresAt: now + CONFIRM_TTL_MS,
  };
}
