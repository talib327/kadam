import { LANGUAGE_CAPABILITIES, getMayuraTargetFor, isMayuraPairSupported } from "@/lib/i18n/capabilities";
import { isSupportedLang } from "@/lib/i18n/languages";
import type { Lang } from "@/lib/types";
import { ANNOUNCEMENT_MAX_CHARS, type CreateAnnouncementInput } from "./types";

const GROUP_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$/;
const DEVANAGARI_RE = /[\u0900-\u097F]/;
const KANNADA_RE = /[\u0C80-\u0CFF]/;
const BENGALI_RE = /[\u0980-\u09FF]/;
const TAMIL_RE = /[\u0B80-\u0BFF]/;
const TELUGU_RE = /[\u0C00-\u0C7F]/;
const GUJARATI_RE = /[\u0A80-\u0AFF]/;
const MALAYALAM_RE = /[\u0D00-\u0D7F]/;
const GURMUKHI_RE = /[\u0A00-\u0A7F]/;
const ODIA_RE = /[\u0B00-\u0B7F]/;
const DIGIT_RE = /\d+/g;

export function isSupportedAnnouncementLang(value: unknown): value is Lang {
  return isSupportedLang(value) && LANGUAGE_CAPABILITIES[value].announcementSource;
}

export function isValidGroupId(value: unknown): value is string {
  return typeof value === "string" && GROUP_ID_RE.test(value.trim());
}

/**
 * Returns the paired target language for the approved Phase 3A directions:
 * - Hindi -> Kannada
 * - Kannada -> Hindi
 * English announcement translation is intentionally out of scope unless approved.
 */
export function targetLanguageFor(sourceLanguage: Lang): Lang | null {
  return getMayuraTargetFor(sourceLanguage);
}

export function isSupportedTranslationDirection(source: Lang, target: Lang): boolean {
  return isMayuraPairSupported(source, target);
}

export type ValidationError =
  | "invalid_group"
  | "invalid_language"
  | "empty_text"
  | "too_long";

export function validateAnnouncementInput(
  input: CreateAnnouncementInput,
): { ok: true; text: string; groupId: string; sourceLanguage: Lang } | { ok: false; error: ValidationError } {
  if (!isValidGroupId(input.groupId)) {
    return { ok: false, error: "invalid_group" };
  }
  if (!isSupportedAnnouncementLang(input.sourceLanguage)) {
    return { ok: false, error: "invalid_language" };
  }
  if (typeof input.originalText !== "string") {
    return { ok: false, error: "empty_text" };
  }
  const trimmed = input.originalText.trim();
  if (!trimmed) {
    return { ok: false, error: "empty_text" };
  }
  if (trimmed.length > ANNOUNCEMENT_MAX_CHARS) {
    return { ok: false, error: "too_long" };
  }
  return {
    ok: true,
    groupId: input.groupId.trim(),
    sourceLanguage: input.sourceLanguage,
    text: trimmed,
  };
}

/**
 * Basic structural sanity check for translated announcement output.
 * Does NOT guarantee linguistic accuracy — original text remains authoritative.
 * - Rejects empty/non-string or excessively expanded outputs.
 * - Checks expected target script characters (Devanagari for hi, Kannada for kn).
 * - Checks that international numeric sequences (e.g. meeting times like "6", "30") are preserved.
 */
export function validateTranslatedOutput(
  originalText: string,
  translatedText: unknown,
  targetLanguage: Lang,
): { ok: true; text: string } | { ok: false } {
  if (typeof translatedText !== "string") return { ok: false };
  const cleaned = translatedText.trim();
  if (!cleaned) return { ok: false };
  if (cleaned.length > Math.max(ANNOUNCEMENT_MAX_CHARS * 2, originalText.length * 3)) {
    return { ok: false };
  }
  if ((targetLanguage === "hi" || targetLanguage === "mr") && !DEVANAGARI_RE.test(cleaned)) return { ok: false };
  if (targetLanguage === "kn" && !KANNADA_RE.test(cleaned)) return { ok: false };
  if (targetLanguage === "bn" && !BENGALI_RE.test(cleaned)) return { ok: false };
  if (targetLanguage === "ta" && !TAMIL_RE.test(cleaned)) return { ok: false };
  if (targetLanguage === "te" && !TELUGU_RE.test(cleaned)) return { ok: false };
  if (targetLanguage === "gu" && !GUJARATI_RE.test(cleaned)) return { ok: false };
  if (targetLanguage === "ml" && !MALAYALAM_RE.test(cleaned)) return { ok: false };
  if (targetLanguage === "pa" && !GURMUKHI_RE.test(cleaned)) return { ok: false };
  if (targetLanguage === "or" && !ODIA_RE.test(cleaned)) return { ok: false };

  const sourceNumbers = (originalText.match(DIGIT_RE) ?? []).sort();
  if (sourceNumbers.length > 0) {
    const targetNumbers = (cleaned.match(DIGIT_RE) ?? []).sort();
    if (
      sourceNumbers.length !== targetNumbers.length ||
      sourceNumbers.some((n, idx) => n !== targetNumbers[idx])
    ) {
      return { ok: false };
    }
  }
  return { ok: true, text: cleaned };
}
