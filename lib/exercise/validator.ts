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
const LATIN_RE = /[A-Za-z]/;

function countLeftRight(text: string, lang: Lang): { left: number; right: number } {
  if (lang === "en") {
    return {
      left: (text.match(/\bleft\b/gi) ?? []).length,
      right: (text.match(/\bright\b/gi) ?? []).length,
    };
  }
  if (lang === "hi") {
    return {
      left: (text.match(/बाएँ|बाएं|बायाँ|बाया|बाईं|बाए/g) ?? []).length,
      right: (text.match(/दाएँ|दाएं|दायाँ|दाया|दाईं|दाहिने|दाहिना/g) ?? []).length,
    };
  }
  if (lang === "kn") {
    return {
      left: (text.match(/ಎಡ/g) ?? []).length,
      right: (text.match(/ಬಲ/g) ?? []).length,
    };
  }
  // Draft Bengali left/right direction terms — verify with native speaker and yoga teacher.
  return {
    left: (text.match(/বাম|বাঁ/g) ?? []).length,
    right: (text.match(/ডান/g) ?? []).length,
  };
}

function hasExpectedScript(text: string, lang: Lang): boolean {
  if (lang === "hi") return DEVANAGARI_RE.test(text);
  if (lang === "kn") return KANNADA_RE.test(text);
  if (lang === "bn") return BENGALI_RE.test(text);
  return LATIN_RE.test(text);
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
