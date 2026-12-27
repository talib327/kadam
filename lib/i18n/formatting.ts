import { getBrowserLocale, type Lang } from "./languages";

const BENGALI_DIGITS = "০১২৩৪৫৬৭৮৯";
const DEVANAGARI_DIGITS = "०१२३४५६७८९";
const KANNADA_DIGITS = "೦೧೨೩೪೫೬೭೮೯";

/**
 * Normalizes Bengali, Devanagari, and Kannada digits to ASCII 0–9 for validation/parsing.
 * Does NOT mutate stored values and leaves non-digit characters untouched.
 */
export function normalizeIndicDigits(input: string): string {
  let out = "";
  for (const ch of input) {
    const bn = BENGALI_DIGITS.indexOf(ch);
    if (bn >= 0) {
      out += String(bn);
      continue;
    }
    const hi = DEVANAGARI_DIGITS.indexOf(ch);
    if (hi >= 0) {
      out += String(hi);
      continue;
    }
    const kn = KANNADA_DIGITS.indexOf(ch);
    if (kn >= 0) {
      out += String(kn);
      continue;
    }
    out += ch;
  }
  return out;
}

/** Formats a numeric value using the language's native Intl numbering system (e.g. Bengali digits for bn). */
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
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString(getBrowserLocale(lang), {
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
  const raw = `${mins}:${String(secs).padStart(2, "0")}`;
  if (lang === "bn") {
    return raw.replace(/\d/g, (d) => BENGALI_DIGITS[Number(d)]);
  }
  return raw;
}
