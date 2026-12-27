import type { Lang } from "./languages";

/**
 * Per-feature language capability registry.
 * Provider-specific codes live here, strictly separate from browser locales in languages.ts.
 *
 * IMPORTANT ODIA MAPPING (verified in local sarvamai 1.1.27-alpha.1 declarations):
 * - Internal app code: "or"
 * - Standard browser / Intl / Web Speech API locale: "or-IN"
 * - Sarvam REST Saaras v4 STT (`SpeechToTextLanguage`): "od-IN"
 * - Sarvam Bulbul v3 TTS (`TextToSpeechLanguage`): "od-IN"
 * - Sarvam Mayura v1 Translate (`TranslateSourceLanguage`/`Target`): "od-IN" (unused in Phase 5B/5C)
 * (Realtime STT / Dictate / Dubbing use "or-IN", which Kadam does not call.)
 */
export type LanguageCapabilities = {
  readonly ui: boolean;
  /** Standard BCP-47 locale for on-device Web Speech API read-aloud. */
  readonly browserReadAloudLocale: string | null;
  /** Sarvam Saaras v4 REST speech-to-text code, or null if unsupported/disabled. */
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
    exerciseNarration: false,
  },
  ta: {
    ui: true,
    browserReadAloudLocale: "ta-IN",
    sarvamSttLocale: "ta-IN",
    sarvamTtsLocale: "ta-IN",
    welcome: true,
    voiceIntent: true,
    speakConfirmation: true,
    announcementSource: true,
    exerciseNarration: false,
  },
  te: {
    ui: true,
    browserReadAloudLocale: "te-IN",
    sarvamSttLocale: "te-IN",
    sarvamTtsLocale: "te-IN",
    welcome: true,
    voiceIntent: true,
    speakConfirmation: true,
    announcementSource: true,
    exerciseNarration: false,
  },
  mr: {
    ui: true,
    browserReadAloudLocale: "mr-IN",
    sarvamSttLocale: "mr-IN",
    sarvamTtsLocale: "mr-IN",
    welcome: true,
    voiceIntent: true,
    speakConfirmation: true,
    announcementSource: true,
    exerciseNarration: false,
  },
  gu: {
    ui: true,
    browserReadAloudLocale: "gu-IN",
    sarvamSttLocale: "gu-IN",
    sarvamTtsLocale: "gu-IN",
    welcome: true,
    voiceIntent: true,
    speakConfirmation: true,
    announcementSource: true,
    exerciseNarration: false,
  },
  ml: {
    ui: true,
    browserReadAloudLocale: "ml-IN",
    sarvamSttLocale: "ml-IN",
    sarvamTtsLocale: "ml-IN",
    welcome: true,
    voiceIntent: true,
    speakConfirmation: true,
    announcementSource: true,
    exerciseNarration: false,
  },
  pa: {
    ui: true,
    browserReadAloudLocale: "pa-IN",
    sarvamSttLocale: "pa-IN",
    sarvamTtsLocale: "pa-IN",
    welcome: true,
    voiceIntent: true,
    speakConfirmation: true,
    announcementSource: true,
    exerciseNarration: false,
  },
  or: {
    ui: true,
    browserReadAloudLocale: "or-IN",
    sarvamSttLocale: "od-IN",
    sarvamTtsLocale: "od-IN",
    welcome: true,
    voiceIntent: true,
    speakConfirmation: true,
    announcementSource: true,
    exerciseNarration: false,
  },
} as const;

/**
 * Approved Mayura v1 announcement translation directions.
 * Intentionally restricted to Hindi <-> Kannada during Phase 5B/5C.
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
