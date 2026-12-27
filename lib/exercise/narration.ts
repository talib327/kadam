import { isNarrationLangSupported } from "@/lib/i18n/capabilities";
import type { Lang } from "@/lib/types";
import type { ExerciseItem } from "./types";

export const EXERCISE_AUDIO_BASE = "/audio/exercises";
export const SAFETY_LINE_ID = "safety";
export const COMPLETION_LINE_ID = "completion";

const SAFE_SEGMENT_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/i;

export type NarrationLineKind = "safety" | "step" | "completion";

export type NarrationAsset = {
  exerciseId: string;
  lineId: string;
  kind: NarrationLineKind;
  lang: Lang;
  /** Predictable local-only static path under /public/audio/exercises/. */
  src: string;
  text: string;
  reviewStatus: "demo" | "approved";
  hasApprovedSafetyLine: boolean;
  /** True only when the exercise itself is professionally approved. */
  isApproved: boolean;
};

export function isSafeAudioSegment(value: string): boolean {
  if (!value || value.includes("..") || value.includes("/") || value.includes("\\")) return false;
  return SAFE_SEGMENT_RE.test(value);
}

export function isSupportedNarrationLang(value: string): value is Lang {
  return isNarrationLangSupported(value);
}

/**
 * Builds a strict local-only audio URL under /audio/exercises/<exerciseId>/<lang>/<lineId>.mp3.
 * Returns null if any segment could escape the directory or uses an unsupported language.
 */
export function buildExerciseAudioPath(
  exerciseId: string,
  lang: Lang,
  lineId: string,
): string | null {
  if (!isSafeAudioSegment(exerciseId) || !isSafeAudioSegment(lineId)) return null;
  if (!isSupportedNarrationLang(lang)) return null;
  return `${EXERCISE_AUDIO_BASE}/${exerciseId}/${lang}/${lineId}.mp3`;
}

/**
 * Resolves a single narration line strictly for the requested language.
 * NEVER falls back to another language silently and NEVER returns external URLs.
 */
export function resolveNarrationAsset(
  exercise: ExerciseItem,
  lineId: string,
  lang: Lang,
  options?: { safetyText?: Partial<Record<Lang, string>>; completionText?: Partial<Record<Lang, string>> },
): NarrationAsset | null {
  if (!isSupportedNarrationLang(lang)) return null;
  const isApproved = exercise.reviewStatus === "approved";
  const hasApprovedSafetyLine = isApproved && Boolean(options?.safetyText?.[lang]?.trim());

  if (lineId === SAFETY_LINE_ID) {
    const src = buildExerciseAudioPath(exercise.id, lang, SAFETY_LINE_ID);
    if (!src) return null;
    return {
      exerciseId: exercise.id,
      lineId: SAFETY_LINE_ID,
      kind: "safety",
      lang,
      src,
      text: options?.safetyText?.[lang] ?? "",
      reviewStatus: exercise.reviewStatus,
      hasApprovedSafetyLine,
      isApproved,
    };
  }

  if (lineId === COMPLETION_LINE_ID) {
    const src = buildExerciseAudioPath(exercise.id, lang, COMPLETION_LINE_ID);
    if (!src) return null;
    return {
      exerciseId: exercise.id,
      lineId: COMPLETION_LINE_ID,
      kind: "completion",
      lang,
      src,
      text: options?.completionText?.[lang] ?? "",
      reviewStatus: exercise.reviewStatus,
      hasApprovedSafetyLine,
      isApproved,
    };
  }

  const step = exercise.steps.find((s) => s.id === lineId);
  if (!step) return null;
  const src = buildExerciseAudioPath(exercise.id, lang, step.id);
  if (!src) return null;

  return {
    exerciseId: exercise.id,
    lineId: step.id,
    kind: "step",
    lang,
    src,
    text: step.instruction[lang],
    reviewStatus: exercise.reviewStatus,
    hasApprovedSafetyLine,
    isApproved,
  };
}

/**
 * Resolves the ordered narration queue for starting an exercise from step 0.
 * Approved exercises with an approved safety line always play safety FIRST.
 */
export function resolveStartNarrationQueue(
  exercise: ExerciseItem,
  lang: Lang,
  safetyText?: Partial<Record<Lang, string>>,
): NarrationAsset[] {
  const queue: NarrationAsset[] = [];
  if (exercise.reviewStatus === "approved") {
    if (!safetyText?.[lang]?.trim()) return [];
    const safety = resolveNarrationAsset(exercise, SAFETY_LINE_ID, lang, { safetyText });
    if (!safety) return [];
    queue.push(safety);
  }
  const firstStep = exercise.steps[0];
  if (firstStep) {
    const stepAsset = resolveNarrationAsset(exercise, firstStep.id, lang, { safetyText });
    if (stepAsset) queue.push(stepAsset);
  }
  return queue.at(-1)?.kind === "step" ? queue : [];
}
