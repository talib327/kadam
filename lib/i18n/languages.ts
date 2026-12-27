/**
 * Single source of truth for Kadam's enabled UI languages.
 * Browser-safe metadata only — zero provider SDK imports and zero message bodies.
 */
export const SUPPORTED_LANGS = ["en", "hi", "kn", "bn"] as const;
export type Lang = (typeof SUPPORTED_LANGS)[number];

/** Display order used on first-run onboarding cards. */
export const SETUP_LANG_ORDER: readonly Lang[] = ["hi", "kn", "bn", "en"] as const;

/** Display order used in the toolbar dropdown and announcement language picker. */
export const SELECTOR_LANG_ORDER: readonly Lang[] = ["en", "hi", "kn", "bn"] as const;

export type LanguageMeta = {
  readonly code: Lang;
  readonly locale: string;
  readonly nativeName: string;
  readonly englishName: string;
  readonly direction: "ltr" | "rtl";
  readonly script: string;
  readonly fontToken: string;
  readonly uiEnabled: true;
};

export const LANGUAGE_REGISTRY: Record<Lang, LanguageMeta> = {
  en: {
    code: "en",
    locale: "en-IN",
    nativeName: "English",
    englishName: "English",
    direction: "ltr",
    script: "Latin",
    fontToken: "--font-en",
    uiEnabled: true,
  },
  hi: {
    code: "hi",
    locale: "hi-IN",
    nativeName: "हिन्दी",
    englishName: "Hindi",
    direction: "ltr",
    script: "Devanagari",
    fontToken: "--font-hi",
    uiEnabled: true,
  },
  kn: {
    code: "kn",
    locale: "kn-IN",
    nativeName: "ಕನ್ನಡ",
    englishName: "Kannada",
    direction: "ltr",
    script: "Kannada",
    fontToken: "--font-kn",
    uiEnabled: true,
  },
  bn: {
    code: "bn",
    locale: "bn-IN",
    nativeName: "বাংলা",
    englishName: "Bengali",
    direction: "ltr",
    script: "Bengali",
    fontToken: "--font-bn",
    uiEnabled: true,
  },
} as const;

/**
 * Planned future Indian languages — kept strictly disabled and hidden from Lang / UI
 * until translations, typography, and native-speaker review are complete.
 */
export const PLANNED_FUTURE_LANGUAGES = [
  { code: "ta", locale: "ta-IN", nativeName: "தமிழ்", englishName: "Tamil", uiEnabled: false },
  { code: "te", locale: "te-IN", nativeName: "తెలుగు", englishName: "Telugu", uiEnabled: false },
  { code: "mr", locale: "mr-IN", nativeName: "मराठी", englishName: "Marathi", uiEnabled: false },
  { code: "gu", locale: "gu-IN", nativeName: "ગુજરાતી", englishName: "Gujarati", uiEnabled: false },
  { code: "ml", locale: "ml-IN", nativeName: "മലയാളം", englishName: "Malayalam", uiEnabled: false },
  { code: "pa", locale: "pa-IN", nativeName: "ਪੰਜਾਬੀ", englishName: "Punjabi", uiEnabled: false },
  { code: "or", locale: "or-IN", nativeName: "ଓଡ଼ିଆ", englishName: "Odia", uiEnabled: false },
] as const;

export const LANGUAGE_NAMES: Record<Lang, string> = {
  en: LANGUAGE_REGISTRY.en.nativeName,
  hi: LANGUAGE_REGISTRY.hi.nativeName,
  kn: LANGUAGE_REGISTRY.kn.nativeName,
  bn: LANGUAGE_REGISTRY.bn.nativeName,
};

export function isSupportedLang(value: unknown): value is Lang {
  return typeof value === "string" && (SUPPORTED_LANGS as readonly string[]).includes(value);
}

export function getLanguageMeta(lang: Lang): LanguageMeta {
  return LANGUAGE_REGISTRY[lang];
}

export function getBrowserLocale(lang: Lang): string {
  return LANGUAGE_REGISTRY[lang].locale;
}
