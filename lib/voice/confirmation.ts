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

export const SPEAK_TYPES = ["activity_confirmation", "navigation_ack"] as const;
export type SpeakType = (typeof SPEAK_TYPES)[number];

export const ACK_KEYS = [
  "opening_home",
  "opening_exercise",
  "opening_learn",
  "opening_groups",
  "opening_plant",
  "opening_settings",
  "going_back",
  "showing_help",
  "clarify",
  "exercise_paused",
  "exercise_resumed",
  "exercise_repeating",
  "exercise_stopped",
  "select_exercise_first",
  "exercise_not_found",
  "confirm_start",
  "ask_which_exercise",
  "ask_which_group_activity",
  "ask_activity_duration",
  "conversation_ended",
] as const;
export type AckKey = (typeof ACK_KEYS)[number];

export const MAX_SPEAK_BODY_BYTES = 4096;
export const MAX_CONFIRMATION_CHARS = 350;

export type SpeakEntry = {
  activity: Activity;
  day: VoiceDay;
  minutes: number | null;
};

export type SpeakRequest = {
  type: "activity_confirmation";
  lang: Lang;
  entries: SpeakEntry[];
};

export type NavigationAckRequest = {
  type: "navigation_ack";
  lang: Lang;
  ack: AckKey;
};

export type SpeakPayload = SpeakRequest | NavigationAckRequest;

const ALLOWED_TOP_KEYS = new Set(["type", "lang", "entries"]);
const ALLOWED_ACK_TOP_KEYS = new Set(["type", "lang", "ack"]);
const ALLOWED_ENTRY_KEYS = new Set(["activity", "day", "minutes"]);

export function isSupportedSpeakLang(value: unknown): value is Lang {
  return typeof value === "string" && isSpeakLangSupported(value);
}

export function isAckKey(value: unknown): value is AckKey {
  return typeof value === "string" && (ACK_KEYS as readonly string[]).includes(value);
}

/**
 * Strict validator for POST /api/speak.
 * Accepts ONLY structured `activity_confirmation` or allowlisted `navigation_ack` payloads
 * and explicitly rejects arbitrary text or unexpected fields.
 */
export function validateSpeakRequest(
  raw: unknown,
): { ok: true; value: SpeakPayload } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Invalid request body" };
  }
  const obj = raw as Record<string, unknown>;

  if (obj.type === "navigation_ack") {
    for (const key of Object.keys(obj)) {
      if (!ALLOWED_ACK_TOP_KEYS.has(key)) {
        return { ok: false, error: "Unexpected field" };
      }
    }
    if (!isSupportedSpeakLang(obj.lang)) {
      return { ok: false, error: "Unsupported language" };
    }
    if (!isAckKey(obj.ack)) {
      return { ok: false, error: "Unsupported acknowledgement" };
    }
    return {
      ok: true,
      value: {
        type: "navigation_ack",
        lang: obj.lang,
        ack: obj.ack,
      },
    };
  }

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

// Draft navigation acknowledgements for Phase 6A (Kadam Saathi).
// Non-English strings require native-speaker review before live Bulbul synthesis.
const NAV_ACK_TEXT: Record<Lang, Record<AckKey, string>> = {
  en: {
    opening_home: "Returning home.",
    opening_exercise: "Opening Exercise Companion.",
    opening_learn: "Opening Learn.",
    opening_groups: "Opening your groups.",
    opening_plant: "Here is your plant.",
    opening_settings: "Opening language settings.",
    going_back: "Going back.",
    showing_help: "Here is what you can say.",
    clarify: "I did not understand. Please try again.",
    exercise_paused: "Exercise paused.",
    exercise_resumed: "Continuing your exercise.",
    exercise_repeating: "Repeating the instruction.",
    exercise_stopped: "Exercise stopped.",
    select_exercise_first: "Please select an exercise first.",
    exercise_not_found: "I could not find that exercise.",
    confirm_start: "Would you like to start this exercise?",
    ask_which_exercise: "Which exercise would you like?",
    ask_which_group_activity: "What activity are you interested in?",
    ask_activity_duration: "For how many minutes?",
    conversation_ended: "Conversation ended.",
  },
  hi: {
    opening_home: "आज के होम पेज पर जा रहे हैं।",
    opening_exercise: "व्यायाम साथी खोल रहे हैं।",
    opening_learn: "सीखना अनुभाग खोल रहे हैं।",
    opening_groups: "आपके समूह खोल रहे हैं।",
    opening_plant: "यह रहा आपका पौधा।",
    opening_settings: "भाषा सेटिंग्स खोल रहे हैं।",
    going_back: "वापस जा रहे हैं।",
    showing_help: "आप ये बातें कह सकते हैं।",
    clarify: "मुझे समझ नहीं आया। कृपया फिर से बोलिए।",
    exercise_paused: "व्यायाम रोक दिया गया है।",
    exercise_resumed: "व्यायाम जारी रख रहे हैं।",
    exercise_repeating: "निर्देश दोबारा बता रहे हैं।",
    exercise_stopped: "व्यायाम बंद हो गया है।",
    select_exercise_first: "कृपया पहले कोई व्यायाम चुनें।",
    exercise_not_found: "यह व्यायाम नहीं मिला।",
    confirm_start: "क्या आप यह व्यायाम शुरू करना चाहते हैं?",
    ask_which_exercise: "आप कौन सा व्यायाम करना चाहते हैं?",
    ask_which_group_activity: "आप किस गतिविधि का समूह ढूँढ़ रहे हैं?",
    ask_activity_duration: "आपने कितने मिनट किया?",
    conversation_ended: "बातचीत समाप्त हुई।",
  },
  kn: {
    opening_home: "ಮುಖಪುಟಕ್ಕೆ ಹಿಂತಿರುಗುತ್ತಿದ್ದೇವೆ.",
    opening_exercise: "ವ್ಯಾಯಾಮ ಸಂಗಾತಿ ತೆರೆಯುತ್ತಿದ್ದೇವೆ.",
    opening_learn: "ಕಲಿಯಿರಿ ವಿಭಾಗ ತೆರೆಯುತ್ತಿದ್ದೇವೆ.",
    opening_groups: "ನಿಮ್ಮ ಗುಂಪುಗಳನ್ನು ತೆರೆಯುತ್ತಿದ್ದೇವೆ.",
    opening_plant: "ಇದು ನಿಮ್ಮ ಗಿಡ.",
    opening_settings: "ಭಾಷಾ ಸೆಟ್ಟಿಂಗ್‌ಗಳನ್ನು ತೆರೆಯುತ್ತಿದ್ದೇವೆ.",
    going_back: "ಹಿಂದೆ ಹೋಗುತ್ತಿದ್ದೇವೆ.",
    showing_help: "ನೀವು ಹೀಗೆ ಹೇಳಬಹುದು.",
    clarify: "ನನಗೆ ಅರ್ಥವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಹೇಳಿ.",
    exercise_paused: "ವ್ಯಾಯಾಮ ನಿಲ್ಲಿಸಲಾಗಿದೆ.",
    exercise_resumed: "ವ್ಯಾಯಾಮ ಮುಂದುವರಿಸುತ್ತಿದ್ದೇವೆ.",
    exercise_repeating: "ಸೂಚನೆಯನ್ನು ಮತ್ತೆ ಹೇಳುತ್ತಿದ್ದೇವೆ.",
    exercise_stopped: "ವ್ಯಾಯಾಮ ಮುಗಿಯಿತು.",
    select_exercise_first: "ದಯವಿಟ್ಟು ಮೊದಲು ವ್ಯಾಯಾಮವನ್ನು ಆರಿಸಿ.",
    exercise_not_found: "ಆ ವ್ಯಾಯಾಮ ಸಿಗಲಿಲ್ಲ.",
    confirm_start: "ನೀವು ಈ ವ್ಯಾಯಾಮವನ್ನು ಶುರು ಮಾಡಲು ಬಯಸುತ್ತೀರಾ?",
    ask_which_exercise: "ನೀವು ಯಾವ ವ್ಯಾಯಾಮ ಮಾಡಲು ಬಯಸುತ್ತೀರಿ?",
    ask_which_group_activity: "ನೀವು ಯಾವ ಚಟುವಟಿಕೆಯ ಗುಂಪು ಹುಡುಕುತ್ತಿದ್ದೀರಿ?",
    ask_activity_duration: "ನೀವು ಎಷ್ಟು ನಿಮಿಷ ಮಾಡಿದಿರಿ?",
    conversation_ended: "ಸಂಭಾಷಣೆ ಮುಗಿದಿದೆ.",
  },
  bn: {
    opening_home: "আজকের হোম পাতায় ফিরছি।",
    opening_exercise: "ব্যায়াম সঙ্গী খুলছি।",
    opening_learn: "শিখুন বিভাগ খুলছি।",
    opening_groups: "আপনার দলগুলি খুলছি।",
    opening_plant: "এই আপনার গাছ।",
    opening_settings: "ভাষার সেটিংস খুলছি।",
    going_back: "আগের পাতায় ফিরছি।",
    showing_help: "আপনি এই কথাগুলি বলতে পারেন।",
    clarify: "আমি বুঝতে পারিনি। অনুগ্রহ করে আবার বলুন।",
    exercise_paused: "ব্যায়াম থামানো হয়েছে।",
    exercise_resumed: "ব্যায়াম আবার চালু করছি।",
    exercise_repeating: "নির্দেশনা আবার বলছি।",
    exercise_stopped: "ব্যায়াম বন্ধ করা হয়েছে।",
    select_exercise_first: "অনুগ্রহ করে আগে একটি ব্যায়াম বাছুন।",
    exercise_not_found: "সেই ব্যায়ামটি পাওয়া যায়নি।",
    confirm_start: "আপনি কি এই ব্যায়ামটি শুরু করতে চান?",
    ask_which_exercise: "আপনি কোন ব্যায়ামটি করতে চান?",
    ask_which_group_activity: "আপনি কোন কাজের দল খুঁজছেন?",
    ask_activity_duration: "কত মিনিট করেছেন?",
    conversation_ended: "কথোপকথন শেষ হয়েছে।",
  },
  ta: {
    opening_home: "முகப்புப் பக்கத்திற்குச் செல்கிறோம்.",
    opening_exercise: "உடற்பயிற்சித் துணையைத் திறக்கிறோம்.",
    opening_learn: "கற்றல் பகுதியைத் திறக்கிறோம்.",
    opening_groups: "உங்கள் குழுக்களைத் திறக்கிறோம்.",
    opening_plant: "இதோ உங்கள் செடி.",
    opening_settings: "மொழி அமைப்புகளைத் திறக்கிறோம்.",
    going_back: "பின்னால் செல்கிறோம்.",
    showing_help: "நீங்கள் இவற்றைச் சொல்லலாம்.",
    clarify: "எனக்குப் புரியவில்லை. தயவுசெய்து மீண்டும் சொல்லுங்கள்.",
    exercise_paused: "உடற்பயிற்சி இடைநிறுத்தப்பட்டது.",
    exercise_resumed: "உடற்பயிற்சியைத் தொடர்கிறோம்.",
    exercise_repeating: "வழிகாட்டுதலை மீண்டும் சொல்கிறோம்.",
    exercise_stopped: "உடற்பயிற்சி நிறுத்தப்பட்டது.",
    select_exercise_first: "முதலில் ஒரு உடற்பயிற்சியைத் தேர்ந்தெடுக்கவும்.",
    exercise_not_found: "அந்த உடற்பயிற்சி கிடைக்கவில்லை.",
    confirm_start: "இந்த உடற்பயிற்சியைத் தொடங்கலாமா?",
    ask_which_exercise: "எந்த உடற்பயிற்சி வேண்டும்?",
    ask_which_group_activity: "எந்தச் செயல்பாட்டுக் குழுவைத் தேடுகிறீர்கள்?",
    ask_activity_duration: "எத்தனை நிமிடம் செய்தீர்கள்?",
    conversation_ended: "உரையாடல் முடிந்தது.",
  },
  te: {
    opening_home: "హోమ్ పేజీకి వెళ్తున్నాము.",
    opening_exercise: "వ్యాయామ సహచరిని తెరుస్తున్నాము.",
    opening_learn: "నేర్చుకోండి విభాగాన్ని తెరుస్తున్నాము.",
    opening_groups: "మీ గుంపులను తెరుస్తున్నాము.",
    opening_plant: "ఇదిగో మీ మొక్క.",
    opening_settings: "భాషా సెట్టింగ్‌లను తెరుస్తున్నాము.",
    going_back: "వెనుకకు వెళ్తున్నాము.",
    showing_help: "మీరు ఇవి చెప్పవచ్చు.",
    clarify: "నాకు అర్థం కాలేదు. దయచేసి మళ్లీ చెప్పండి.",
    exercise_paused: "వ్యాయామం ఆపాము.",
    exercise_resumed: "వ్యాయామం కొనసాగిస్తున్నాము.",
    exercise_repeating: "సూచనను మళ్లీ చెబుతున్నాము.",
    exercise_stopped: "వ్యాయామం ఆపివేయబడింది.",
    select_exercise_first: "దయచేసి ముందుగా వ్యాయామం ఎంచుకోండి.",
    exercise_not_found: "ఆ వ్యాయామం దొరకలేదు.",
    confirm_start: "మీరు ఈ వ్యాయామం ప్రారంభించాలనుకుంటున్నారా?",
    ask_which_exercise: "మీకు ఏ వ్యాయామం కావాలి?",
    ask_which_group_activity: "మీరు ఏ కార్యకలాప గుంపును వెతుకుతున్నారు?",
    ask_activity_duration: "ఎన్ని నిమిషాలు చేశారు?",
    conversation_ended: "సంభాషణ ముగిసింది.",
  },
  mr: {
    opening_home: "होम पानावर परत जात आहोत.",
    opening_exercise: "व्यायाम साथी उघडत आहोत.",
    opening_learn: "शिका विभाग उघडत आहोत.",
    opening_groups: "तुमचे गट उघडत आहोत.",
    opening_plant: "हे आहे तुमचे रोप.",
    opening_settings: "भाषा सेटिंग्ज उघडत आहोत.",
    going_back: "मागे जात आहोत.",
    showing_help: "तुम्ही हे बोलू शकता.",
    clarify: "मला समजले नाही. कृपया पुन्हा सांगा.",
    exercise_paused: "व्यायाम थांबवला आहे.",
    exercise_resumed: "व्यायाम पुढे सुरू करत आहोत.",
    exercise_repeating: "सूचना पुन्हा सांगत आहोत.",
    exercise_stopped: "व्यायाम बंद केला आहे.",
    select_exercise_first: "कृपया आधी एक व्यायाम निवडा.",
    exercise_not_found: "तो व्यायाम सापडला नाही.",
    confirm_start: "तुम्हाला हा व्यायाम सुरू करायचा आहे का?",
    ask_which_exercise: "तुम्हाला कोणता व्यायाम करायचा आहे?",
    ask_which_group_activity: "तुम्हाला कोणत्या हालचालीचा गट हवा आहे?",
    ask_activity_duration: "तुम्ही किती मिनिटे केले?",
    conversation_ended: "संभाषण संपले.",
  },
  gu: {
    opening_home: "હોમ પેજ પર પાછા જઈ રહ્યા છીએ.",
    opening_exercise: "કસરત સાથી ખોલી રહ્યા છીએ.",
    opening_learn: "શીખો વિભાગ ખોલી રહ્યા છીએ.",
    opening_groups: "તમારા જૂથો ખોલી રહ્યા છીએ.",
    opening_plant: "આ રહ્યો તમારો છોડ.",
    opening_settings: "ભાષા સેટિંગ્સ ખોલી રહ્યા છીએ.",
    going_back: "પાછા જઈ રહ્યા છીએ.",
    showing_help: "તમે આ વાતો કહી શકો છો.",
    clarify: "મને સમજાયું નહીં. કૃપા કરીને ફરીથી કહો.",
    exercise_paused: "કસરત રોકી દીધી છે.",
    exercise_resumed: "કસરત ચાલુ રાખી રહ્યા છીએ.",
    exercise_repeating: "સૂચના ફરીથી કહી રહ્યા છીએ.",
    exercise_stopped: "કસરત બંધ કરી દીધી છે.",
    select_exercise_first: "કૃપા કરીને પહેલા કસરત પસંદ કરો.",
    exercise_not_found: "તે કસરત મળી નહીં.",
    confirm_start: "શું તમે આ કસરત શરૂ કરવા માંગો છો?",
    ask_which_exercise: "તમને કઈ કસરત કરવી છે?",
    ask_which_group_activity: "તમે કઈ પ્રવૃત્તિનું જૂથ શોધો છો?",
    ask_activity_duration: "તમે કેટલી મિનિટ કરી?",
    conversation_ended: "વાતચીત પૂર્ણ થઈ.",
  },
  ml: {
    opening_home: "ഹോം പേജിലേക്ക് തിരികെ പോകുന്നു.",
    opening_exercise: "വ്യായാമ കൂട്ടാളി തുറക്കുന്നു.",
    opening_learn: "പഠിക്കുക വിഭാഗം തുറക്കുന്നു.",
    opening_groups: "നിങ്ങളുടെ കൂട്ടായ്മകൾ തുറക്കുന്നു.",
    opening_plant: "ഇതാ നിങ്ങളുടെ ചെടി.",
    opening_settings: "ഭാഷാ ക്രമീകരണങ്ങൾ തുറക്കുന്നു.",
    going_back: "പിന്നോട്ട് പോകുന്നു.",
    showing_help: "നിങ്ങൾക്ക് ഇവ പറയാം.",
    clarify: "എനിക്ക് മനസ്സിലായില്ല. ദയവായി വീണ്ടും പറയൂ.",
    exercise_paused: "വ്യായാമം നിർത്തിവച്ചു.",
    exercise_resumed: "വ്യായാമം തുടരുന്നു.",
    exercise_repeating: "നിർദ്ദേശം വീണ്ടും പറയുന്നു.",
    exercise_stopped: "വ്യായാമം അവസാനിപ്പിച്ചു.",
    select_exercise_first: "ദയവായി ആദ്യം ഒരു വ്യായാമം തിരഞ്ഞെടുക്കുക.",
    exercise_not_found: "ആ വ്യായാമം കണ്ടെത്താനായില്ല.",
    confirm_start: "ഈ വ്യായാമം തുടങ്ങണോ?",
    ask_which_exercise: "ഏത് വ്യായാമമാണ് നിങ്ങൾക്ക് വേണ്ടത്?",
    ask_which_group_activity: "ഏത് പ്രവർത്തന കൂട്ടായ്മയാണ് നിങ്ങൾ തിരയുന്നത്?",
    ask_activity_duration: "എത്ര മിനിറ്റ് ചെയ്തു?",
    conversation_ended: "സംഭാഷണം അവസാനിച്ചു.",
  },
  pa: {
    opening_home: "ਹੋਮ ਪੇਜ 'ਤੇ ਵਾਪਸ ਜਾ ਰਹੇ ਹਾਂ।",
    opening_exercise: "ਕਸਰਤ ਸਾਥੀ ਖੋਲ੍ਹ ਰਹੇ ਹਾਂ।",
    opening_learn: "ਸਿੱਖੋ ਭਾਗ ਖੋਲ੍ਹ ਰਹੇ ਹਾਂ।",
    opening_groups: "ਤੁਹਾਡੇ ਸਮੂਹ ਖੋਲ੍ਹ ਰਹੇ ਹਾਂ।",
    opening_plant: "ਇਹ ਰਿਹਾ ਤੁਹਾਡਾ ਪੌਦਾ।",
    opening_settings: "ਭਾਸ਼ਾ ਸੈਟਿੰਗਾਂ ਖੋਲ੍ਹ ਰਹੇ ਹਾਂ।",
    going_back: "ਪਿੱਛੇ ਜਾ ਰਹੇ ਹਾਂ।",
    showing_help: "ਤੁਸੀਂ ਇਹ ਕਹਿ ਸਕਦੇ ਹੋ।",
    clarify: "ਮੈਨੂੰ ਸਮਝ ਨਹੀਂ ਆਇਆ। ਕਿਰਪਾ ਕਰਕੇ ਦੁਬਾਰਾ ਦੱਸੋ।",
    exercise_paused: "ਕਸਰਤ ਰੋਕ ਦਿੱਤੀ ਹੈ।",
    exercise_resumed: "ਕਸਰਤ ਜਾਰੀ ਰੱਖ ਰਹੇ ਹਾਂ।",
    exercise_repeating: "ਹਦਾਇਤ ਦੁਬਾਰਾ ਦੱਸ ਰਹੇ ਹਾਂ।",
    exercise_stopped: "ਕਸਰਤ ਬੰਦ ਕਰ ਦਿੱਤੀ ਹੈ।",
    select_exercise_first: "ਕਿਰਪਾ ਕਰਕੇ ਪਹਿਲਾਂ ਕੋਈ ਕਸਰਤ ਚੁਣੋ।",
    exercise_not_found: "ਉਹ ਕਸਰਤ ਨਹੀਂ ਮਿਲੀ।",
    confirm_start: "ਕੀ ਤੁਸੀਂ ਇਹ ਕਸਰਤ ਸ਼ੁਰੂ ਕਰਨਾ ਚਾਹੁੰਦੇ ਹੋ?",
    ask_which_exercise: "ਤੁਸੀਂ ਕਿਹੜੀ ਕਸਰਤ ਕਰਨੀ ਚਾਹੁੰਦੇ ਹੋ?",
    ask_which_group_activity: "ਤੁਸੀਂ ਕਿਸ ਗਤੀਵਿਧੀ ਦਾ ਸਮੂਹ ਲੱਭ ਰਹੇ ਹੋ?",
    ask_activity_duration: "ਤੁਸੀਂ ਕਿੰਨੇ ਮਿੰਟ ਕੀਤੀ?",
    conversation_ended: "ਗੱਲਬਾਤ ਸਮਾਪਤ ਹੋਈ।",
  },
  or: {
    opening_home: "ହୋମ ପୃଷ୍ଠାକୁ ଫେରୁଛୁ।",
    opening_exercise: "ବ୍ୟାୟାମ ସାଥୀ ଖୋଲୁଛୁ।",
    opening_learn: "ଶିଖନ୍ତୁ ବିଭାଗ ଖୋଲୁଛୁ।",
    opening_groups: "ଆପଣଙ୍କ ଦଳଗୁଡ଼ିକୁ ଖୋଲୁଛୁ।",
    opening_plant: "ଏହି ଆପଣଙ୍କ ଗଛ।",
    opening_settings: "ଭାଷା ସେଟିଂସ ଖୋଲୁଛୁ।",
    going_back: "ପଛକୁ ଫେରୁଛୁ।",
    showing_help: "ଆପଣ ଏଗୁଡ଼ିକ କହିପାରିବେ।",
    clarify: "ମୁଁ ବୁଝିପାରିଲି ନାହିଁ। ଦୟାକରି ପୁଣି କୁହନ୍ତୁ।",
    exercise_paused: "ବ୍ୟାୟାମ ଅଟକାଯାଇଛି।",
    exercise_resumed: "ବ୍ୟାୟାମ ଜାରି ରଖୁଛୁ।",
    exercise_repeating: "ନିର୍ଦ୍ଦେଶ ପୁଣି କହୁଛୁ।",
    exercise_stopped: "ବ୍ୟାୟାମ ବନ୍ଦ କରାଗଲା।",
    select_exercise_first: "ଦୟାକରି ପ୍ରଥମେ ଏକ ବ୍ୟାୟାମ ବାଛନ୍ତୁ।",
    exercise_not_found: "ସେହି ବ୍ୟାୟାମ ମିଳିଲା ନାହିଁ।",
    confirm_start: "ଆପଣ ଏହି ବ୍ୟାୟାମ ଆରମ୍ଭ କରିବାକୁ ଚାହୁଁଛନ୍ତି କି?",
    ask_which_exercise: "ଆପଣ କେଉଁ ବ୍ୟାୟାମ କରିବାକୁ ଚାହୁଁଛନ୍ତି?",
    ask_which_group_activity: "ଆପଣ କେଉଁ କାମର ଦଳ ଖୋଜୁଛନ୍ତି?",
    ask_activity_duration: "କେତେ ମିନିଟ କଲେ?",
    conversation_ended: "ଆଲୋଚନା ଶେଷ ହେଲା।",
  },
};

export function buildNavigationAckText(lang: Lang, ack: AckKey): string {
  return NAV_ACK_TEXT[lang]?.[ack] ?? "";
}

/** Stable cache/deduplication key for identical structured speak payloads. */
export function confirmationKey(request: SpeakPayload): string {
  if (request.type === "navigation_ack") {
    return JSON.stringify({ type: request.type, lang: request.lang, ack: request.ack });
  }
  return JSON.stringify({
    type: request.type,
    lang: request.lang,
    entries: request.entries.map((e) => [e.activity, e.day, e.minutes]),
  });
}
