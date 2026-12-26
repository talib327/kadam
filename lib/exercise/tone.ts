import type { BulbulVoiceSettings, GuideTone } from "./guideTypes";

export const GUIDE_TONES: readonly GuideTone[] = ["warm", "calm", "cheerful", "serious"] as const;

/**
 * Starting Bulbul v4-flash settings mapped from tone metadata (TAD §5.6).
 * Emotion tags must NEVER be sent inside `text` because Bulbul reads tags aloud.
 */
export const TONE_TO_BULBUL: Record<GuideTone, BulbulVoiceSettings> = {
  warm: { pace: 0.9, pitch: 0.0, temperature: 0.6 },
  calm: { pace: 0.85, pitch: -0.05, temperature: 0.4 },
  cheerful: { pace: 1.0, pitch: 0.08, temperature: 0.8 },
  serious: { pace: 0.9, pitch: -0.05, temperature: 0.3 },
};

export function isValidGuideTone(value: string): value is GuideTone {
  return (GUIDE_TONES as readonly string[]).includes(value);
}

export function toneToBulbulSettings(tone: GuideTone): BulbulVoiceSettings {
  return { ...TONE_TO_BULBUL[tone] };
}

/** Detects bracketed/XML/SSML tags like [calm], <happy>, or {warm} inside spoken text. */
const TAG_PATTERN = /\[[^\]]*\]|<[^>]*>|\{[^}]*\}/;

export function containsEmotionTag(text: string): boolean {
  return TAG_PATTERN.test(text);
}
