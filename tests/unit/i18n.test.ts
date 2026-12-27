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
import { isSupportedAnnouncementLang, isSupportedTranslationDirection, validateTranslatedOutput } from "@/lib/announcements/validation";
import { buildDemoInvitations, formatTimeDisplay, getLocalizedInvitationField } from "@/lib/community/invitations";
import { EXERCISE_CATALOG } from "@/lib/exercise/catalog";
import { PROVISIONAL_GUIDES } from "@/lib/exercise/guides";
import { resolveNarrationAsset, resolveStartNarrationQueue } from "@/lib/exercise/narration";
import { buildNarrationManifest } from "@/lib/exercise/narrationManifest";
import { validateGuideScript } from "@/lib/exercise/validator";
import { DEV_VOICE_SAMPLES, parseVoiceCommand } from "@/lib/exercise/voice";
import { buildConfirmationText, validateSpeakRequest } from "@/lib/voice/confirmation";
import { computeProgressValue, validateVoiceResponse } from "@/lib/voice/contract";
import { greetingId } from "@/lib/welcome";
import { languageNames, messages } from "@/messages";
import { learnMessages } from "@/messages/learn";
import { rooted } from "@/messages/rooted";

const BENGALI_RE = /[\u0980-\u09FF]/;

const blockedFetch = vi.fn(async (input: RequestInfo | URL) => {
  throw new Error(`Unexpected external network request blocked: ${String(input)}`);
});

describe("Phase 5A — Centralized i18n registry & future-language boundaries", () => {
  it("registers en, hi, kn, bn as the single source of truth and keeps future languages hidden", () => {
    expect(SUPPORTED_LANGS).toEqual(["en", "hi", "kn", "bn"]);
    expect(SETUP_LANG_ORDER).toContain("bn");
    expect(SELECTOR_LANG_ORDER).toContain("bn");
    expect(SETUP_LANG_ORDER).toHaveLength(4);
    expect(SELECTOR_LANG_ORDER).toHaveLength(4);
    expect(LANGUAGE_REGISTRY.bn).toMatchObject({
      code: "bn",
      locale: "bn-IN",
      nativeName: "বাংলা",
      englishName: "Bengali",
      direction: "ltr",
      script: "Bengali",
      uiEnabled: true,
    });
    expect(languageNames.bn).toBe("বাংলা");
    expect(isSupportedLang("bn")).toBe(true);
    for (const future of ["ta", "te", "mr", "gu", "ml", "pa", "or"]) {
      expect(isSupportedLang(future)).toBe(false);
      expect(PLANNED_FUTURE_LANGUAGES.some((l) => l.code === future && l.uiEnabled === false)).toBe(true);
    }
  });

  it("separates provider codes and feature capabilities cleanly", () => {
    expect(getSarvamSttLocale("bn")).toBe("bn-IN");
    expect(getSarvamTtsLocale("bn")).toBe("bn-IN");
    expect(LANGUAGE_CAPABILITIES.bn.browserReadAloudLocale).toBe("bn-IN");
    expect(isWelcomeLangSupported("bn")).toBe(true);
    expect(isVoiceLangSupported("bn")).toBe(true);
    expect(isSpeakLangSupported("bn")).toBe(true);
    // Bengali narration audio does NOT exist yet — kept independent of UI support.
    expect(isNarrationLangSupported("bn")).toBe(false);
    expect(isNarrationLangSupported("en")).toBe(true);
    expect(isNarrationLangSupported("hi")).toBe(true);
    expect(isNarrationLangSupported("kn")).toBe(true);
    // Invalid language rejected everywhere.
    expect(isWelcomeLangSupported("ta")).toBe(false);
    expect(isVoiceLangSupported("ta")).toBe(false);
    expect(isSpeakLangSupported("ta")).toBe(false);
  });
});

describe("Phase 5A — Complete Bengali translation coverage & parity", () => {
  it("matches every key in messages, rooted, and learnMessages without regional fallbacks", () => {
    const checkParity = (reference: object, translated: object, allowAscii = false) => {
      expect(Object.keys(translated).sort()).toEqual(Object.keys(reference).sort());
      for (const [key, value] of Object.entries(translated)) {
        if (typeof value === "object" && value !== null && !Array.isArray(value)) {
          checkParity((reference as Record<string, object>)[key], value, allowAscii);
        } else if (typeof value === "string") {
          expect(value.trim().length, `empty key ${key}`).toBeGreaterThan(0);
          // Exclude shared Indic danda punctuation (। \u0964, ॥ \u0965), standard in Bengali sentences.
          expect(value, `unexpected Devanagari/Kannada in bn.${key}`).not.toMatch(/[\u0900-\u0963\u0966-\u097F\u0C80-\u0CFF]/);
          if (!allowAscii && key !== "demoBadge" && key !== "title") {
            expect(BENGALI_RE.test(value), `missing Bengali script in bn.${key}: ${value}`).toBe(true);
          }
        }
      }
    };
    checkParity(messages.hi, messages.bn);
    checkParity(rooted.en, rooted.bn);
    checkParity(learnMessages.en, learnMessages.bn);
  });

  it("interpolates Bengali activity, streak, plant, and progress strings properly", () => {
    expect(messages.bn.greeting("রবি")).toBe("নমস্কার, রবি");
    expect(messages.bn.streakDays(3)).toBe("৩ দিন");
    expect(messages.bn.garden.activeDaysCount(10)).toBe("১০ সক্রিয় দিন");
    expect(rooted.bn.activeWeek(2)).toBe("৪ দিনের মধ্যে ২ দিন সক্রিয়");
    expect(rooted.bn.voice.progressMinutesToday(30)).toBe("আজ আপনি ৩০ মিনিট লিখেছেন।");
    expect(messages.bn.activity.walk).toBe("হাঁটা");
    expect(messages.bn.activity.yoga).toBe("যোগব্যায়াম");
    expect(messages.bn.activity.badminton).toBe("ব্যাডমিন্টন");
  });

  it("provides draft Bengali demo labels for community invitations, catalog, and provisional guides without approving any exercise", () => {
    const invitations = buildDemoInvitations("2026-12-27");
    for (const inv of invitations) {
      expect(BENGALI_RE.test(getLocalizedInvitationField(inv, "title", "bn"))).toBe(true);
      expect(BENGALI_RE.test(getLocalizedInvitationField(inv, "meetingPoint", "bn"))).toBe(true);
    }
    for (const ex of EXERCISE_CATALOG) {
      expect(ex.reviewStatus).toBe("demo");
      expect(BENGALI_RE.test(ex.title.bn)).toBe(true);
      expect(BENGALI_RE.test(ex.summary.bn)).toBe(true);
      for (const step of ex.steps) {
        expect(BENGALI_RE.test(step.instruction.bn)).toBe(true);
      }
    }
    for (const guide of PROVISIONAL_GUIDES) {
      expect(guide.reviewStatus).toBe("demo");
      expect(BENGALI_RE.test(guide.title.bn)).toBe(true);
      for (const line of guide.lines) {
        expect(BENGALI_RE.test(line.text.bn)).toBe(true);
      }
    }
    expect(DEV_VOICE_SAMPLES.bn.length).toBeGreaterThanOrEqual(8);
    expect(parseVoiceCommand("পরের ধাপ", "bn")).toBe("NEXT");
    expect(parseVoiceCommand("থামুন", "bn")).toBe("PAUSE");
    expect(parseVoiceCommand("সাহায্য", "bn")).toBe("HELP");
  });
});

describe("Phase 5A — Bengali date, time, and numeral formatting", () => {
  it("normalizes Bengali, Devanagari, and Kannada digits safely without altering other text", () => {
    expect(normalizeIndicDigits("৩০")).toBe("30");
    expect(normalizeIndicDigits("১২৩")).toBe("123");
    expect(normalizeIndicDigits("२०")).toBe("20");
    expect(normalizeIndicDigits("೧೫")).toBe("15");
    expect(normalizeIndicDigits("45")).toBe("45");
    expect(normalizeIndicDigits("abc")).toBe("abc");
  });

  it("formats numbers, dates, IST times, and mm:ss durations for Bengali", () => {
    expect(formatNumber(30, "bn")).toBe("৩০");
    expect(formatDurationMMSS(125_000, "bn")).toBe("২:০৫");
    expect(formatDurationMMSS(125_000, "en")).toBe("2:05");
    expect(BENGALI_RE.test(formatDate("2026-12-27", "bn"))).toBe(true);
    expect(formatTimeIST(Date.parse("2026-12-27T01:00:00Z"), "bn").length).toBeGreaterThan(0);
    expect(formatDateTimeIST("2026-12-27T01:00:00Z", "bn").length).toBeGreaterThan(0);
    expect(formatTimeDisplay("06:30", "bn")).toBe("সকাল ৬:৩০");
    expect(formatTimeDisplay("17:00", "bn")).toBe("বিকেল ৫:০০");
  });
});

describe("Phase 5A — Welcome, voice validation, confirmations & zero-credit API checks", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubGlobal("fetch", blockedFetch);
    vi.clearAllMocks();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("generates all 12 greeting IDs across en, hi, kn, bn", () => {
    const ids = new Set<string>();
    for (const lang of SUPPORTED_LANGS) {
      for (const hour of [6, 13, 19]) {
        ids.add(greetingId(lang, new Date(2026, 11, 27, hour)));
      }
    }
    expect(ids.size).toBe(12);
    expect(ids.has("bn-morning")).toBe(true);
    expect(ids.has("bn-afternoon")).toBe(true);
    expect(ids.has("bn-evening")).toBe(true);
  });

  it("builds accurate Bengali confirmation sentences without inventing missing durations", () => {
    expect(
      buildConfirmationText("bn", [{ activity: "walk", day: "today", minutes: 30 }]),
    ).toBe("আপনি আজ ৩০ মিনিট হেঁটেছেন। এটা কি ঠিক?");

    expect(
      buildConfirmationText("bn", [{ activity: "yoga", day: "yesterday", minutes: null }]),
    ).toBe("আপনি গতকাল যোগব্যায়াম করেছেন। এটা কি ঠিক?");

    const multi = buildConfirmationText("bn", [
      { activity: "walk", day: "today", minutes: 20 },
      { activity: "badminton", day: "today", minutes: null },
    ]);
    expect(multi).toContain("২০ মিনিট হেঁটেছেন");
    expect(multi).toContain("ব্যাডমিন্টন খেলেছেন");
    expect(multi).not.toMatch(/(^|\s)০ মিনিট/);
    expect(multi).not.toMatch(/ব্যাডমিন্টন.*মিনিট/);

    const mixed = buildConfirmationText("bn", [
      { activity: "cycling", day: "today", minutes: 15 },
      { activity: "table_tennis", day: "yesterday", minutes: null },
    ]);
    expect(mixed).toContain("আজ");
    expect(mixed).toContain("গতকাল");
    expect(mixed).toContain("সাইকেল চালিয়েছেন");
    expect(mixed).toContain("টেবিল টেনিস খেলেছেন");

    expect(
      validateSpeakRequest({
        type: "activity_confirmation",
        lang: "bn",
        entries: [{ activity: "other", day: "today", minutes: 10 }],
      }).ok,
    ).toBe(true);
  });

  it("accepts Bengali POST /api/speak with mocked Bulbul v3 transport and fails closed when disabled", async () => {
    const { POST } = await import("../../app/api/speak/route");
    const req = () =>
      new Request("http://localhost/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json", "sec-fetch-site": "same-origin" },
        body: JSON.stringify({
          type: "activity_confirmation",
          lang: "bn",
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
      language_code: "bn-IN",
      text: "আপনি আজ ৩০ মিনিট হেঁটেছেন। এটা কি ঠিক?",
    });
  });

  it("validates synthetic Bengali intent responses and deterministic progress calculations", () => {
    // 1. 30 min walk today
    expect(
      validateVoiceResponse({
        intent: "log",
        entries: [{ activity: "walk", day: "today", minutes: 30 }],
        activity: null,
        query: null,
      }),
    ).toMatchObject({ intent: "log", entries: [{ activity: "walk", day: "today", minutes: 30 }] });

    // 2. Yoga yesterday without duration
    expect(
      validateVoiceResponse({
        intent: "log",
        entries: [{ activity: "yoga", day: "yesterday", minutes: null }],
        activity: null,
        query: null,
      }),
    ).toMatchObject({ intent: "log", entries: [{ activity: "yoga", day: "yesterday", minutes: null }] });

    // 3. Health fallback blocks any invented log entries or advice text
    expect(
      validateVoiceResponse({
        intent: "health",
        entries: [{ activity: "walk", day: "today", minutes: 10 }],
        advice: "Take pills",
      }),
    ).toEqual({ intent: "health", entries: [], activity: null, query: null, period: "today" });

    // 4. Deterministic progress calculation in local logs
    const logs = [
      { activity: "walk" as const, date: "2026-12-26", minutes: 20 },
      { activity: "yoga" as const, date: "2026-12-27", minutes: 15 },
    ];
    expect(computeProgressValue(logs, "2026-12-27", "active_days_this_week")).toBe(2);
    expect(computeProgressValue(logs, "2026-12-27", "minutes_today")).toBe(15);
  });
});

describe("Phase 5A — Mayura restrictions, Bengali narration fallback, and validator", () => {
  it("keeps Mayura restricted to hi <-> kn and shows unavailable notice for Bengali viewers", async () => {
    expect(isSupportedAnnouncementLang("bn")).toBe(true);
    expect(isSupportedTranslationDirection("hi", "kn")).toBe(true);
    expect(isSupportedTranslationDirection("kn", "hi")).toBe(true);
    expect(isMayuraPairSupported("bn", "hi")).toBe(false);
    expect(isMayuraPairSupported("hi", "bn")).toBe(false);
    expect(isMayuraPairSupported("bn", "kn")).toBe(false);
    expect(isMayuraPairSupported("kn", "bn")).toBe(false);
    expect(getMayuraTargetFor("bn")).toBeNull();
    expect(validateTranslatedOutput("আজ ৬টা", "আজ ৬টা", "bn").ok).toBe(true);
    expect(validateTranslatedOutput("আজ ৬টা", "today 6", "bn").ok).toBe(false);

    const res = await createAnnouncementWithTranslation({
      input: { groupId: "g1", originalText: "কাল সকাল ৬টায় দেখা হবে।", sourceLanguage: "bn" },
      actor: { id: "org-1", name: "Ananya", role: "organiser" },
      translator: new MockAnnouncementTranslator(),
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.announcement.translationStatus).toBe("unavailable");
      expect(res.announcement.originalText).toBe("কাল সকাল ৬টায় দেখা হবে।");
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
      "bn",
      false,
    );
    expect(view.text).toBe("कल सुबह 6 बजे पार्क में मिलते हैं।");
    expect(view.showingTranslation).toBe(false);
    expect(view.translationUnavailableForViewer).toBe(true);
  });

  it("never falls back across languages for missing Bengali exercise narration and preserves 3-language manifests", () => {
    const ex = EXERCISE_CATALOG[0];
    expect(resolveNarrationAsset(ex, ex.steps[0].id, "bn")).toBeNull();
    expect(resolveStartNarrationQueue(ex, "bn")).toEqual([]);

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

  it("validates Bengali script and left/right preservation in guide scripts", () => {
    expect(
      validateGuideScript(
        ["Raise your right hand gently."],
        [{ tone: "calm", text: "আপনার ডান হাত ধীরে তুলুন।" }],
        "bn",
      ).valid,
    ).toBe(true);

    expect(
      validateGuideScript(
        ["Raise your right hand gently."],
        [{ tone: "calm", text: "আপনার বাম হাত ধীরে তুলুন।" }],
        "bn",
      ).valid,
    ).toBe(false);

    expect(
      validateGuideScript(
        ["Raise your right hand gently."],
        [{ tone: "calm", text: "Raise your right hand gently." }],
        "bn",
      ).valid,
    ).toBe(false);
  });
});
