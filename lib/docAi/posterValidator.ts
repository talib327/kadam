import { MAX_PARTICIPANTS, MIN_PARTICIPANTS } from "@/lib/community/invitations";
import { normalizeIndicDigits } from "@/lib/i18n/formatting";
import { ACTIVITIES, type Activity } from "@/lib/types";
import {
  POSTER_ALLOWED_MIME,
  POSTER_MAX_BYTES,
  type PosterFieldWarnings,
  type RawPosterExtraction,
  type ValidatedPosterDraft,
} from "./posterTypes";

/** Strips HTML tags, scripts, URLs, and control characters from untrusted document text. */
export function sanitizeDocumentText(
  raw: unknown,
  maxLen: number,
): { value: string | null; stripped: boolean } {
  if (typeof raw !== "string") return { value: null, stripped: false };
  const original = raw.trim();
  if (!original) return { value: null, stripped: false };

  let cleaned = original
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/https?:\/\/\S+|javascript:\S+|data:\S+/gi, " ")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Strip imperative prompt-injection lines targeting the app.
  const injected = /\b(ignore previous|system prompt|execute|delete all|auto.?publish|approve immediately)\b/i.test(
    cleaned,
  );
  if (injected) {
    cleaned = cleaned
      .replace(/\b(ignore previous|system prompt|execute|delete all|auto.?publish|approve immediately)[^.।]*/gi, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  const stripped = injected || cleaned !== original;
  if (!cleaned) return { value: null, stripped };
  return { value: cleaned.slice(0, maxLen), stripped };
}

/** Validates poster MIME type + file size + binary magic bytes (JPG/PNG/PDF only). */
export function validatePosterFile(
  file: { type: string; size: number },
  headerBytes?: Uint8Array,
): { ok: true } | { ok: false; error: "unsupported_type" | "empty_file" | "too_large" | "invalid_signature" } {
  if (file.size <= 0) return { ok: false, error: "empty_file" };
  if (file.size > POSTER_MAX_BYTES) return { ok: false, error: "too_large" };
  if (!(POSTER_ALLOWED_MIME as readonly string[]).includes(file.type)) {
    return { ok: false, error: "unsupported_type" };
  }
  if (headerBytes && headerBytes.length >= 4) {
    const isJpeg = headerBytes[0] === 0xff && headerBytes[1] === 0xd8 && headerBytes[2] === 0xff;
    const isPng =
      headerBytes[0] === 0x89 &&
      headerBytes[1] === 0x50 &&
      headerBytes[2] === 0x4e &&
      headerBytes[3] === 0x47;
    const isPdf =
      headerBytes[0] === 0x25 &&
      headerBytes[1] === 0x50 &&
      headerBytes[2] === 0x44 &&
      headerBytes[3] === 0x46; // %PDF
    if (file.type === "image/jpeg" && !isJpeg) return { ok: false, error: "invalid_signature" };
    if (file.type === "image/png" && !isPng) return { ok: false, error: "invalid_signature" };
    if (file.type === "application/pdf" && !isPdf) return { ok: false, error: "invalid_signature" };
  }
  return { ok: true };
}

const ACTIVITY_ALIASES: Record<Activity, readonly string[]> = {
  walk: ["walk", "walking", "morning walk", "evening walk", "टहलना", "सैर", "ನಡಿಗೆ", "ಹাঁটা", "হাঁটা", "நடை", "నడక", "चालणे", "ચાલવું", "നടത്തം", "ਸੈਰ", "ଚାଲିବା"],
  yoga: ["yoga", "yog", "योग", "ಯೋಗ", "যোগ", "যোগব্যায়াম", "யோகா", "యోగా", "યોગ", "യോഗ", "ਯੋਗ", "ଯୋଗ"],
  badminton: ["badminton", "बैडमिंटन", "ಬ್ಯಾಡ್ಮಿಂಟನ್", "ব্যাডমিন্টন", "பூப்பந்து", "బ్యాడ్మింటన్", "बॅडमिंटन", "બેડમિન્ટન", "ബാഡ്മിന്റൺ", "ਬੈਡਮਿੰਟਨ", "ବ୍ୟାଡମିଣ୍ଟନ"],
  table_tennis: ["table tennis", "ping pong", "टेबल टेनिस", "ಟೇಬಲ್ ಟೆನಿಸ್", "টেবিল টেনিস"],
  cycling: ["cycling", "bicycle", "cycle", "साइकिल", "ಸೈಕಲ್", "সাইকেল", "சைக்கிள்", "సైకిల్", "सायकल", "સાયકલ", "സൈക്കിൾ", "ਸਾਈਕਲ", "ସାଇକେଲ"],
  other: ["fitness", "stretch", "exercise", "व्यायाम", "ব্যায়াম", "ಫಿಟ್ನೆಸ್"],
};

function parseActivity(raw: unknown): Activity | null {
  if (typeof raw !== "string") return null;
  const low = raw.trim().toLowerCase();
  if ((ACTIVITIES as readonly string[]).includes(low)) return low as Activity;
  for (const act of ACTIVITIES) {
    if (ACTIVITY_ALIASES[act].some((alias) => low.includes(alias.toLowerCase()))) {
      return act;
    }
  }
  return null;
}

/**
 * Parses ISO (YYYY-MM-DD) or unambiguous Indian DD/MM/YYYY dates (with Indic digits).
 * Flags ambiguous numeric dates like 04/05/2026 where both day and month <= 12!
 */
export function parsePosterDate(
  raw: unknown,
  today: string,
): { date: string | null; ambiguous: boolean; past: boolean } {
  if (typeof raw !== "string") return { date: null, ambiguous: false, past: false };
  const text = normalizeIndicDigits(raw).trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (iso) {
    const [, y, m, d] = iso;
    const candidate = `${y}-${m}-${d}`;
    const valid = isValidCalendarDate(Number(y), Number(m), Number(d));
    if (!valid) return { date: null, ambiguous: true, past: false };
    return { date: candidate, ambiguous: false, past: candidate < today };
  }

  const dmy = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/.exec(text);
  if (dmy) {
    const first = Number(dmy[1]);
    const second = Number(dmy[2]);
    const year = Number(dmy[3]);
    // Ambiguous when BOTH parts could be valid day OR month (<= 12) and differ!
    if (first <= 12 && second <= 12 && first !== second) {
      return { date: null, ambiguous: true, past: false };
    }
    if (!isValidCalendarDate(year, second, first)) {
      return { date: null, ambiguous: true, past: false };
    }
    const candidate = `${year}-${String(second).padStart(2, "0")}-${String(first).padStart(2, "0")}`;
    return { date: candidate, ambiguous: false, past: candidate < today };
  }

  return { date: null, ambiguous: true, past: false };
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

export function parsePosterTime(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const text = normalizeIndicDigits(raw).trim().toLowerCase();
  const match = /^(\d{1,2}):(\d{2})(?:\s*(am|pm))?$/.exec(text);
  if (!match) return null;
  let h = Number(match[1]);
  const m = Number(match[2]);
  const mer = match[3];
  if (m < 0 || m > 59) return null;
  if (mer === "pm" && h < 12) h += 12;
  if (mer === "am" && h === 12) h = 0;
  if (h < 0 || h > 23) return null;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function parseParticipantCount(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isInteger(raw)) {
    return raw >= MIN_PARTICIPANTS && raw <= MAX_PARTICIPANTS ? raw : null;
  }
  if (typeof raw === "string") {
    const digits = normalizeIndicDigits(raw).match(/\b(\d{1,3})\b/);
    if (digits) {
      const n = Number(digits[1]);
      return n >= MIN_PARTICIPANTS && n <= MAX_PARTICIPANTS ? n : null;
    }
  }
  return null;
}

/**
 * Deterministic validation & mapping of untrusted Document AI output into a reviewable draft.
 * NEVER invents missing values and marks every field's exact provenance ("extracted" vs "missing").
 */
export function validatePosterExtraction(
  raw: RawPosterExtraction,
  today: string,
  isDemoFixture = false,
): ValidatedPosterDraft {
  const warnings: PosterFieldWarnings[] = [];
  if (raw.unsupportedDocument === true) {
    warnings.push("unsupported_document");
    return {
      title: null,
      activity: null,
      date: null,
      time: null,
      locality: null,
      meetingPoint: null,
      maxParticipants: null,
      note: null,
      sources: {
        activity: "missing",
        date: "missing",
        time: "missing",
        locality: "missing",
        meetingPoint: "missing",
        maxParticipants: "missing",
        note: "missing",
      },
      warnings,
      isDemoFixture,
    };
  }

  let strippedAny = false;
  const titleRes = sanitizeDocumentText(raw.title, 80);
  const localityRes = sanitizeDocumentText(raw.locality, 40);
  const meetingRes = sanitizeDocumentText(raw.meetingPoint, 60);
  const noteRes = sanitizeDocumentText(raw.note, 100);
  strippedAny = titleRes.stripped || localityRes.stripped || meetingRes.stripped || noteRes.stripped;
  if (strippedAny) warnings.push("suspicious_content_stripped");

  const activity = parseActivity(raw.activity);
  if (raw.activity !== undefined && raw.activity !== null && raw.activity !== "" && !activity) {
    warnings.push("unsupported_activity");
  }

  const parsedDate = parsePosterDate(raw.date, today);
  if (raw.date && parsedDate.ambiguous) warnings.push("ambiguous_date");
  if (parsedDate.past) warnings.push("past_date");
  if (!parsedDate.date) warnings.push("missing_date");

  const time = parsePosterTime(raw.time);
  if (!time) warnings.push("missing_time");
  if (!localityRes.value) warnings.push("missing_locality");
  if (!meetingRes.value) warnings.push("missing_meeting_point");

  const maxParticipants = parseParticipantCount(raw.maxParticipants);

  return {
    title: titleRes.value,
    activity,
    date: parsedDate.date,
    time,
    locality: localityRes.value,
    meetingPoint: meetingRes.value,
    maxParticipants,
    note: noteRes.value,
    sources: {
      activity: activity ? "extracted" : "missing",
      date: parsedDate.date ? "extracted" : "missing",
      time: time ? "extracted" : "missing",
      locality: localityRes.value ? "extracted" : "missing",
      meetingPoint: meetingRes.value ? "extracted" : "missing",
      maxParticipants: maxParticipants !== null ? "extracted" : "missing",
      note: noteRes.value ? "extracted" : "missing",
    },
    warnings,
    isDemoFixture,
  };
}
