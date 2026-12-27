import type { Lang } from "./languages";

/**
 * Per-feature language capability registry.
 * Provider-specific codes live here, strictly separate from browser locales in languages.ts.
 * Enabling a language in the UI does NOT automatically enable every AI or narration feature.
 */
export type LanguageCapabilities = {
  readonly ui: boolean;
  /** Standard BCP-47 locale for on-device Web Speech API read-aloud. */
  readonly browserReadAloudLocale: string | null;
  /** Sarvam Saaras v4 speech-to-text code, or null if unsupported/disabled. */
  readonly sarvamSttLocale: string | null;
  /** Sarvam Bulbul v3 text-to-speech code, or null if unsupported/disabled. */
  readonly sarvamTtsLocale: string | null;
  readonly welcome: boolean;
  readonly voiceIntent: boolean;
  readonly speakConfirmation: boolean;
  /** Allowed as the original/source language when composing a group announcement. */
  readonly announcementSource: boolean;
  /** Whether local pre-recorded exercise narration assets are expected/available. */
  readonly exerciseNarration: boolean;
};

export const LANGUAGE_CAPABILITIES: Record<Lang, LanguageCapabilities> = {
  en: {
    ui: true,
    browserReadAloudLocale: "en-IN",
    sarvamSttLocale: "en-IN",
    sarvamTtsLocale: "en-IN",
    welcome: true,
    voiceIntent: true,
    speakConfirmation: true,
    announcementSource: true,
    exerciseNarration: true,
  },
  hi: {
    ui: true,
    browserReadAloudLocale: "hi-IN",
    sarvamSttLocale: "hi-IN",
    sarvamTtsLocale: "hi-IN",
    welcome: true,
    voiceIntent: true,
    speakConfirmation: true,
    announcementSource: true,
    exerciseNarration: true,
  },
  kn: {
    ui: true,
    browserReadAloudLocale: "kn-IN",
    sarvamSttLocale: "kn-IN",
    sarvamTtsLocale: "kn-IN",
    welcome: true,
    voiceIntent: true,
    speakConfirmation: true,
    announcementSource: true,
    exerciseNarration: true,
  },
  bn: {
    ui: true,
    browserReadAloudLocale: "bn-IN",
    sarvamSttLocale: "bn-IN",
    sarvamTtsLocale: "bn-IN",
    welcome: true,
    voiceIntent: true,
    speakConfirmation: true,
    announcementSource: true,
    // Bengali narration audio assets are NOT created in Phase 5A; keep independent of UI.
    exerciseNarration: false,
  },
} as const;

/**
 * Approved Mayura v1 announcement translation directions.
 * Intentionally restricted to Hindi <-> Kannada during Phase 5A.
 */
export const MAYURA_TRANSLATION_PAIRS = [
  { source: "hi", target: "kn", sourceCode: "hi-IN", targetCode: "kn-IN" },
  { source: "kn", target: "hi", sourceCode: "kn-IN", targetCode: "hi-IN" },
] as const;

/** Required languages for existing 3-language approved exercise narration manifests. */
export const REQUIRED_NARRATION_MANIFEST_LANGS = ["en", "hi", "kn"] as const satisfies readonly Lang[];

export function getSarvamSttLocale(lang: Lang): string | null {
  return LANGUAGE_CAPABILITIES[lang]?.sarvamSttLocale ?? null;
}

export function getSarvamTtsLocale(lang: Lang): string | null {
  return LANGUAGE_CAPABILITIES[lang]?.sarvamTtsLocale ?? null;
}

export function isMayuraPairSupported(source: Lang, target: Lang): boolean {
  return MAYURA_TRANSLATION_PAIRS.some((pair) => pair.source === source && pair.target === target);
}

export function getMayuraTargetFor(source: Lang): Lang | null {
  return MAYURA_TRANSLATION_PAIRS.find((pair) => pair.source === source)?.target ?? null;
}

export function getMayuraProviderCode(lang: Lang): "hi-IN" | "kn-IN" | null {
  if (lang === "hi") return "hi-IN";
  if (lang === "kn") return "kn-IN";
  return null;
}

export function isNarrationLangSupported(lang: string): lang is Lang {
  if (!(lang in LANGUAGE_CAPABILITIES)) return false;
  return LANGUAGE_CAPABILITIES[lang as Lang].exerciseNarration;
}

export function isWelcomeLangSupported(lang: string): lang is Lang {
  if (!(lang in LANGUAGE_CAPABILITIES)) return false;
  const cap = LANGUAGE_CAPABILITIES[lang as Lang];
  return cap.welcome && cap.sarvamTtsLocale !== null;
}

export function isSpeakLangSupported(lang: string): lang is Lang {
  if (!(lang in LANGUAGE_CAPABILITIES)) return false;
  const cap = LANGUAGE_CAPABILITIES[lang as Lang];
  return cap.speakConfirmation && cap.sarvamTtsLocale !== null;
}

export function isVoiceLangSupported(lang: string): lang is Lang {
  if (!(lang in LANGUAGE_CAPABILITIES)) return false;
  const cap = LANGUAGE_CAPABILITIES[lang as Lang];
  return cap.voiceIntent && cap.sarvamSttLocale !== null;
}
