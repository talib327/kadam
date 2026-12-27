import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  LANGUAGE_CAPABILITIES,
  getMayuraTargetFor,
  getSarvamSttLocale,
  getSarvamTtsLocale,
  isMayuraPairSupported,
  isNarrationLangSupported,
  isSpeakLangSupported,
  isVoiceLangSupported,
  isWelcomeLangSupported,
} from "@/lib/i18n/capabilities";
import {
  formatDate,
  formatDateTimeIST,
  formatDurationMMSS,
  formatNumber,
  formatTimeIST,
  normalizeIndicDigits,
} from "@/lib/i18n/formatting";
import {
  LANGUAGE_REGISTRY,
  PLANNED_FUTURE_LANGUAGES,
  SELECTOR_LANG_ORDER,
  SETUP_LANG_ORDER,
  SUPPORTED_LANGS,
  isSupportedLang,
} from "@/lib/i18n/languages";
import { createAnnouncementWithTranslation, resolveAnnouncementDisplay } from "@/lib/announcements/service";
import { MockAnnouncementTranslator } from "@/lib/announcements/translator";
import {
  isSupportedAnnouncementLang,
  isSupportedTranslationDirection,
  validateTranslatedOutput,
} from "@/lib/announcements/validation";
import {
  buildDemoInvitations,
  formatTimeDisplay,
  getLocalizedInvitationField,
} from "@/lib/community/invitations";
import { EXERCISE_CATALOG } from "@/lib/exercise/catalog";
import { PROVISIONAL_GUIDES } from "@/lib/exercise/guides";
import { resolveNarrationAsset, resolveStartNarrationQueue } from "@/lib/exercise/narration";
import { buildNarrationManifest } from "@/lib/exercise/narrationManifest";
import { validateGuideScript } from "@/lib/exercise/validator";
import { DEV_VOICE_SAMPLES, parseVoiceCommand } from "@/lib/exercise/voice";
import { buildConfirmationText, validateSpeakRequest } from "@/lib/voice/confirmation";
import { computeProgressValue, validateVoiceResponse } from "@/lib/voice/contract";
import { greetingId } from "@/lib/welcome";
import type { Lang } from "@/lib/types";
import { languageNames, messages } from "@/messages";
import { designMessages } from "@/messages/design";
import { learnMessages } from "@/messages/learn";
import { rooted } from "@/messages/rooted";

const NEW_LANGS = ["ta", "te", "mr", "gu", "ml", "pa", "or"] as const;
const INDIC_LANGS = ["hi", "kn", "bn", "ta", "te", "mr", "gu", "ml", "pa", "or"] as const;

const SCRIPT_RE: Record<Exclude<Lang, "en">, RegExp> = {
  hi: /[\u0900-\u097F]/,
  kn: /[\u0C80-\u0CFF]/,
  bn: /[\u0980-\u09FF]/,
  ta: /[\u0B80-\u0BFF]/,
  te: /[\u0C00-\u0C7F]/,
  mr: /[\u0900-\u097F]/,
  gu: /[\u0A80-\u0AFF]/,
  ml: /[\u0D00-\u0D7F]/,
  pa: /[\u0A00-\u0A7F]/,
  or: /[\u0B00-\u0B7F]/,
};

// Keys that legitimately contain only ASCII/punctuation/shared abbreviations.
const ALLOWED_ASCII_KEYS = new Set(["demoBadge", "title"]);

// Shared Indic danda punctuation (। \u0964, ॥ \u0965) is standard in bn, pa, or, hi, mr.
const DEVANAGARI_NON_DANDA_RE = /[\u0900-\u0963\u0966-\u097F]/;
const KANNADA_RE = /[\u0C80-\u0CFF]/;

const EXPECTED_NATIVE_NAMES: Record<Lang, string> = {
  en: "English",
  hi: "हिन्दी",
  kn: "ಕನ್ನಡ",
  bn: "বাংলা",
  ta: "தமிழ்",
  te: "తెలుగు",
  mr: "मराठी",
  gu: "ગુજરાતી",
  ml: "മലയാളം",
  pa: "ਪੰਜਾਬੀ",
  or: "ଓଡ଼ିଆ",
};

const EXPECTED_SARVAM_LOCALE: Record<Lang, string> = {
  en: "en-IN",
  hi: "hi-IN",
  kn: "kn-IN",
  bn: "bn-IN",
  ta: "ta-IN",
  te: "te-IN",
  mr: "mr-IN",
  gu: "gu-IN",
  ml: "ml-IN",
  pa: "pa-IN",
  or: "od-IN",
};

const blockedFetch = vi.fn(async (input: RequestInfo | URL) => {
  throw new Error(`Unexpected external network request blocked: ${String(input)}`);
});

describe("Phase 5B/5C — Centralized 11-language registry & capability matrix", () => {
  it("registers all 11 unique languages with empty planned list and explicit draft review status", () => {
    expect(SUPPORTED_LANGS).toEqual(["en", "hi", "kn", "bn", "ta", "te", "mr", "gu", "ml", "pa", "or"]);
    expect(new Set(SUPPORTED_LANGS).size).toBe(11);
    expect(SETUP_LANG_ORDER).toHaveLength(11);
    expect(SELECTOR_LANG_ORDER).toHaveLength(11);
    expect(new Set(SETUP_LANG_ORDER)).toEqual(new Set(SUPPORTED_LANGS));
    expect(new Set(SELECTOR_LANG_ORDER)).toEqual(new Set(SUPPORTED_LANGS));
    expect(PLANNED_FUTURE_LANGUAGES).toEqual([]);

    for (const lang of SUPPORTED_LANGS) {
      const entry = LANGUAGE_REGISTRY[lang];
      expect(entry.code).toBe(lang);
      expect(entry.locale).toBe(`${lang}-IN`);
      expect(entry.nativeName).toBe(EXPECTED_NATIVE_NAMES[lang]);
      expect(languageNames[lang]).toBe(EXPECTED_NATIVE_NAMES[lang]);
      expect(entry.direction).toBe("ltr");
      expect(entry.uiEnabled).toBe(true);
      expect(isSupportedLang(lang)).toBe(true);
      if (lang !== "en") {
        expect(entry.reviewStatus).toBe("draft");
      }
    }
    expect(isSupportedLang("fr")).toBe(false);
    expect(isSupportedLang("xx")).toBe(false);
  });

  it("keeps Odia browser locale or-IN separate from Sarvam REST od-IN and separates feature capabilities", () => {
    expect(LANGUAGE_REGISTRY.or.locale).toBe("or-IN");
    expect(LANGUAGE_CAPABILITIES.or.browserReadAloudLocale).toBe("or-IN");
    expect(getSarvamSttLocale("or")).toBe("od-IN");
    expect(getSarvamTtsLocale("or")).toBe("od-IN");

    for (const lang of SUPPORTED_LANGS) {
      expect(getSarvamSttLocale(lang)).toBe(EXPECTED_SARVAM_LOCALE[lang]);
      expect(getSarvamTtsLocale(lang)).toBe(EXPECTED_SARVAM_LOCALE[lang]);
      expect(LANGUAGE_CAPABILITIES[lang].browserReadAloudLocale).toBe(`${lang}-IN`);
      expect(isWelcomeLangSupported(lang)).toBe(true);
      expect(isVoiceLangSupported(lang)).toBe(true);
      expect(isSpeakLangSupported(lang)).toBe(true);
    }

    // Prerecorded exercise narration only exists for en, hi, kn.
    for (const lang of ["en", "hi", "kn"] as const) {
      expect(isNarrationLangSupported(lang)).toBe(true);
    }
    for (const lang of ["bn", ...NEW_LANGS] as const) {
      expect(isNarrationLangSupported(lang)).toBe(false);
    }

    // Invalid language rejected everywhere.
    expect(isWelcomeLangSupported("zz")).toBe(false);
    expect(isVoiceLangSupported("zz")).toBe(false);
    expect(isSpeakLangSupported("zz")).toBe(false);
  });
});

describe("Phase 5B/5C — Parameterized translation coverage & quality across all 11 languages", () => {
  it.each(INDIC_LANGS)(
    "matches every key in messages, designMessages, rooted, and learnMessages for %s",
    (lang) => {
      const re = SCRIPT_RE[lang];
      const checkParity = (reference: object, translated: object, path: string) => {
        expect(Object.keys(translated).sort(), `key mismatch at ${lang}.${path}`).toEqual(
          Object.keys(reference).sort(),
        );
        for (const [key, value] of Object.entries(translated)) {
          const full = path ? `${path}.${key}` : key;
          if (typeof value === "object" && value !== null && !Array.isArray(value)) {
            checkParity((reference as Record<string, object>)[key], value, full);
          } else if (typeof value === "string") {
            expect(value.trim().length, `empty string at ${lang}.${full}`).toBeGreaterThan(0);
            expect(value, `object leak at ${lang}.${full}`).not.toContain("[object Object]");
            expect(value, `unresolved placeholder at ${lang}.${full}`).not.toMatch(/\{\w+\}/);
            // Non-Devanagari scripts must not leak Hindi Devanagari (excluding shared danda punctuation) or Kannada.
            if (lang !== "hi" && lang !== "mr") {
              expect(value, `unexpected Devanagari in ${lang}.${full}`).not.toMatch(DEVANAGARI_NON_DANDA_RE);
            }
            if (lang !== "kn") {
              expect(value, `unexpected Kannada in ${lang}.${full}`).not.toMatch(KANNADA_RE);
            }
            if (!ALLOWED_ASCII_KEYS.has(key)) {
              expect(re.test(value), `missing ${lang} script in ${lang}.${full}: ${value}`).toBe(true);
            }
          }
        }
      };

      checkParity(messages.en, messages[lang], "messages");
      checkParity(designMessages.en, designMessages[lang], "design");
      checkParity(rooted.en, rooted[lang], "rooted");
      checkParity(learnMessages.en, learnMessages[lang], "learn");
    },
  );

  it("keeps Marathi wording distinct from Hindi (no copied Hindi sentences)", () => {
    // "आज" (Today) is genuinely identical in Hindi and Marathi; check distinct words and sentences.
    expect(messages.mr.navCommunity).not.toBe(messages.hi.navCommunity);
    expect(messages.mr.navExercise).not.toBe(messages.hi.navExercise);
    expect(messages.mr.activity.walk).not.toBe(messages.hi.activity.walk);
    expect(messages.mr.settings).not.toBe(messages.hi.settings);
    expect(designMessages.mr.todaySubtitle).not.toBe(designMessages.hi.todaySubtitle);
    expect(buildConfirmationText("mr", [{ activity: "walk", day: "today", minutes: 30 }])).not.toBe(
      buildConfirmationText("hi", [{ activity: "walk", day: "today", minutes: 30 }]),
    );
  });

  it.each(SUPPORTED_LANGS)("dynamic message functions return clean non-empty text for %s", (lang) => {
    const m = messages[lang];
    const d = designMessages[lang];
    const r = rooted[lang];
    const l = learnMessages[lang];
    const outputs = [
      m.greeting("Test"),
      m.streakDays(3),
      m.streakLabel(5),
      m.milestoneMessage(7),
      m.yesterdayRestored(4),
      m.garden.activeDaysCount(10),
      m.garden.stageReached(m.garden.stages.sprout),
      m.garden.nextStageIn(2, m.garden.stages.sprout),
      m.community.participants(2, 10),
      m.community.organisedBy("Asha"),
      d.setupStepOf(2),
      d.exerciseCount(4),
      d.stageOf(2, 8),
      d.moreDaysToNext(3),
      d.activeDays(5),
      d.sessionsCount(2),
      r.activeWeek(3),
      r.needed(2),
      r.voice.progressWeek(3),
      r.voice.progressStreak(4),
      r.voice.progressMinutesToday(25),
      r.announcements.charCount(12, 280),
      r.announcements.errTooLong(280),
      l.stepOf(1, 3),
      l.finishApprovedNote(5),
    ];
    for (const out of outputs) {
      expect(out.trim().length).toBeGreaterThan(0);
      expect(out).not.toContain("[object Object]");
      expect(out).not.toContain("undefined");
      expect(out).not.toContain("NaN");
    }
  });

  it.each(INDIC_LANGS)(
    "provides localized demo labels for invitations, catalog, provisional guides, and exercise commands in %s",
    (lang) => {
      const re = SCRIPT_RE[lang];
      for (const inv of buildDemoInvitations("2026-12-27")) {
        expect(re.test(getLocalizedInvitationField(inv, "title", lang))).toBe(true);
        expect(re.test(getLocalizedInvitationField(inv, "meetingPoint", lang))).toBe(true);
        expect(re.test(getLocalizedInvitationField(inv, "organiserName", lang))).toBe(true);
      }
      for (const ex of EXERCISE_CATALOG) {
        expect(ex.reviewStatus).toBe("demo");
        expect(re.test(ex.title[lang])).toBe(true);
        expect(re.test(ex.summary[lang])).toBe(true);
        for (const step of ex.steps) {
          expect(re.test(step.instruction[lang])).toBe(true);
        }
      }
      for (const guide of PROVISIONAL_GUIDES) {
        expect(guide.reviewStatus).toBe("demo");
        expect(re.test(guide.title[lang])).toBe(true);
        expect(re.test(guide.summary[lang])).toBe(true);
        for (const line of guide.lines) {
          expect(re.test(line.text[lang])).toBe(true);
        }
      }
      expect(DEV_VOICE_SAMPLES[lang].length).toBeGreaterThanOrEqual(8);
      for (const sample of DEV_VOICE_SAMPLES[lang]) {
        expect(parseVoiceCommand(sample.phrase, lang)).toBe(sample.intent);
      }
    },
  );
});

describe("Phase 5B/5C — Dates, times, and all 9 Indic numeral scripts", () => {
  it("normalizes digits from all 9 Indic scripts plus ASCII safely", () => {
    expect(normalizeIndicDigits("০১২৩৪৫৬৭৮৯")).toBe("0123456789"); // Bengali
    expect(normalizeIndicDigits("०१२३४५६७८९")).toBe("0123456789"); // Devanagari (hi/mr)
    expect(normalizeIndicDigits("૦૧૨૩૪૫૬૭૮૯")).toBe("0123456789"); // Gujarati
    expect(normalizeIndicDigits("೦೧೨೩೪೫೬೭೮೯")).toBe("0123456789"); // Kannada
    expect(normalizeIndicDigits("൦൧൨൩൪൫൬൭൮൯")).toBe("0123456789"); // Malayalam
    expect(normalizeIndicDigits("੦੧੨੩੪੫੬੭੮੯")).toBe("0123456789"); // Gurmukhi (pa)
    expect(normalizeIndicDigits("୦୧୨୩୪୫୬୭୮୯")).toBe("0123456789"); // Odia
    expect(normalizeIndicDigits("௦௧௨௩௪௫௬௭௮௯")).toBe("0123456789"); // Tamil
    expect(normalizeIndicDigits("౦౧౨౩౪౫౬౭౮౯")).toBe("0123456789"); // Telugu
    expect(normalizeIndicDigits("45")).toBe("45");
    expect(normalizeIndicDigits("walk 30")).toBe("walk 30");
  });

  it.each(SUPPORTED_LANGS)("formats numbers, durations, dates, and IST times for %s", (lang) => {
    expect(formatNumber(30, lang).length).toBeGreaterThan(0);
    expect(formatDurationMMSS(125_000, lang)).toContain(":");
    expect(formatDate("2026-12-27", lang).length).toBeGreaterThan(0);
    expect(formatTimeIST(Date.parse("2026-12-27T01:00:00Z"), lang).length).toBeGreaterThan(0);
    expect(formatDateTimeIST("2026-12-27T01:00:00Z", lang).length).toBeGreaterThan(0);
    expect(formatTimeDisplay("06:30", lang).length).toBeGreaterThan(0);
    expect(formatTimeDisplay("17:00", lang).length).toBeGreaterThan(0);
  });
});

describe("Phase 5B/5C — Welcome (33 IDs), confirmations, Odia /api/speak & synthetic intents", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubGlobal("fetch", blockedFetch);
    vi.clearAllMocks();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("generates all 33 greeting IDs across 11 languages", () => {
    const ids = new Set<string>();
    for (const lang of SUPPORTED_LANGS) {
      for (const hour of [6, 13, 19]) {
        ids.add(greetingId(lang, new Date(2026, 11, 27, hour)));
      }
    }
    expect(ids.size).toBe(33);
    for (const lang of SUPPORTED_LANGS) {
      expect(ids.has(`${lang}-morning`)).toBe(true);
      expect(ids.has(`${lang}-afternoon`)).toBe(true);
      expect(ids.has(`${lang}-evening`)).toBe(true);
    }
  });

  it.each(SUPPORTED_LANGS)(
    "builds single, missing-duration, multi-activity, and mixed-date confirmations for %s without inventing durations",
    (lang) => {
      const single = buildConfirmationText(lang, [{ activity: "walk", day: "today", minutes: 30 }]);
      expect(single.length).toBeGreaterThan(10);
      if (lang !== "en") expect(SCRIPT_RE[lang].test(single)).toBe(true);

      const missing = buildConfirmationText(lang, [{ activity: "yoga", day: "yesterday", minutes: null }]);
      expect(missing.length).toBeGreaterThan(10);
      expect(missing).not.toMatch(/\b0\b|০|०|૦|೦|൦|੦|୦|௦|౦/);

      const multi = buildConfirmationText(lang, [
        { activity: "walk", day: "today", minutes: 20 },
        { activity: "badminton", day: "today", minutes: null },
      ]);
      expect(multi.length).toBeGreaterThan(15);

      const mixed = buildConfirmationText(lang, [
        { activity: "cycling", day: "today", minutes: 15 },
        { activity: "table_tennis", day: "yesterday", minutes: null },
      ]);
      expect(mixed.length).toBeGreaterThan(15);

      expect(
        validateSpeakRequest({
          type: "activity_confirmation",
          lang,
          entries: [{ activity: "other", day: "today", minutes: 10 }],
        }).ok,
      ).toBe(true);
    },
  );

  it("sends od-IN to mocked Bulbul v3 for Odia POST /api/speak and fails closed when disabled", async () => {
    const { POST } = await import("../../app/api/speak/route");
    const req = () =>
      new Request("http://localhost/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json", "sec-fetch-site": "same-origin" },
        body: JSON.stringify({
          type: "activity_confirmation",
          lang: "or",
          entries: [{ activity: "walk", day: "today", minutes: 30 }],
        }),
      });

    vi.stubEnv("SARVAM_API_DISABLED", "true");
    vi.stubEnv("SARVAM_SPEAK_ENABLED", "true");
    vi.stubEnv("SARVAM_API_KEY", "fake");
    expect((await POST(req())).status).toBe(503);
    expect(blockedFetch).not.toHaveBeenCalled();

    const wav = Buffer.alloc(100);
    wav.write("RIFF", 0, "ascii");
    wav.write("WAVE", 8, "ascii");
    const mockFetch = vi.fn(async () => Response.json({ audios: [wav.toString("base64")] }));
    vi.stubGlobal("fetch", mockFetch);
    vi.stubEnv("SARVAM_API_DISABLED", "false");

    const res = await POST(req());
    expect(res.status).toBe(200);
    const body = JSON.parse(String((mockFetch.mock.calls[0] as unknown as [string, RequestInit])[1].body));
    expect(body).toMatchObject({
      model: "bulbul:v3",
      speaker: "shubh",
      language_code: "od-IN",
      text: buildConfirmationText("or", [{ activity: "walk", day: "today", minutes: 30 }]),
    });
  });

  it("validates synthetic intent payloads and deterministic progress calculations across all 7 new languages", () => {
    // 12-case contract validation matrix (model accuracy itself awaits live evaluation).
    const samples = [
      { intent: "log", entries: [{ activity: "walk", day: "today", minutes: 30 }], activity: null, query: null },
      { intent: "log", entries: [{ activity: "yoga", day: "yesterday", minutes: null }], activity: null, query: null },
      { intent: "log", entries: [{ activity: "badminton", day: "today", minutes: null }], activity: null, query: null },
      {
        intent: "log",
        entries: [
          { activity: "walk", day: "today", minutes: 20 },
          { activity: "badminton", day: "today", minutes: null },
        ],
        activity: null,
        query: null,
      },
      { intent: "find_guide", entries: [], activity: "yoga", query: null },
      { intent: "find_group", entries: [], activity: "walk", query: null },
      { intent: "progress", entries: [], activity: null, query: "active_days_this_week" },
      { intent: "progress", entries: [], activity: null, query: "minutes_today" },
      { intent: "progress", entries: [], activity: null, query: "current_streak" },
      { intent: "health", entries: [{ activity: "walk", day: "today", minutes: 10 }], activity: null, query: null },
      { intent: "help", entries: [], activity: null, query: null },
      { intent: "silence", entries: [], activity: null, query: null },
    ];
    for (const s of samples) {
      const v = validateVoiceResponse(s);
      expect(v.intent).toBe(s.intent);
      if (s.intent === "health") expect(v.entries).toEqual([]);
    }

    const logs = [
      { activity: "walk" as const, date: "2026-12-26", minutes: 20 },
      { activity: "yoga" as const, date: "2026-12-27", minutes: 15 },
    ];
    expect(computeProgressValue(logs, "2026-12-27", "active_days_this_week")).toBe(2);
    expect(computeProgressValue(logs, "2026-12-27", "minutes_today")).toBe(15);
    expect(computeProgressValue(logs, "2026-12-27", "current_streak")).toBe(2);
  });
});

describe("Phase 5B/5C — Mayura restrictions, narration fallback & script validator", () => {
  it("keeps Mayura strictly restricted to hi <-> kn and marks all other languages unavailable", async () => {
    expect(isSupportedTranslationDirection("hi", "kn")).toBe(true);
    expect(isSupportedTranslationDirection("kn", "hi")).toBe(true);

    for (const lang of ["en", "bn", ...NEW_LANGS] as const) {
      // Original announcement authoring is allowed for every UI language; Mayura stays strictly hi <-> kn.
      expect(isSupportedAnnouncementLang(lang)).toBe(true);
      expect(isMayuraPairSupported(lang, "hi")).toBe(false);
      expect(isMayuraPairSupported("hi", lang)).toBe(false);
      expect(isMayuraPairSupported(lang, "kn")).toBe(false);
      expect(isMayuraPairSupported("kn", lang)).toBe(false);
      expect(getMayuraTargetFor(lang)).toBeNull();
    }

    // Target script sanity validation works for every new language.
    expect(validateTranslatedOutput("6 बजे", "காலை 6 மணிக்கு", "ta").ok).toBe(true);
    expect(validateTranslatedOutput("6 बजे", "ఉదయం 6 గంటలకు", "te").ok).toBe(true);
    expect(validateTranslatedOutput("6 बजे", "सकाळी 6 वाजता", "mr").ok).toBe(true);
    expect(validateTranslatedOutput("6 बजे", "સવારે 6 વાગ્યે", "gu").ok).toBe(true);
    expect(validateTranslatedOutput("6 बजे", "രാവിലെ 6 മണിക്ക്", "ml").ok).toBe(true);
    expect(validateTranslatedOutput("6 बजे", "ਸਵੇਰੇ 6 ਵਜੇ", "pa").ok).toBe(true);
    expect(validateTranslatedOutput("6 बजे", "ସକାଳ 6 ଟାରେ", "or").ok).toBe(true);
    expect(validateTranslatedOutput("6 बजे", "morning 6", "ta").ok).toBe(false);

    const res = await createAnnouncementWithTranslation({
      input: { groupId: "g1", originalText: "நாளை காலை 6 மணிக்கு பூங்காவில் சந்திப்போம்.", sourceLanguage: "ta" },
      actor: { id: "org-1", name: "Ananya", role: "organiser" },
      translator: new MockAnnouncementTranslator(),
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.announcement.translationStatus).toBe("unavailable");
    }

    const view = resolveAnnouncementDisplay(
      {
        id: "ann-hi",
        groupId: "g1",
        authorId: "org-2",
        authorName: "Ramesh",
        originalText: "कल सुबह 6 बजे पार्क में मिलते हैं।",
        sourceLanguage: "hi",
        translations: { kn: "ನಾಳೆ ಬೆಳಿಗ್ಗೆ 6 ಗಂಟೆಗೆ ಉದ್ಯಾನವನದಲ್ಲಿ ಭೇಟಿಯಾಗೋಣ." },
        createdAt: "2026-12-27T05:00:00Z",
        translationStatus: "translated",
        isDemo: true,
      },
      "or",
      false,
    );
    expect(view.showingTranslation).toBe(false);
    expect(view.translationUnavailableForViewer).toBe(true);
  });

  it("never falls back across languages for missing exercise narration and keeps 3-language manifests", () => {
    const ex = EXERCISE_CATALOG[0];
    for (const lang of ["bn", ...NEW_LANGS] as const) {
      expect(resolveNarrationAsset(ex, ex.steps[0].id, lang)).toBeNull();
      expect(resolveStartNarrationQueue(ex, lang)).toEqual([]);
    }
    const manifest = buildNarrationManifest({
      exerciseId: "chair-stretch",
      reviewStatus: "approved",
      englishSourceLines: ["Raise your right hand gently."],
      lines: [
        {
          lineId: "step-1",
          tone: "calm",
          text: {
            en: "Raise your right hand gently.",
            hi: "अपना दायाँ हाथ धीरे से उठाएँ।",
            kn: "ನಿಮ್ಮ ಬಲ ಕೈಯನ್ನು ನಿಧಾನವಾಗಿ ಎತ್ತಿ.",
          },
        },
      ],
    });
    expect(manifest.ok).toBe(true);
  });

  it.each([
    ["ta", "உங்கள் வலது கையை மெதுவாகத் தூக்குங்கள்.", "உங்கள் இடது கையை மெதுவாகத் தூக்குங்கள்."],
    ["te", "మీ కుడి చేతిని నెమ్మదిగా ఎత్తండి.", "మీ ఎడమ చేతిని నెమ్మదిగా ఎత్తండి."],
    ["mr", "तुमचा उजवा हात हळूच वर करा.", "तुमचा डावा हात हळूच वर करा."],
    ["gu", "તમારો જમણો હાથ ધીમેથી ઊંચો કરો.", "તમારો ડાબો હાથ ધીમેથી ઊંચો કરો."],
    ["ml", "നിങ്ങളുടെ വലത് കൈ പതുക്കെ ഉയർത്തുക.", "നിങ്ങളുടെ ഇടത് കൈ പതുക്കെ ഉയർത്തുക."],
    ["pa", "ਆਪਣਾ ਸੱਜਾ ਹੱਥ ਹੌਲੀ ਚੁੱਕੋ।", "ਆਪਣਾ ਖੱਬਾ ਹੱਥ ਹੌਲੀ ਚੁੱਕੋ।"],
    ["or", "ଆପଣଙ୍କ ଡାହାଣ ହାତ ଧୀରେ ଉଠାନ୍ତୁ।", "ଆପଣଙ୍କ ବାମ ହାତ ଧୀରେ ଉଠାନ୍ତୁ।"],
  ] as const)("validates %s script and left/right preservation in guide scripts", (lang, rightText, leftText) => {
    expect(
      validateGuideScript(["Raise your right hand gently."], [{ tone: "calm", text: rightText }], lang).valid,
    ).toBe(true);
    expect(
      validateGuideScript(["Raise your right hand gently."], [{ tone: "calm", text: leftText }], lang).valid,
    ).toBe(false);
    expect(
      validateGuideScript(
        ["Raise your right hand gently."],
        [{ tone: "calm", text: "Raise your right hand gently." }],
        lang,
      ).valid,
    ).toBe(false);
  });
});
