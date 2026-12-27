/**
 * Single source of truth for Kadam's enabled UI languages (11 total: 10 Indian + English).
 * Browser-safe metadata only — zero provider SDK imports and zero message bodies.
 */
export const SUPPORTED_LANGS = [
  "en",
  "hi",
  "kn",
  "bn",
  "ta",
  "te",
  "mr",
  "gu",
  "ml",
  "pa",
  "or",
] as const;
export type Lang = (typeof SUPPORTED_LANGS)[number];

/** Display order used on first-run onboarding cards and Settings. */
export const SETUP_LANG_ORDER: readonly Lang[] = [
  "hi",
  "kn",
  "bn",
  "ta",
  "te",
  "mr",
  "gu",
  "ml",
  "pa",
  "or",
  "en",
] as const;

/** Display order used in the toolbar dropdown and announcement language picker. */
export const SELECTOR_LANG_ORDER: readonly Lang[] = [
  "en",
  "hi",
  "kn",
  "bn",
  "ta",
  "te",
  "mr",
  "gu",
  "ml",
  "pa",
  "or",
] as const;

export type TranslationReviewStatus = "reviewed" | "draft";

export type LanguageMeta = {
  readonly code: Lang;
  /** Standard BCP-47 browser/Intl locale (Odia uses or-IN here, never od-IN). */
  readonly locale: string;
  readonly nativeName: string;
  readonly englishName: string;
  readonly direction: "ltr" | "rtl";
  readonly script: string;
  readonly fontToken: string;
  readonly uiEnabled: true;
  /** Kept strictly separate from technical uiEnabled availability. */
  readonly reviewStatus: TranslationReviewStatus;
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
    reviewStatus: "draft",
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
    reviewStatus: "draft",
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
    reviewStatus: "draft",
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
    reviewStatus: "draft",
  },
  ta: {
    code: "ta",
    locale: "ta-IN",
    nativeName: "தமிழ்",
    englishName: "Tamil",
    direction: "ltr",
    script: "Tamil",
    fontToken: "--font-ta",
    uiEnabled: true,
    reviewStatus: "draft",
  },
  te: {
    code: "te",
    locale: "te-IN",
    nativeName: "తెలుగు",
    englishName: "Telugu",
    direction: "ltr",
    script: "Telugu",
    fontToken: "--font-te",
    uiEnabled: true,
    reviewStatus: "draft",
  },
  mr: {
    code: "mr",
    locale: "mr-IN",
    nativeName: "मराठी",
    englishName: "Marathi",
    direction: "ltr",
    script: "Devanagari",
    fontToken: "--font-hi",
    uiEnabled: true,
    reviewStatus: "draft",
  },
  gu: {
    code: "gu",
    locale: "gu-IN",
    nativeName: "ગુજરાતી",
    englishName: "Gujarati",
    direction: "ltr",
    script: "Gujarati",
    fontToken: "--font-gu",
    uiEnabled: true,
    reviewStatus: "draft",
  },
  ml: {
    code: "ml",
    locale: "ml-IN",
    nativeName: "മലയാളം",
    englishName: "Malayalam",
    direction: "ltr",
    script: "Malayalam",
    fontToken: "--font-ml",
    uiEnabled: true,
    reviewStatus: "draft",
  },
  pa: {
    code: "pa",
    locale: "pa-IN",
    nativeName: "ਪੰਜਾਬੀ",
    englishName: "Punjabi",
    direction: "ltr",
    script: "Gurmukhi",
    fontToken: "--font-pa",
    uiEnabled: true,
    reviewStatus: "draft",
  },
  or: {
    code: "or",
    locale: "or-IN",
    nativeName: "ଓଡ଼ିଆ",
    englishName: "Odia",
    direction: "ltr",
    script: "Odia",
    fontToken: "--font-or",
    uiEnabled: true,
    reviewStatus: "draft",
  },
} as const;

/** All 11 target languages are now registered and enabled in the UI. */
export const PLANNED_FUTURE_LANGUAGES: readonly {
  readonly code: string;
  readonly locale: string;
  readonly nativeName: string;
  readonly englishName: string;
  readonly uiEnabled: false;
}[] = [] as const;

export const LANGUAGE_NAMES: Record<Lang, string> = {
  en: LANGUAGE_REGISTRY.en.nativeName,
  hi: LANGUAGE_REGISTRY.hi.nativeName,
  kn: LANGUAGE_REGISTRY.kn.nativeName,
  bn: LANGUAGE_REGISTRY.bn.nativeName,
  ta: LANGUAGE_REGISTRY.ta.nativeName,
  te: LANGUAGE_REGISTRY.te.nativeName,
  mr: LANGUAGE_REGISTRY.mr.nativeName,
  gu: LANGUAGE_REGISTRY.gu.nativeName,
  ml: LANGUAGE_REGISTRY.ml.nativeName,
  pa: LANGUAGE_REGISTRY.pa.nativeName,
  or: LANGUAGE_REGISTRY.or.nativeName,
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
