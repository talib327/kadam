import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  getGuideMediaContentType,
  isAllowedGuideId,
  isAllowedGuideMediaFile,
  isLocalMediaReviewEnabled,
  isLoopbackRequest,
  parseByteRange,
  resolveStagedGuideMediaPath,
} from "@/lib/exercise/localMediaGuard";
import {
  filterVideoGuides,
  findActiveReviewedStep,
  getGuideMediaUrl,
  resolveDisplayedVideoGuide,
  VIDEO_GUIDE_IDS,
  VIDEO_GUIDES,
  type VideoGuideStepSlot,
} from "@/lib/exercise/videoGuides";
import { SUPPORTED_LANGS } from "@/lib/i18n/languages";
import { BATCH45_MESSAGES } from "@/messages/batch45";

describe("Batch 4.5 — local media route guards & allowlists", () => {
  it("allows only the 21 known guide IDs and 4 exact asset filenames", () => {
    expect(VIDEO_GUIDE_IDS).toHaveLength(21);
    for (const id of VIDEO_GUIDE_IDS) {
      expect(isAllowedGuideId(id)).toBe(true);
    }
    expect(isAllowedGuideId("unknown-pose")).toBe(false);
    expect(isAllowedGuideId("../secret")).toBe(false);

    expect(isAllowedGuideMediaFile("poster.jpg")).toBe(true);
    expect(isAllowedGuideMediaFile("en.mp4")).toBe(true);
    expect(isAllowedGuideMediaFile("hi.mp4")).toBe(true);
    expect(isAllowedGuideMediaFile("kn.mp4")).toBe(true);
    expect(isAllowedGuideMediaFile("bn.mp4")).toBe(false);
    expect(isAllowedGuideMediaFile("ATTRIBUTION.md")).toBe(false);
    expect(isAllowedGuideMediaFile("../poster.jpg")).toBe(false);

    expect(getGuideMediaContentType("poster.jpg")).toBe("image/jpeg");
    expect(getGuideMediaContentType("en.mp4")).toBe("video/mp4");
  });

  it("enforces strict containment under media-staging/guides/", () => {
    const base = path.resolve("C:/fake-kadam");
    const ok = resolveStagedGuideMediaPath("mountain-pose", "poster.jpg", base);
    expect(ok).toBe(path.resolve(base, "media-staging", "guides", "mountain-pose", "poster.jpg"));

    expect(resolveStagedGuideMediaPath("../../etc", "poster.jpg", base)).toBeNull();
    expect(resolveStagedGuideMediaPath("mountain-pose", "../../.env.local", base)).toBeNull();
    expect(resolveStagedGuideMediaPath("mountain-pose/extra", "poster.jpg", base)).toBeNull();
    expect(resolveStagedGuideMediaPath("mountain-pose", "secret.mp4", base)).toBeNull();
  });

  it("fails closed unless NODE_ENV=development AND KADAM_LOCAL_MEDIA_REVIEW=true", () => {
    expect(isLocalMediaReviewEnabled({ NODE_ENV: "production", KADAM_LOCAL_MEDIA_REVIEW: "true" })).toBe(false);
    expect(isLocalMediaReviewEnabled({ NODE_ENV: "test", KADAM_LOCAL_MEDIA_REVIEW: "true" })).toBe(false);
    expect(isLocalMediaReviewEnabled({ NODE_ENV: "development" })).toBe(false);
    expect(isLocalMediaReviewEnabled({ NODE_ENV: "development", KADAM_LOCAL_MEDIA_REVIEW: "false" })).toBe(false);
    expect(isLocalMediaReviewEnabled({ NODE_ENV: "development", KADAM_LOCAL_MEDIA_REVIEW: "true" })).toBe(true);
    expect(isLocalMediaReviewEnabled({ NODE_ENV: "development", KADAM_LOCAL_MEDIA_REVIEW: "true " })).toBe(true);
    expect(isLocalMediaReviewEnabled({ NODE_ENV: "production", KADAM_LOCAL_MEDIA_REVIEW: "true " })).toBe(false);
  });

  it("rejects non-loopback Host, Origin, Referer, and proxy forwarding headers", () => {
    expect(isLoopbackRequest(new Headers({ host: "127.0.0.1:3000" }))).toBe(true);
    expect(isLoopbackRequest(new Headers({ host: "localhost:3000", origin: "http://localhost:3000" }))).toBe(true);
    expect(isLoopbackRequest(new Headers({ host: "[::1]:3000" }))).toBe(true);

    expect(isLoopbackRequest(new Headers({ host: "example.com" }))).toBe(false);
    expect(isLoopbackRequest(new Headers({ host: "127.0.0.1:3000", origin: "https://evil.example" }))).toBe(false);
    expect(isLoopbackRequest(new Headers({ host: "127.0.0.1:3000", referer: "https://evil.example/page" }))).toBe(false);
    expect(isLoopbackRequest(new Headers({ host: "127.0.0.1:3000", "x-forwarded-host": "evil.example" }))).toBe(false);
    expect(isLoopbackRequest(new Headers({ host: "127.0.0.1:3000", "x-real-ip": "203.0.113.5" }))).toBe(false);
    expect(isLoopbackRequest(new Headers({ host: "127.0.0.1:3000", "x-forwarded-for": "203.0.113.5, 127.0.0.1" }))).toBe(false);
  });

  it("parses HTTP Range headers accurately for MP4 seeking", () => {
    expect(parseByteRange(null, 1000)).toEqual({ kind: "none" });
    expect(parseByteRange("bytes=0-99", 1000)).toEqual({ kind: "valid", start: 0, end: 99 });
    expect(parseByteRange("bytes=500-", 1000)).toEqual({ kind: "valid", start: 500, end: 999 });
    expect(parseByteRange("bytes=-100", 1000)).toEqual({ kind: "valid", start: 900, end: 999 });
    expect(parseByteRange("bytes=1000-1200", 1000)).toEqual({ kind: "invalid" });
    expect(parseByteRange("bytes=500-200", 1000)).toEqual({ kind: "invalid" });
    expect(parseByteRange("items=0-10", 1000)).toEqual({ kind: "invalid" });
    expect(parseByteRange("bytes=0-10", 0)).toEqual({ kind: "invalid" });
  });
});

describe("Batch 4.5 — guide groups, displayed-order voice resolution, and synthetic step sync", () => {
  it("groups 15 yoga and 6 exercise guides cleanly and preserves provisional status", () => {
    const yoga = VIDEO_GUIDES.filter((g) => g.guideGroup === "yoga");
    const ex = VIDEO_GUIDES.filter((g) => g.guideGroup === "exercise");
    expect(yoga).toHaveLength(15);
    expect(ex).toHaveLength(6);
    expect(VIDEO_GUIDES.every((g) => g.reviewStatus === "provisional")).toBe(true);
    expect(VIDEO_GUIDES.every((g) => g.isPubliclyServed === false)).toBe(true);
    expect(VIDEO_GUIDES.every((g) => g.orderedSteps === undefined)).toBe(true);
  });

  it("builds dev preview URLs only when enabled and supports future approvedPublicBaseUrl", () => {
    const mountain = VIDEO_GUIDES[0];
    expect(getGuideMediaUrl(mountain, "poster.jpg", false)).toBeUndefined();
    expect(getGuideMediaUrl(mountain, "poster.jpg", true)).toBe("/api/dev/guide-media/mountain-pose/poster.jpg");
    expect(
      getGuideMediaUrl(
        { ...mountain, approvedPublicBaseUrl: "/guides/" },
        "en.mp4",
        false,
      ),
    ).toBe("/guides/mountain-pose/en.mp4");
  });

  it("filters and resolves voice selection strictly against visible displayed order", () => {
    const exercises = filterVideoGuides(VIDEO_GUIDES, "exercise", "", "en");
    expect(exercises).toHaveLength(6);
    // Position 1 of filtered Exercise group is seated-knee-extensions (NOT mountain-pose!)
    const first = resolveDisplayedVideoGuide(exercises, { lang: "en", position: 1 });
    expect(first).toEqual({ kind: "unique", guide: exercises[0] });
    expect(exercises[0].id).toBe("seated-knee-extensions");

    // Asking for Mountain Pose while filtered to Exercise must return none.
    expect(resolveDisplayedVideoGuide(exercises, { lang: "en", query: "Mountain Pose" })).toEqual({ kind: "none" });

    // Hindi alias matching works on full catalog.
    const hiMatch = resolveDisplayedVideoGuide(VIDEO_GUIDES, { lang: "hi", query: "ताड़ासन" });
    expect(hiMatch.kind === "unique" ? hiMatch.guide.id : null).toBe("mountain-pose");
  });

  it("demonstrates future timestamped step synchronization strictly with synthetic fixture", () => {
    const fixture: readonly VideoGuideStepSlot[] = [
      { id: "s1", localizedReviewedInstruction: { en: "Synthetic step 1" }, startTime: 0, endTime: 10 },
      { id: "s2", localizedReviewedInstruction: { en: "Synthetic step 2" }, startTime: 10, endTime: 25 },
    ];
    expect(findActiveReviewedStep(undefined, 5)).toBeNull();
    expect(findActiveReviewedStep(fixture, 4.2)?.id).toBe("s1");
    expect(findActiveReviewedStep(fixture, 12.5)?.id).toBe("s2");
    expect(findActiveReviewedStep(fixture, 30)).toBeNull();
  });
});

describe("Batch 4.5 — 11-language localization parity", () => {
  it("defines every BATCH45_MESSAGES key with non-empty text across all 11 languages", () => {
    const refKeys = Object.keys(BATCH45_MESSAGES.en) as Array<keyof typeof BATCH45_MESSAGES.en>;
    expect(SUPPORTED_LANGS).toHaveLength(11);
    for (const lang of SUPPORTED_LANGS) {
      const dict = BATCH45_MESSAGES[lang];
      for (const key of refKeys) {
        const value = dict[key];
        expect(value, `${lang}.${key} should be defined`).toBeDefined();
        if (typeof value === "function") {
          const out =
            key === "playAria"
              ? (value as (name: string) => string)("Mountain Pose")
              : (value as (n: number) => string)(21);
          expect(out.trim().length, `${lang}.${key}() should be non-empty`).toBeGreaterThan(0);
        } else {
          expect((value as string).trim().length, `${lang}.${key} should be non-empty`).toBeGreaterThan(0);
        }
      }
    }
  });
});
