import { getBrowserLocale, type Lang } from "./languages";
import { odiaMonths, odiaWeekdays, odiaWeekdaysFull } from "@/messages/odiaCalendar";
import { todayInIndia } from "../streak";

const INDIC_DIGIT_SETS = [
  "০১২৩৪৫৬৭৮৯", // Bengali
  "०१२३४५६७८९", // Devanagari (Hindi, Marathi)
  "૦૧૨૩૪૫૬૭૮૯", // Gujarati
  "೦೧೨೩೪೫೬೭೮೯", // Kannada
  "൦൧൨൩൪൫൬൭൮൯", // Malayalam
  "੦੧੨੩੪੫੬੭੮੯", // Gurmukhi (Punjabi)
  "୦୧୨୩୪୫୬୭୮୯", // Odia
  "௦௧௨௩௪௫௬௭௮௯", // Tamil
  "౦౧౨౩౪౫౬౭౮౯", // Telugu
] as const;

/**
 * Normalizes Bengali, Devanagari, Gujarati, Kannada, Malayalam, Gurmukhi, Odia, Tamil,
 * and Telugu digits to ASCII 0–9 for safe validation/parsing.
 * Does NOT mutate stored values and leaves non-digit characters untouched.
 */
export function normalizeIndicDigits(input: string): string {
  let out = "";
  for (const ch of input) {
    let replaced = false;
    for (const set of INDIC_DIGIT_SETS) {
      const idx = set.indexOf(ch);
      if (idx >= 0) {
        out += String(idx);
        replaced = true;
        break;
      }
    }
    if (!replaced) out += ch;
  }
  return out;
}

export function parseDurationMinutes(input: string): number | null {
  const digits = normalizeIndicDigits(input.trim());
  if (!/^[0-9]+$/.test(digits)) return null;
  const minutes = Number(digits);
  return minutes >= 1 && minutes <= 180 ? minutes : null;
}

/** Formats a numeric value using the language's native Intl numbering system. */
export function formatNumber(value: number, lang: Lang): string {
  return new Intl.NumberFormat(getBrowserLocale(lang), { useGrouping: false }).format(value);
}

/**
 * Formats a machine-readable YYYY-MM-DD date string using UTC so calendar dates never shift.
 */
export function formatDate(
  isoDate: string,
  lang: Lang,
  options: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" },
): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (lang === "or" && !Intl.DateTimeFormat.supportedLocalesOf("or-IN").length) {
    const weekday = (date.getUTCDay() + 6) % 7;
    const names = options.weekday === "long" ? odiaWeekdaysFull : odiaWeekdays;
    const parts = [];
    if (options.day) parts.push(formatNumber(date.getUTCDate(), lang));
    if (options.month) parts.push(odiaMonths[date.getUTCMonth()]);
    if (options.year) parts.push(formatNumber(date.getUTCFullYear(), lang));
    return [options.weekday && names[weekday], parts.join(" ")].filter(Boolean).join(", ");
  }
  return date.toLocaleDateString(getBrowserLocale(lang), {
    ...options,
    timeZone: "UTC",
  });
}

/** Formats an epoch timestamp as a local clock time in Indian Standard Time (Asia/Kolkata). */
export function formatTimeIST(epochMs: number, lang: Lang): string {
  return new Date(epochMs).toLocaleTimeString(getBrowserLocale(lang), {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

/** Formats an ISO timestamp for announcements in Indian Standard Time (Asia/Kolkata). */
export function formatDateTimeIST(iso: string, lang: Lang): string {
  try {
    if (lang === "or" && !Intl.DateTimeFormat.supportedLocalesOf("or-IN").length) {
      const date = new Date(iso);
      const day = formatDate(todayInIndia(date), lang, { day: "numeric", month: "short" });
      return `${day}, ${formatTimeIST(date.getTime(), lang)}`;
    }
    return new Date(iso).toLocaleString(getBrowserLocale(lang), {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Kolkata",
    });
  } catch {
    return iso;
  }
}

/** Formats mm:ss timer output, preserving ASCII internally while localizing display digits. */
export function formatDurationMMSS(ms: number, lang: Lang): string {
  const safeMs = Math.max(0, ms);
  const mins = Math.floor(safeMs / 60000);
  const secs = Math.floor(safeMs / 1000) % 60;
  const digit = (n: number) => formatNumber(n, lang);
  const paddedSecs = secs < 10 ? `${digit(0)}${digit(secs)}` : digit(secs);
  return `${digit(mins)}:${paddedSecs}`;
}
