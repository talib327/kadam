import { REQUIRED_NARRATION_MANIFEST_LANGS } from "@/lib/i18n/capabilities";
import type { Lang } from "@/lib/types";
import type { BulbulVoiceSettings, GuideTone } from "./guideTypes";
import { containsEmotionTag, isValidGuideTone, toneToBulbulSettings } from "./tone";
import { validateGuideScript } from "./validator";
import { buildExerciseAudioPath, isSafeAudioSegment } from "./narration";

export const GUIDE_TTS_MODEL = "bulbul:v4-flash" as const;

export type ManifestLineInput = {
  lineId: string;
  tone: string;
  /** Keep optional for languages whose narration assets are not yet required (e.g. bn). */
  text: Partial<Record<Lang, string>>;
};

export type ApprovedExerciseScriptInput = {
  exerciseId: string;
  reviewStatus: "demo" | "approved";
  approvedBy?: {
    yogaTeacher?: string;
    hiReviewer?: string;
    knReviewer?: string;
    approvedAt?: string;
  };
  /** Approved English source lines (one per lineId, same order). */
  englishSourceLines: string[];
  lines: ManifestLineInput[];
};

export type NarrationManifestEntry = {
  exerciseId: string;
  lineId: string;
  lang: Lang;
  text: string;
  tone: GuideTone;
  model: typeof GUIDE_TTS_MODEL;
  settings: BulbulVoiceSettings;
  outputPath: string;
};

export type ManifestBuildResult =
  | { ok: true; entries: NarrationManifestEntry[] }
  | { ok: false; errors: string[] };

const REQUIRED_LANGS = REQUIRED_NARRATION_MANIFEST_LANGS;

/**
 * Dry-run manifest builder & validator for future offline Bulbul v4-flash audio generation.
 * - Rejects demo / unapproved content strictly.
 * - Rejects missing languages, mismatched line counts, swapped left/right directions,
 *   emotion/SSML tags in spoken text, invalid tones, and unsafe output paths.
 * - NEVER executes any API call and NEVER writes production audio files.
 * - Does NOT replace human yoga-teacher or native-speaker review.
 */
export function buildNarrationManifest(
  input: ApprovedExerciseScriptInput,
): ManifestBuildResult {
  const errors: string[] = [];

  if (input.reviewStatus !== "approved") {
    errors.push("Content reviewStatus must be 'approved' before generating a narration manifest.");
  }
  if (!isSafeAudioSegment(input.exerciseId)) {
    errors.push(`Unsafe exerciseId "${input.exerciseId}".`);
  }
  if (!input.lines.length) {
    errors.push("At least one narration line is required.");
  }
  if (input.englishSourceLines.length !== input.lines.length) {
    errors.push("englishSourceLines length must match lines length.");
  }

  for (const line of input.lines) {
    if (!isSafeAudioSegment(line.lineId)) {
      errors.push(`Unsafe lineId "${line.lineId}".`);
    }
    if (!isValidGuideTone(line.tone)) {
      errors.push(`Invalid tone "${line.tone}" on line "${line.lineId}".`);
    }
    for (const lang of REQUIRED_LANGS) {
      const text = line.text?.[lang];
      if (typeof text !== "string" || !text.trim()) {
        errors.push(`Missing ${lang} text on line "${line.lineId}".`);
      } else if (containsEmotionTag(text)) {
        errors.push(`Forbidden emotion/SSML tag in ${lang} text on line "${line.lineId}".`);
      }
    }
  }

  if (errors.length === 0) {
    for (const lang of REQUIRED_LANGS) {
      const candidate = input.lines.map((line) => ({
        tone: line.tone,
        text: line.text[lang] ?? "",
      }));
      const res = validateGuideScript(input.englishSourceLines, candidate, lang);
      if (!res.valid) {
        for (const issue of res.issues) {
          errors.push(`[${lang}] ${issue.code}: ${issue.message}`);
        }
      }
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const entries: NarrationManifestEntry[] = [];
  for (const line of input.lines) {
    const tone = line.tone as GuideTone;
    const settings = toneToBulbulSettings(tone);
    for (const lang of REQUIRED_LANGS) {
      const audioPath = buildExerciseAudioPath(input.exerciseId, lang, line.lineId);
      if (!audioPath) {
        return { ok: false, errors: [`Unsafe output path for ${input.exerciseId}/${lang}/${line.lineId}.`] };
      }
      entries.push({
        exerciseId: input.exerciseId,
        lineId: line.lineId,
        lang,
        text: (line.text[lang] ?? "").trim(),
        tone,
        model: GUIDE_TTS_MODEL,
        settings,
        outputPath: `public${audioPath}`,
      });
    }
  }

  return { ok: true, entries };
}
