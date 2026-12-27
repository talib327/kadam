import type { Lang } from "@/lib/types";
import { containsEmotionTag, isValidGuideTone } from "./tone";

export type ScriptLineInput = {
  tone: string;
  text: string;
};

export type ValidationIssue = {
  code:
    | "LINE_COUNT_MISMATCH"
    | "INVALID_TONE"
    | "EMPTY_TEXT"
    | "TAG_IN_TEXT"
    | "WRONG_SCRIPT"
    | "DIRECTION_MISMATCH"
    | "ENGLISH_WORD_CHANGED";
  lineIndex?: number;
  message: string;
};

export type ValidationResult = {
  valid: boolean;
  issues: ValidationIssue[];
};

const DEVANAGARI_RE = /[\u0900-\u097F]/;
const KANNADA_RE = /[\u0C80-\u0CFF]/;
const BENGALI_RE = /[\u0980-\u09FF]/;
const TAMIL_RE = /[\u0B80-\u0BFF]/;
const TELUGU_RE = /[\u0C00-\u0C7F]/;
const GUJARATI_RE = /[\u0A80-\u0AFF]/;
const MALAYALAM_RE = /[\u0D00-\u0D7F]/;
const GURMUKHI_RE = /[\u0A00-\u0A7F]/;
const ODIA_RE = /[\u0B00-\u0B7F]/;
const LATIN_RE = /[A-Za-z]/;

function countLeftRight(text: string, lang: Lang): { left: number; right: number } {
  switch (lang) {
    case "en":
      return {
        left: (text.match(/\bleft\b/gi) ?? []).length,
        right: (text.match(/\bright\b/gi) ?? []).length,
      };
    case "hi":
      return {
        left: (text.match(/बाएँ|बाएं|बायाँ|बाया|बाईं|बाए/g) ?? []).length,
        right: (text.match(/दाएँ|दाएं|दायाँ|दाया|दाईं|दाहिने|दाहिना/g) ?? []).length,
      };
    case "kn":
      return {
        left: (text.match(/ಎಡ/g) ?? []).length,
        right: (text.match(/ಬಲ/g) ?? []).length,
      };
    case "bn":
      return {
        left: (text.match(/বাম|বাঁ/g) ?? []).length,
        right: (text.match(/ডান/g) ?? []).length,
      };
    // Draft left/right direction terms — verify with native speakers and yoga teacher.
    case "ta":
      return {
        left: (text.match(/இடது|இட/g) ?? []).length,
        right: (text.match(/வலது|வல/g) ?? []).length,
      };
    case "te":
      return {
        left: (text.match(/ఎడమ/g) ?? []).length,
        right: (text.match(/కుడి/g) ?? []).length,
      };
    case "mr":
      return {
        left: (text.match(/डावा|डावी|डाव्या|डावे/g) ?? []).length,
        right: (text.match(/उजवा|उजवी|उजव्या|उजवे/g) ?? []).length,
      };
    case "gu":
      return {
        left: (text.match(/ડાબો|ડાબી|ડાબા|ડાબે/g) ?? []).length,
        right: (text.match(/જમણો|જમણી|જમણા|જમણે/g) ?? []).length,
      };
    case "ml":
      return {
        left: (text.match(/ഇടതു|ഇടത്/g) ?? []).length,
        right: (text.match(/വലതു|വലത്/g) ?? []).length,
      };
    case "pa":
      return {
        left: (text.match(/ਖੱਬਾ|ਖੱਬੀ|ਖੱਬੇ/g) ?? []).length,
        right: (text.match(/ਸੱਜਾ|ਸੱਜੀ|ਸੱਜੇ/g) ?? []).length,
      };
    case "or":
      return {
        left: (text.match(/ବାମ|ବାଆଁ/g) ?? []).length,
        right: (text.match(/ଡାହାଣ|ଦକ୍ଷିଣ/g) ?? []).length,
      };
  }
}

function hasExpectedScript(text: string, lang: Lang): boolean {
  switch (lang) {
    case "hi":
    case "mr":
      return DEVANAGARI_RE.test(text);
    case "kn":
      return KANNADA_RE.test(text);
    case "bn":
      return BENGALI_RE.test(text);
    case "ta":
      return TAMIL_RE.test(text);
    case "te":
      return TELUGU_RE.test(text);
    case "gu":
      return GUJARATI_RE.test(text);
    case "ml":
      return MALAYALAM_RE.test(text);
    case "pa":
      return GURMUKHI_RE.test(text);
    case "or":
      return ODIA_RE.test(text);
    case "en":
      return LATIN_RE.test(text);
  }
}

/**
 * Automated pre-review validator from TAD §5.6:
 * - Same number of lines as the approved English source
 * - Allowed tone only (warm, calm, cheerful, serious)
 * - No emotion tags, brackets, or SSML inside spoken text
 * - Expected writing system (Devanagari for hi, Kannada for kn, Latin for en)
 * - Left/right counts preserved so mirrored drawings stay accurate
 * - For English output, words must match the approved input verbatim
 */
export function validateGuideScript(
  englishSourceLines: readonly string[],
  candidateLines: readonly ScriptLineInput[],
  lang: Lang,
): ValidationResult {
  const issues: ValidationIssue[] = [];

  if (candidateLines.length !== englishSourceLines.length) {
    issues.push({
      code: "LINE_COUNT_MISMATCH",
      message: `Expected ${englishSourceLines.length} lines, received ${candidateLines.length}.`,
    });
  }

  const count = Math.min(englishSourceLines.length, candidateLines.length);
  for (let i = 0; i < count; i++) {
    const source = englishSourceLines[i];
    const line = candidateLines[i];

    if (!isValidGuideTone(line.tone)) {
      issues.push({
        code: "INVALID_TONE",
        lineIndex: i,
        message: `Line ${i + 1} has invalid tone "${line.tone}".`,
      });
    }

    if (!line.text.trim()) {
      issues.push({
        code: "EMPTY_TEXT",
        lineIndex: i,
        message: `Line ${i + 1} text is empty.`,
      });
      continue;
    }

    if (containsEmotionTag(line.text)) {
      issues.push({
        code: "TAG_IN_TEXT",
        lineIndex: i,
        message: `Line ${i + 1} contains brackets or tags inside spoken text.`,
      });
    }

    if (!hasExpectedScript(line.text, lang)) {
      issues.push({
        code: "WRONG_SCRIPT",
        lineIndex: i,
        message: `Line ${i + 1} does not contain expected ${lang} script characters.`,
      });
    }

    const srcDir = countLeftRight(source, "en");
    const outDir = countLeftRight(line.text, lang);
    if (srcDir.left !== outDir.left || srcDir.right !== outDir.right) {
      issues.push({
        code: "DIRECTION_MISMATCH",
        lineIndex: i,
        message: `Line ${i + 1} left/right count changed (expected L:${srcDir.left}/R:${srcDir.right}, got L:${outDir.left}/R:${outDir.right}).`,
      });
    }

    if (lang === "en" && line.text.trim() !== source.trim()) {
      issues.push({
        code: "ENGLISH_WORD_CHANGED",
        lineIndex: i,
        message: `Line ${i + 1} English wording does not match the approved source line.`,
      });
    }
  }

  return { valid: issues.length === 0, issues };
}
