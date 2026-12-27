import { isSpeakLangSupported } from "@/lib/i18n/capabilities";
import { formatNumber } from "@/lib/i18n/formatting";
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
  return typeof value === "string" && isSpeakLangSupported(value);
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

// Draft Bengali phrasing — requires native Bengali speaker review before launch.
function bnPhrase(entry: SpeakEntry): string {
  const dur = entry.minutes !== null ? `${formatNumber(entry.minutes, "bn")} মিনিট ` : "";
  switch (entry.activity) {
    case "walk":
      return `${dur}হেঁটেছেন`;
    case "yoga":
      return `${dur}যোগব্যায়াম করেছেন`;
    case "badminton":
      return `${dur}ব্যাডমিন্টন খেলেছেন`;
    case "table_tennis":
      return `${dur}টেবিল টেনিস খেলেছেন`;
    case "cycling":
      return `${dur}সাইকেল চালিয়েছেন`;
    case "other":
      return `${dur}অন্য একটি কাজ করেছেন`;
  }
}

// Draft Tamil phrasing — requires native Tamil speaker review before launch.
function taPhrase(entry: SpeakEntry): string {
  const dur = entry.minutes !== null ? `${formatNumber(entry.minutes, "ta")} நிமிடம் ` : "";
  switch (entry.activity) {
    case "walk":
      return `${dur}நடந்தீர்கள்`;
    case "yoga":
      return `${dur}யோகா செய்தீர்கள்`;
    case "badminton":
      return `${dur}பூப்பந்து விளையாடினீர்கள்`;
    case "table_tennis":
      return `${dur}டேபிள் டென்னிஸ் விளையாடினீர்கள்`;
    case "cycling":
      return `${dur}சைக்கிள் ஓட்டினீர்கள்`;
    case "other":
      return `${dur}மற்றொரு செயல்பாடு செய்தீர்கள்`;
  }
}

// Draft Telugu phrasing — requires native Telugu speaker review before launch.
function tePhrase(entry: SpeakEntry): string {
  const dur = entry.minutes !== null ? `${formatNumber(entry.minutes, "te")} నిమిషాలు ` : "";
  switch (entry.activity) {
    case "walk":
      return `${dur}నడిచారు`;
    case "yoga":
      return `${dur}యోగా చేశారు`;
    case "badminton":
      return `${dur}బ్యాడ్మింటన్ ఆడారు`;
    case "table_tennis":
      return `${dur}టేబుల్ టెన్నిస్ ఆడారు`;
    case "cycling":
      return `${dur}సైకిల్ తొక్కారు`;
    case "other":
      return `${dur}మరో పని చేశారు`;
  }
}

// Draft Marathi phrasing — requires native Marathi speaker review before launch.
function mrPhrase(entry: SpeakEntry): string {
  const dur = entry.minutes !== null ? `${formatNumber(entry.minutes, "mr")} मिनिटे ` : "";
  switch (entry.activity) {
    case "walk":
      return `${dur}चाललात`;
    case "yoga":
      return `${dur}योग केलात`;
    case "badminton":
      return `${dur}बॅडमिंटन खेळलात`;
    case "table_tennis":
      return `${dur}टेबल टेनिस खेळलात`;
    case "cycling":
      return `${dur}सायकल चालवलीत`;
    case "other":
      return `${dur}दुसरी हालचाल केलीत`;
  }
}

// Draft Gujarati phrasing — requires native Gujarati speaker review before launch.
function guPhrase(entry: SpeakEntry): string {
  const dur = entry.minutes !== null ? `${formatNumber(entry.minutes, "gu")} મિનિટ ` : "";
  switch (entry.activity) {
    case "walk":
      return `${dur}ચાલ્યા`;
    case "yoga":
      return `${dur}યોગ કર્યા`;
    case "badminton":
      return `${dur}બેડમિન્ટન રમ્યા`;
    case "table_tennis":
      return `${dur}ટેબલ ટેનિસ રમ્યા`;
    case "cycling":
      return `${dur}સાયકલ ચલાવી`;
    case "other":
      return `${dur}બીજી પ્રવૃત્તિ કરી`;
  }
}

// Draft Malayalam phrasing — requires native Malayalam speaker review before launch.
function mlPhrase(entry: SpeakEntry): string {
  const dur = entry.minutes !== null ? `${formatNumber(entry.minutes, "ml")} മിനിറ്റ് ` : "";
  switch (entry.activity) {
    case "walk":
      return `${dur}നടന്നു`;
    case "yoga":
      return `${dur}യോഗ ചെയ്തു`;
    case "badminton":
      return `${dur}ബാഡ്മിന്റൺ കളിച്ചു`;
    case "table_tennis":
      return `${dur}ടേബിൾ ടെന്നിസ് കളിച്ചു`;
    case "cycling":
      return `${dur}സൈക്കിൾ ഓടിച്ചു`;
    case "other":
      return `${dur}മറ്റൊരു പ്രവർത്തനം ചെയ്തു`;
  }
}

// Draft Punjabi (Gurmukhi) phrasing — requires native Punjabi speaker review before launch.
function paPhrase(entry: SpeakEntry): string {
  const dur = entry.minutes !== null ? `${formatNumber(entry.minutes, "pa")} ਮਿੰਟ ` : "";
  switch (entry.activity) {
    case "walk":
      return `${dur}ਸੈਰ ਕੀਤੀ`;
    case "yoga":
      return `${dur}ਯੋਗ ਕੀਤਾ`;
    case "badminton":
      return `${dur}ਬੈਡਮਿੰਟਨ ਖੇਡਿਆ`;
    case "table_tennis":
      return `${dur}ਟੇਬਲ ਟੈਨਿਸ ਖੇਡਿਆ`;
    case "cycling":
      return `${dur}ਸਾਈਕਲ ਚਲਾਈ`;
    case "other":
      return `${dur}ਹੋਰ ਗਤੀਵਿਧੀ ਕੀਤੀ`;
  }
}

// Draft Odia phrasing — requires native Odia speaker review before launch.
function orPhrase(entry: SpeakEntry): string {
  const dur = entry.minutes !== null ? `${formatNumber(entry.minutes, "or")} ମିନିଟ ` : "";
  switch (entry.activity) {
    case "walk":
      return `${dur}ଚାଲିଲେ`;
    case "yoga":
      return `${dur}ଯୋଗ କଲେ`;
    case "badminton":
      return `${dur}ବ୍ୟାଡମିଣ୍ଟନ ଖେଳିଲେ`;
    case "table_tennis":
      return `${dur}ଟେବୁଲ ଟେନିସ ଖେଳିଲେ`;
    case "cycling":
      return `${dur}ସାଇକେଲ ଚଲାଇଲେ`;
    case "other":
      return `${dur}ଅନ୍ୟ କାମ କଲେ`;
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

  if (lang === "kn") {
    const clauses: string[] = [];
    if (today.length) clauses.push(`ನೀವು ಇಂದು ${joinList(today.map(knPhrase), "ಮತ್ತು")}.`);
    if (yesterday.length) clauses.push(`ನೀವು ನಿನ್ನೆ ${joinList(yesterday.map(knPhrase), "ಮತ್ತು")}.`);
    return `${clauses.join(" ")} ಇದು ಸರಿಯೇ?`;
  }

  if (lang === "bn") {
    const clauses: string[] = [];
    if (today.length) clauses.push(`আপনি আজ ${joinList(today.map(bnPhrase), "এবং")}।`);
    if (yesterday.length) clauses.push(`আপনি গতকাল ${joinList(yesterday.map(bnPhrase), "এবং")}।`);
    return `${clauses.join(" ")} এটা কি ঠিক?`;
  }

  if (lang === "ta") {
    const clauses: string[] = [];
    if (today.length) clauses.push(`நீங்கள் இன்று ${joinList(today.map(taPhrase), "மற்றும்")}.`);
    if (yesterday.length) clauses.push(`நீங்கள் நேற்று ${joinList(yesterday.map(taPhrase), "மற்றும்")}.`);
    return `${clauses.join(" ")} இது சரியா?`;
  }

  if (lang === "te") {
    const clauses: string[] = [];
    if (today.length) clauses.push(`మీరు ఈరోజు ${joinList(today.map(tePhrase), "మరియు")}.`);
    if (yesterday.length) clauses.push(`మీరు నిన్న ${joinList(yesterday.map(tePhrase), "మరియు")}.`);
    return `${clauses.join(" ")} ఇది సరైనదేనా?`;
  }

  if (lang === "mr") {
    const clauses: string[] = [];
    if (today.length) clauses.push(`तुम्ही आज ${joinList(today.map(mrPhrase), "आणि")}.`);
    if (yesterday.length) clauses.push(`तुम्ही काल ${joinList(yesterday.map(mrPhrase), "आणि")}.`);
    return `${clauses.join(" ")} हे बरोबर आहे का?`;
  }

  if (lang === "gu") {
    const clauses: string[] = [];
    if (today.length) clauses.push(`તમે આજે ${joinList(today.map(guPhrase), "અને")}.`);
    if (yesterday.length) clauses.push(`તમે ગઈકાલે ${joinList(yesterday.map(guPhrase), "અને")}.`);
    return `${clauses.join(" ")} શું આ સાચું છે?`;
  }

  if (lang === "ml") {
    const clauses: string[] = [];
    if (today.length) clauses.push(`നിങ്ങൾ ഇന്ന് ${joinList(today.map(mlPhrase), "എന്നിവ")}.`);
    if (yesterday.length) clauses.push(`നിങ്ങൾ ഇന്നലെ ${joinList(yesterday.map(mlPhrase), "എന്നിവ")}.`);
    return `${clauses.join(" ")} ഇത് ശരിയാണോ?`;
  }

  if (lang === "pa") {
    const clauses: string[] = [];
    if (today.length) clauses.push(`ਤੁਸੀਂ ਅੱਜ ${joinList(today.map(paPhrase), "ਅਤੇ")}।`);
    if (yesterday.length) clauses.push(`ਤੁਸੀਂ ਕੱਲ੍ਹ ${joinList(yesterday.map(paPhrase), "ਅਤੇ")}।`);
    return `${clauses.join(" ")} ਕੀ ਇਹ ਸਹੀ ਹੈ?`;
  }

  if (lang === "or") {
    const clauses: string[] = [];
    if (today.length) clauses.push(`ଆପଣ ଆଜି ${joinList(today.map(orPhrase), "ଏବଂ")}।`);
    if (yesterday.length) clauses.push(`ଆପଣ ଗତକାଲି ${joinList(yesterday.map(orPhrase), "ଏବଂ")}।`);
    return `${clauses.join(" ")} ଏହା ଠିକ ଅଛି କି?`;
  }

  return "";
}

/** Stable cache/deduplication key for identical structured confirmation payloads. */
export function confirmationKey(request: SpeakRequest): string {
  return JSON.stringify({
    type: request.type,
    lang: request.lang,
    entries: request.entries.map((e) => [e.activity, e.day, e.minutes]),
  });
}
