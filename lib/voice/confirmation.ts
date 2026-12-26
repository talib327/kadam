import type { Activity, Lang } from "@/lib/types";
import {
  isValidVoiceMinutes,
  isVoiceActivity,
  isVoiceDay,
  MAX_VOICE_ENTRIES,
  type VoiceDay,
} from "./contract";

export const SPEAK_TYPES = ["activity_confirmation"] as const;
export type SpeakType = (typeof SPEAK_TYPES)[number];

export const MAX_SPEAK_BODY_BYTES = 4096;
export const MAX_CONFIRMATION_CHARS = 350;

const SUPPORTED_LANGS: readonly Lang[] = ["en", "hi", "kn"] as const;

export type SpeakEntry = {
  activity: Activity;
  day: VoiceDay;
  minutes: number | null;
};

export type SpeakRequest = {
  type: SpeakType;
  lang: Lang;
  entries: SpeakEntry[];
};

const ALLOWED_TOP_KEYS = new Set(["type", "lang", "entries"]);
const ALLOWED_ENTRY_KEYS = new Set(["activity", "day", "minutes"]);

export function isSupportedSpeakLang(value: unknown): value is Lang {
  return typeof value === "string" && (SUPPORTED_LANGS as readonly string[]).includes(value);
}

/**
 * Strict validator for POST /api/speak.
 * Accepts structured confirmation payloads ONLY and explicitly rejects arbitrary text
 * or unexpected fields.
 */
export function validateSpeakRequest(
  raw: unknown,
): { ok: true; value: SpeakRequest } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Invalid request body" };
  }
  const obj = raw as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (!ALLOWED_TOP_KEYS.has(key)) {
      return { ok: false, error: "Unexpected field" };
    }
  }
  if (obj.type !== "activity_confirmation") {
    return { ok: false, error: "Unsupported sentence type" };
  }
  if (!isSupportedSpeakLang(obj.lang)) {
    return { ok: false, error: "Unsupported language" };
  }
  if (!Array.isArray(obj.entries) || obj.entries.length === 0 || obj.entries.length > MAX_VOICE_ENTRIES) {
    return { ok: false, error: "Invalid entries count" };
  }

  const entries: SpeakEntry[] = [];
  for (const item of obj.entries) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return { ok: false, error: "Invalid entry" };
    }
    const rec = item as Record<string, unknown>;
    for (const key of Object.keys(rec)) {
      if (!ALLOWED_ENTRY_KEYS.has(key)) {
        return { ok: false, error: "Unexpected entry field" };
      }
    }
    if (!isVoiceActivity(rec.activity)) {
      return { ok: false, error: "Invalid activity" };
    }
    if (!isVoiceDay(rec.day)) {
      return { ok: false, error: "Invalid day" };
    }
    if (!isValidVoiceMinutes(rec.minutes)) {
      return { ok: false, error: "Invalid duration" };
    }
    entries.push({
      activity: rec.activity,
      day: rec.day,
      minutes: rec.minutes,
    });
  }

  return {
    ok: true,
    value: {
      type: "activity_confirmation",
      lang: obj.lang,
      entries,
    },
  };
}

function joinList(items: string[], conjunction: string): string {
  if (items.length <= 1) return items[0] ?? "";
  if (items.length === 2) return `${items[0]} ${conjunction} ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} ${conjunction} ${items[items.length - 1]}`;
}

function enPhrase(entry: SpeakEntry): string {
  const dur = entry.minutes !== null ? ` for ${entry.minutes} ${entry.minutes === 1 ? "minute" : "minutes"}` : "";
  switch (entry.activity) {
    case "walk":
      return `walked${dur}`;
    case "yoga":
      return `did yoga${dur}`;
    case "badminton":
      return `played badminton${dur}`;
    case "table_tennis":
      return `played table tennis${dur}`;
    case "cycling":
      return `cycled${dur}`;
    case "other":
      return `did another activity${dur}`;
  }
}

// Draft Hindi phrasing — requires native-speaker review before launch.
function hiPhrase(entry: SpeakEntry): string {
  const dur = entry.minutes !== null ? ` ${entry.minutes} मिनट` : "";
  switch (entry.activity) {
    case "walk":
      return `${dur ? `${entry.minutes} मिनट ` : ""}टहले`;
    case "yoga":
      return `${dur ? `${entry.minutes} मिनट ` : ""}योग किया`;
    case "badminton":
      return `${dur ? `${entry.minutes} मिनट ` : ""}बैडमिंटन खेला`;
    case "table_tennis":
      return `${dur ? `${entry.minutes} मिनट ` : ""}टेबल टेनिस खेला`;
    case "cycling":
      return `${dur ? `${entry.minutes} मिनट ` : ""}साइकिल चलाई`;
    case "other":
      return `${dur ? `${entry.minutes} मिनट ` : ""}एक गतिविधि की`;
  }
}

// Draft Kannada phrasing — requires native-speaker review before launch.
function knPhrase(entry: SpeakEntry): string {
  const dur = entry.minutes !== null ? `${entry.minutes} ನಿಮಿಷ ` : "";
  switch (entry.activity) {
    case "walk":
      return `${dur}ನಡೆದಿರಿ`;
    case "yoga":
      return `${dur}ಯೋಗ ಮಾಡಿದಿರಿ`;
    case "badminton":
      return `${dur}ಬ್ಯಾಡ್ಮಿಂಟನ್ ಆಡಿದಿರಿ`;
    case "table_tennis":
      return `${dur}ಟೇಬಲ್ ಟೆನಿಸ್ ಆಡಿದಿರಿ`;
    case "cycling":
      return `${dur}ಸೈಕಲ್ ತುಳಿದಿರಿ`;
    case "other":
      return `${dur}ಬೇರೆ ಚಟುವಟಿಕೆ ಮಾಡಿದಿರಿ`;
  }
}

function groupByDay(entries: readonly SpeakEntry[]): { today: SpeakEntry[]; yesterday: SpeakEntry[] } {
  const today: SpeakEntry[] = [];
  const yesterday: SpeakEntry[] = [];
  for (const entry of entries) {
    if (entry.day === "today") today.push(entry);
    else yesterday.push(entry);
  }
  return { today, yesterday };
}

/**
 * Deterministic localized confirmation sentence shared by server (Bulbul) and client (display).
 * Never invents missing durations and never uses an LLM.
 */
export function buildConfirmationText(lang: Lang, entries: readonly SpeakEntry[]): string {
  if (!entries.length) return "";
  const { today, yesterday } = groupByDay(entries);

  if (lang === "en") {
    const clauses: string[] = [];
    if (today.length) clauses.push(`You ${joinList(today.map(enPhrase), "and")} today.`);
    if (yesterday.length) clauses.push(`You ${joinList(yesterday.map(enPhrase), "and")} yesterday.`);
    return `${clauses.join(" ")} Is that correct?`;
  }

  if (lang === "hi") {
    const clauses: string[] = [];
    if (today.length) clauses.push(`आपने आज ${joinList(today.map(hiPhrase), "और")}।`);
    if (yesterday.length) clauses.push(`आपने कल ${joinList(yesterday.map(hiPhrase), "और")}।`);
    return `${clauses.join(" ")} क्या यह सही है?`;
  }

  const clauses: string[] = [];
  if (today.length) clauses.push(`ನೀವು ಇಂದು ${joinList(today.map(knPhrase), "ಮತ್ತು")}.`);
  if (yesterday.length) clauses.push(`ನೀವು ನಿನ್ನೆ ${joinList(yesterday.map(knPhrase), "ಮತ್ತು")}.`);
  return `${clauses.join(" ")} ಇದು ಸರಿಯೇ?`;
}

/** Stable cache/deduplication key for identical structured confirmation payloads. */
export function confirmationKey(request: SpeakRequest): string {
  return JSON.stringify({
    type: request.type,
    lang: request.lang,
    entries: request.entries.map((e) => [e.activity, e.day, e.minutes]),
  });
}
