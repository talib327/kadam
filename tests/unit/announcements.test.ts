import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as announcementsPost } from "../../app/api/announcements/route";
import { MockAnnouncementRepository } from "../../lib/announcements/mockRepository";
import {
  canCreateAnnouncement,
  canReadAnnouncements,
  createAnnouncementWithTranslation,
  inFlightTranslationCount,
  InMemoryQuotaStore,
  resolveAnnouncementDisplay,
  translateAnnouncementOnce,
} from "../../lib/announcements/service";
import { MayuraAnnouncementTranslator } from "../../lib/announcements/mayuraTranslator";
import { MockAnnouncementTranslator } from "../../lib/announcements/translator";
import {
  ANNOUNCEMENT_MAX_CHARS,
  type Announcement,
  type AnnouncementTranslator,
} from "../../lib/announcements/types";
import {
  isSupportedTranslationDirection,
  validateAnnouncementInput,
  validateTranslatedOutput,
} from "../../lib/announcements/validation";

const { sdkTranslate } = vi.hoisted(() => ({ sdkTranslate: vi.fn() }));
vi.mock("sarvamai", () => ({
  SarvamAIClient: class {
    text = { translate: sdkTranslate };
  },
}));

const blockedFetch = vi.fn(async (input: RequestInfo | URL) => {
  throw new Error(`Unexpected external request blocked: ${String(input)}`);
});

describe("Phase 3A Announcements — permissions, translation, quota, safety", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", blockedFetch);
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("1–5: enforces organiser, approved, pending, and outsider role rules in mock mode", async () => {
    expect(canCreateAnnouncement("organiser")).toBe(true);
    expect(canCreateAnnouncement("approved")).toBe(false);
    expect(canCreateAnnouncement("pending")).toBe(false);
    expect(canCreateAnnouncement("none")).toBe(false);

    expect(canReadAnnouncements("organiser")).toBe(true);
    expect(canReadAnnouncements("approved")).toBe(true);
    expect(canReadAnnouncements("pending")).toBe(false);
    expect(canReadAnnouncements("none")).toBe(false);

    const translator = new MockAnnouncementTranslator();
    const ok = await createAnnouncementWithTranslation({
      input: {
        groupId: "demo-morning-walk",
        originalText: "कल सुबह 6 बजे पार्क में मिलते हैं।",
        sourceLanguage: "hi",
      },
      actor: { id: "org-1", name: "Ramesh (Demo)", role: "organiser" },
      translator,
    });
    expect(ok.ok).toBe(true);

    for (const role of ["approved", "pending", "none"] as const) {
      const denied = await createAnnouncementWithTranslation({
        input: {
          groupId: "demo-morning-walk",
          originalText: "कल सुबह 6 बजे पार्क में मिलते हैं।",
          sourceLanguage: "hi",
        },
        actor: { id: "u-2", name: "Member", role },
        translator,
      });
      expect(denied).toEqual({ ok: false, error: "forbidden" });
    }
  });

  it("6–9: handles hi->kn, kn->hi, same-language skip, and preserves original text", async () => {
    const translator = new MockAnnouncementTranslator();

    const hiRes = await createAnnouncementWithTranslation({
      input: {
        groupId: "g1",
        originalText: "कल सुबह 6 बजे पार्क में मिलते हैं।",
        sourceLanguage: "hi",
      },
      actor: { id: "org-1", name: "Ramesh", role: "organiser" },
      translator,
    });
    expect(hiRes.ok).toBe(true);
    if (hiRes.ok) {
      expect(hiRes.announcement.originalText).toBe("कल सुबह 6 बजे पार्क में मिलते हैं।");
      expect(hiRes.announcement.translations.kn).toBe("ನಾಳೆ ಬೆಳಿಗ್ಗೆ 6 ಗಂಟೆಗೆ ಉದ್ಯಾನವನದಲ್ಲಿ ಭೇಟಿಯಾಗೋಣ.");
      expect(hiRes.announcement.translationStatus).toBe("translated");
    }

    const knRes = await createAnnouncementWithTranslation({
      input: {
        groupId: "g1",
        originalText: "ನಾಳೆ ಬೆಳಿಗ್ಗೆ 6 ಗಂಟೆಗೆ ಉದ್ಯಾನವನದಲ್ಲಿ ಭೇಟಿಯಾಗೋಣ.",
        sourceLanguage: "kn",
      },
      actor: { id: "org-1", name: "Lakshmi", role: "organiser" },
      translator,
    });
    expect(knRes.ok).toBe(true);
    if (knRes.ok) {
      expect(knRes.announcement.translations.hi).toBe("कल सुबह 6 बजे पार्क में मिलते हैं।");
      expect(knRes.announcement.translationStatus).toBe("translated");
    }

    // Same-language translation skipped
    const spyTranslator: AnnouncementTranslator = {
      isMock: true,
      translate: vi.fn(async () => ({ ok: true as const, translatedText: "ignored" })),
    };
    const base: Announcement = {
      id: "a1",
      groupId: "g1",
      authorId: "org-1",
      authorName: "Ramesh",
      originalText: "कल सुबह 6 बजे मिलते हैं।",
      sourceLanguage: "hi",
      translations: {},
      createdAt: new Date().toISOString(),
      translationStatus: "pending",
      isDemo: true,
    };
    const same = await translateAnnouncementOnce({
      announcement: base,
      targetLanguage: "hi",
      translator: spyTranslator,
    });
    expect(same).toBe(base);
    expect(spyTranslator.translate).not.toHaveBeenCalled();

    // Unsupported English announcement direction is skipped cleanly
    expect(isSupportedTranslationDirection("en", "hi")).toBe(false);
    expect(isSupportedTranslationDirection("hi", "en")).toBe(false);
    expect(isSupportedTranslationDirection("hi", "kn")).toBe(true);
    expect(isSupportedTranslationDirection("kn", "hi")).toBe(true);
  });

  it("handles synthetic safety fixtures (AM/PM, cancelled vs postponed, dates, numbers, mixed text)", async () => {
    const translator = new MockAnnouncementTranslator();
    const cases: Array<{ src: "hi" | "kn"; tgt: "hi" | "kn"; text: string }> = [
      { src: "hi", tgt: "kn", text: "आज शाम 6 बजे बैठक है, सुबह 6 बजे नहीं।" },
      { src: "hi", tgt: "kn", text: "आज की सैर रद्द कर दी गई है।" },
      { src: "hi", tgt: "kn", text: "कल का योग सुबह 7 बजे तक स्थगित किया गया है।" },
      { src: "hi", tgt: "kn", text: "28 तारीख को सुबह 6:30 बजे Gandhi Nagar Park में 10 लोग मिलेंगे।" },
      { src: "hi", tgt: "kn", text: "आज की walk सुबह 6 बजे main gate से शुरू होगी।" },
      { src: "kn", tgt: "hi", text: "ಇಂದಿನ ಬ್ಯಾಡ್ಮಿಂಟನ್ ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ." },
      { src: "kn", tgt: "hi", text: "ನಾಳೆಯ ನಡಿಗೆ 7:15 ಕ್ಕೆ ಮುಂದೂಡಲಾಗಿದೆ." },
      { src: "kn", tgt: "hi", text: "ಇಂದಿನ yoga ತರಗತಿ Shanti Puram ನಲ್ಲಿ 15 ಜನರಿಗೆ ಇದೆ." },
    ];
    for (const c of cases) {
      const res = await translator.translate({
        text: c.text,
        sourceLanguage: c.src,
        targetLanguage: c.tgt,
      });
      expect(res.ok).toBe(true);
    }

    // Unknown messages return unavailable instead of fabricating output
    const unknown = await translator.translate({
      text: "अज्ञात नया संदेश",
      sourceLanguage: "hi",
      targetLanguage: "kn",
    });
    expect(unknown.ok).toBe(false);
  });

  it("10–13: reuses stored translation, view original makes 0 calls, prevents duplicates, deduplicates concurrent calls", async () => {
    const spyTranslate = vi.fn(async () => ({
      ok: true as const,
      translatedText: "ನಾಳೆ ಬೆಳಿಗ್ಗೆ 6 ಗಂಟೆಗೆ ಉದ್ಯಾನವನದಲ್ಲಿ ಭೇಟಿಯಾಗೋಣ.",
    }));
    const translator: AnnouncementTranslator = { isMock: true, translate: spyTranslate };

    const ann: Announcement = {
      id: "ann-reuse",
      groupId: "g-a",
      authorId: "org-1",
      authorName: "Ramesh",
      originalText: "कल सुबह 6 बजे पार्क में मिलते हैं।",
      sourceLanguage: "hi",
      translations: {},
      createdAt: new Date().toISOString(),
      translationStatus: "pending",
      isDemo: true,
    };

    // Concurrent calls for the same group + announcement + target dedupe to 1
    const [r1, r2] = await Promise.all([
      translateAnnouncementOnce({ announcement: ann, targetLanguage: "kn", translator }),
      translateAnnouncementOnce({ announcement: ann, targetLanguage: "kn", translator }),
    ]);
    expect(spyTranslate).toHaveBeenCalledTimes(1);
    expect(inFlightTranslationCount()).toBe(0);
    expect(r1.translations.kn).toBe(r2.translations.kn);

    // Subsequent reuse hits stored translation (still 1 call total)
    await translateAnnouncementOnce({ announcement: r1, targetLanguage: "kn", translator });
    expect(spyTranslate).toHaveBeenCalledTimes(1);

    // View original / view translation toggle never triggers translation
    const originalView = resolveAnnouncementDisplay(r1, "kn", true);
    expect(originalView.text).toBe(ann.originalText);
    expect(originalView.showingTranslation).toBe(false);
    const transView = resolveAnnouncementDisplay(r1, "kn", false);
    expect(transView.text).toBe(r1.translations.kn);
    expect(transView.showingTranslation).toBe(true);
    expect(spyTranslate).toHaveBeenCalledTimes(1);

    // Duplicate submission prevented within 60 s
    const now = new Date("2026-12-27T06:00:00Z");
    const dup = await createAnnouncementWithTranslation({
      input: { groupId: "g-a", originalText: ann.originalText, sourceLanguage: "hi" },
      actor: { id: "org-1", name: "Ramesh", role: "organiser" },
      translator,
      existingInGroup: [{ ...ann, createdAt: now.toISOString() }],
      now,
    });
    expect(dup).toEqual({ ok: false, error: "duplicate" });
  });

  it("14–17: validates empty, whitespace, oversized, invalid language, and invalid group IDs", () => {
    expect(validateAnnouncementInput({ groupId: "g1", originalText: "", sourceLanguage: "hi" })).toEqual({
      ok: false,
      error: "empty_text",
    });
    expect(validateAnnouncementInput({ groupId: "g1", originalText: "   \n ", sourceLanguage: "hi" })).toEqual({
      ok: false,
      error: "empty_text",
    });
    expect(
      validateAnnouncementInput({
        groupId: "g1",
        originalText: "अ".repeat(ANNOUNCEMENT_MAX_CHARS + 1),
        sourceLanguage: "hi",
      }),
    ).toEqual({ ok: false, error: "too_long" });
    expect(
      validateAnnouncementInput({
        groupId: "g1",
        originalText: "Hello",
        sourceLanguage: "fr" as "en",
      }),
    ).toEqual({ ok: false, error: "invalid_language" });
    expect(
      validateAnnouncementInput({
        groupId: "../bad/id",
        originalText: "Hello",
        sourceLanguage: "en",
      }),
    ).toEqual({ ok: false, error: "invalid_group" });
  });

  it("18–20: handles malformed output, timeout, and disabled Mayura translator safely", async () => {
    // Structural validator drops wrong script or changed numbers
    expect(validateTranslatedOutput("सुबह 6 बजे", "morning 7 pm", "kn").ok).toBe(false);
    expect(validateTranslatedOutput("सुबह 6 बजे", "ಬೆಳಿಗ್ಗೆ 7 ಗಂಟೆ", "kn").ok).toBe(false);
    expect(validateTranslatedOutput("सुबह 6 बजे", "ಬೆಳಿಗ್ಗೆ 6 ಗಂಟೆ", "kn").ok).toBe(true);

    // Disabled by default (never calls SDK)
    const mayura = new MayuraAnnouncementTranslator();
    vi.stubEnv("SARVAM_API_KEY", "fake");
    vi.stubEnv("SARVAM_MAYURA_ENABLED", "false");
    expect(
      await mayura.translate({ text: "कल मिलते हैं।", sourceLanguage: "hi", targetLanguage: "kn" }),
    ).toEqual({ ok: false, reason: "disabled" });
    expect(sdkTranslate).not.toHaveBeenCalled();

    // Enabled with mocked SDK -> verifies mayura:v1 parameters & zero retries
    vi.stubEnv("SARVAM_MAYURA_ENABLED", "true");
    sdkTranslate.mockResolvedValueOnce({
      translated_text: "ನಾಳೆ ಬೆಳಿಗ್ಗೆ 6 ಗಂಟೆಗೆ ಭೇಟಿಯಾಗೋಣ.",
    });
    const okRes = await mayura.translate({
      text: "कल सुबह 6 बजे मिलते हैं।",
      sourceLanguage: "hi",
      targetLanguage: "kn",
    });
    expect(okRes.ok).toBe(true);
    expect(sdkTranslate.mock.calls[0][0]).toEqual({
      input: "कल सुबह 6 बजे मिलते हैं।",
      source_language_code: "hi-IN",
      target_language_code: "kn-IN",
      model: "mayura:v1",
      mode: "formal",
      numerals_format: "international",
    });
    expect(sdkTranslate.mock.calls[0][1]).toMatchObject({ maxRetries: 0 });

    // Provider timeout preserves original via service
    sdkTranslate.mockRejectedValueOnce(new DOMException("Timed out", "TimeoutError"));
    const timedOut = await createAnnouncementWithTranslation({
      input: { groupId: "g1", originalText: "कल मिलते हैं।", sourceLanguage: "hi" },
      actor: { id: "org-1", name: "Ramesh", role: "organiser" },
      translator: mayura,
    });
    expect(timedOut.ok).toBe(true);
    if (timedOut.ok) {
      expect(timedOut.announcement.originalText).toBe("कल मिलते हैं।");
      expect(timedOut.announcement.translationStatus).toBe("unavailable");
    }

    // Malformed response handled cleanly
    sdkTranslate.mockResolvedValueOnce({ translated_text: 12345 });
    const bad = await mayura.translate({ text: "कल मिलते हैं।", sourceLanguage: "hi", targetLanguage: "kn" });
    expect(bad).toEqual({ ok: false, reason: "invalid_output" });
  });

  it("21: enforces five announcements per organiser per IST day in mock quota store", async () => {
    const quota = new InMemoryQuotaStore();
    const translator = new MockAnnouncementTranslator();
    const now = new Date("2026-12-27T06:00:00Z");

    for (let i = 1; i <= 5; i++) {
      const res = await createAnnouncementWithTranslation({
        input: { groupId: "g1", originalText: `अपडेट ${i}`, sourceLanguage: "hi" },
        actor: { id: "org-1", name: "Ramesh", role: "organiser" },
        translator,
        quotaStore: quota,
        now,
      });
      expect(res.ok).toBe(true);
    }

    const sixth = await createAnnouncementWithTranslation({
      input: { groupId: "g1", originalText: "अपडेट 6", sourceLanguage: "hi" },
      actor: { id: "org-1", name: "Ramesh", role: "organiser" },
      translator,
      quotaStore: quota,
      now,
    });
    expect(sixth).toEqual({ ok: false, error: "quota_exceeded" });

    // Different organiser still has their own quota
    const otherOrg = await createAnnouncementWithTranslation({
      input: { groupId: "g2", originalText: "अपडेट 1", sourceLanguage: "hi" },
      actor: { id: "org-2", name: "Meera", role: "organiser" },
      translator,
      quotaStore: quota,
      now,
    });
    expect(otherOrg.ok).toBe(true);
  });

  it("22–23: preserves plain text safely and isolates announcements across groups", () => {
    const repo = new MockAnnouncementRepository();
    const htmlPayload = "<img src=x onerror=alert(1)> कल मिलते हैं।";
    repo.add({
      id: "a-html",
      groupId: "group-a",
      authorId: "org-1",
      authorName: "Ramesh",
      originalText: htmlPayload,
      sourceLanguage: "hi",
      translations: {},
      createdAt: new Date().toISOString(),
      translationStatus: "unavailable",
      isDemo: true,
    });
    expect(repo.listForGroup("group-a")[0].originalText).toBe(htmlPayload);
    expect(repo.listForGroup("group-b").some((i) => i.id === "a-html")).toBe(false);
  });

  it("24–25: production POST /api/announcements fails closed (503) and blocks external fetch", async () => {
    const res = await announcementsPost();
    expect(res.status).toBe(503);
    expect(res.headers.get("Cache-Control")).toBe("no-store, private");
    expect(blockedFetch).not.toHaveBeenCalled();
  });
});
