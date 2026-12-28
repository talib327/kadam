import type { Activity, Lang } from "@/lib/types";

export type VideoGuideAudioLang = "en" | "hi" | "kn";
export type VideoGuideGroup = "yoga" | "exercise";

/**
 * Structured step slot for future reviewed, timestamped guided narration.
 * NOTE: Akash's `guides/scripts.json` contains unreviewed ordered text+tone ONLY
 * (zero verified `startTime`/`endTime` timestamps, zero teacher/physio approval).
 * Leave `orderedSteps` undefined until genuine reviewed timing exists.
 */
export type VideoGuideStepSlot = {
  id: string;
  localizedReviewedInstruction: Partial<Record<Lang, string>>;
  startTime: number;
  endTime: number;
  approvedAudioReference?: Partial<Record<Lang, string>>;
};

export type VideoGuide = {
  id: string;
  activity: Activity;
  guideGroup: VideoGuideGroup;
  estimatedMinutes: number;
  name: Record<VideoGuideAudioLang, string>;
  aliases: readonly string[];
  /** Exact languages with prepared narration assets (other 8 interface languages must choose manually). */
  availableAudioLangs: readonly VideoGuideAudioLang[];
  /** Strictly provisional until native-speaker, yoga-teacher, and physiotherapist reviews finish. */
  reviewStatus: "provisional";
  /** Attribution to teammate Akash (Kadam team repo). */
  attribution: "Akash (Kadam team project)";
  /** True ONLY once files are formally reviewed and promoted from media-staging/guides/ into public/guides/. */
  isPubliclyServed: false;
  stagingPath: string;
  /** Optional future approved public base URL (unset while provisional). */
  approvedPublicBaseUrl?: string;
  /** Optional future reviewed step metadata (undefined while timestamps are pending). */
  orderedSteps?: readonly VideoGuideStepSlot[];
};

const RAW_VIDEO_GUIDES: ReadonlyArray<{
  id: string;
  activity: Activity;
  guideGroup: VideoGuideGroup;
  estimatedMinutes: number;
  name: Record<VideoGuideAudioLang, string>;
  aliases: readonly string[];
}> = [
  { id: "mountain-pose", activity: "yoga", guideGroup: "yoga", estimatedMinutes: 1, name: { en: "Mountain Pose", hi: "ताड़ासन", kn: "ತಾಡಾಸನ" }, aliases: ["mountain", "tadasana", "tada-asana", "ताड़ासन", "ತಾಡಾಸನ"] },
  { id: "child-pose", activity: "yoga", guideGroup: "yoga", estimatedMinutes: 1, name: { en: "Child Pose", hi: "बालासन", kn: "ಬಾಲಾಸನ" }, aliases: ["child", "balasana", "bala-asana", "बालासन", "ಬಾಲಾಸನ"] },
  { id: "wind-releasing-pose", activity: "yoga", guideGroup: "yoga", estimatedMinutes: 1, name: { en: "Wind-releasing Pose", hi: "पवनमुक्तासन", kn: "ಪವನಮುಕ್ತಾಸನ" }, aliases: ["wind", "pavanamuktasana", "pavana-mukta-asana", "पवनमुक्तासन", "ಪವನಮುಕ್ತಾಸನ"] },
  { id: "corpse-pose", activity: "yoga", guideGroup: "yoga", estimatedMinutes: 1, name: { en: "Corpse Pose", hi: "शवासन", kn: "ಶವಾಸನ" }, aliases: ["corpse", "shavasana", "shava-asana", "शवासन", "ಶವಾಸನ"] },
  { id: "diamond-pose", activity: "yoga", guideGroup: "yoga", estimatedMinutes: 1, name: { en: "Diamond Pose", hi: "वज्रासन", kn: "ವಜ್ರಾಸನ" }, aliases: ["diamond", "vajrasana", "वज्रासन", "ವಜ್ರಾಸನ"] },
  { id: "accomplished-pose", activity: "yoga", guideGroup: "yoga", estimatedMinutes: 1, name: { en: "Accomplished Pose", hi: "सिद्धासन", kn: "ಸಿದ್ಧಾಸನ" }, aliases: ["accomplished", "siddhasana", "सिद्धासन", "ಸಿದ್ಧಾಸನ"] },
  { id: "hero-pose", activity: "yoga", guideGroup: "yoga", estimatedMinutes: 1, name: { en: "Hero Pose", hi: "वीरासन", kn: "ವೀರಾಸನ" }, aliases: ["hero", "virasana", "वीरासन", "ವೀರಾಸನ"] },
  { id: "lion-pose", activity: "yoga", guideGroup: "yoga", estimatedMinutes: 1, name: { en: "Lion Pose", hi: "सिंहासन", kn: "ಸಿಂಹಾಸನ" }, aliases: ["lion", "simhasana", "सिंहासन", "ಸಿಂಹಾಸನ"] },
  { id: "triangle-pose", activity: "yoga", guideGroup: "yoga", estimatedMinutes: 1, name: { en: "Triangle Pose", hi: "त्रिकोणासन", kn: "ತ್ರಿಕೋಣಾಸನ" }, aliases: ["triangle", "trikonasana", "त्रिकोणासन", "ತ್ರಿಕೋಣಾಸನ"] },
  { id: "half-moon-pose", activity: "yoga", guideGroup: "yoga", estimatedMinutes: 1, name: { en: "Half Moon Pose", hi: "अर्धचंद्रासन", kn: "ಅರ್ಧಚಂದ್ರಾಸನ" }, aliases: ["half moon", "ardhachandrasana", "अर्धचंद्रासन", "ಅರ್ಧಚಂದ್ರಾಸನ"] },
  { id: "hand-to-big-toe-pose", activity: "yoga", guideGroup: "yoga", estimatedMinutes: 1, name: { en: "Hand to Big Toe Pose", hi: "हस्त पादांगुष्ठासन", kn: "ಹಸ್ತ ಪಾದಾಂಗುಷ್ಠಾಸನ" }, aliases: ["big toe", "padangusthasana", "हस्त पादांगुष्ठासन", "ಹಸ್ತ ಪಾದಾಂಗುಷ್ಠಾಸನ"] },
  { id: "fish-pose", activity: "yoga", guideGroup: "yoga", estimatedMinutes: 1, name: { en: "Fish Pose", hi: "मत्स्यासन", kn: "ಮತ್ಸ್ಯಾಸನ" }, aliases: ["fish", "matsyasana", "मत्स्यासन", "ಮತ್ಸ್ಯಾಸನ"] },
  { id: "eagle-pose", activity: "yoga", guideGroup: "yoga", estimatedMinutes: 1, name: { en: "Eagle Pose", hi: "गरुड़ासन", kn: "ಗರುಡಾಸನ" }, aliases: ["eagle", "garudasana", "गरुड़ासन", "ಗರುಡಾಸನ"] },
  { id: "king-of-the-dance-pose", activity: "yoga", guideGroup: "yoga", estimatedMinutes: 1, name: { en: "King of the Dance Pose", hi: "नटराजासन", kn: "ನಟರಾಜಾಸನ" }, aliases: ["dance", "natarajasana", "नटराजासन", "ನಟರಾಜಾಸನ"] },
  { id: "sun-salutation", activity: "yoga", guideGroup: "yoga", estimatedMinutes: 2, name: { en: "Sun Salutation", hi: "सूर्य नमस्कार", kn: "ಸೂರ್ಯ ನಮಸ್ಕಾರ" }, aliases: ["sun", "surya namaskar", "surya", "सूर्य नमस्कार", "ಸೂರ್ಯ ನಮಸ್ಕಾರ"] },
  { id: "seated-knee-extensions", activity: "other", guideGroup: "exercise", estimatedMinutes: 1, name: { en: "Seated Knee Extensions", hi: "बैठकर पैर सीधा करना", kn: "ಕೂತು ಕಾಲು ಚಾಚುವುದು" }, aliases: ["knee extension", "seated knee", "chair knee", "पैर सीधा", "ಕಾಲು ಚಾಚು"] },
  { id: "gentle-stretching", activity: "other", guideGroup: "exercise", estimatedMinutes: 1, name: { en: "Gentle Stretching", hi: "हल्की स्ट्रेचिंग", kn: "ಹಗುರ ಸ್ಟ್ರೆಚಿಂಗ್" }, aliases: ["stretching", "stretch", "हल्की स्ट्रेचिंग", "ಸ್ಟ್ರೆಚಿಂಗ್"] },
  { id: "arm-raises", activity: "other", guideGroup: "exercise", estimatedMinutes: 1, name: { en: "Arm Raises", hi: "हाथ ऊपर उठाना", kn: "ಕೈ ಮೇಲೆ ಎತ್ತುವುದು" }, aliases: ["arm raise", "arms", "हाथ ऊपर", "ಕೈ ಮೇಲೆ"] },
  { id: "marching-in-place", activity: "walk", guideGroup: "exercise", estimatedMinutes: 1, name: { en: "Marching in Place", hi: "एक जगह कदमताल", kn: "ನಿಂತಲ್ಲೇ ನಡಿಗೆ" }, aliases: ["march", "marching", "कदमताल", "ನಿಂತಲ್ಲೇ ನಡಿಗೆ"] },
  { id: "chair-squats", activity: "other", guideGroup: "exercise", estimatedMinutes: 1, name: { en: "Chair Squats", hi: "कुर्सी से उठना-बैठना", kn: "ಕುರ್ಚಿಯಿಂದ ಎದ್ದು ಕೂರುವುದು" }, aliases: ["squat", "chair squat", "कुर्सी", "ಕುರ್ಚಿ"] },
  { id: "leg-lifts", activity: "other", guideGroup: "exercise", estimatedMinutes: 2, name: { en: "Leg Lifts", hi: "लेटकर पैर उठाना", kn: "ಮಲಗಿ ಕಾಲು ಎತ್ತುವುದು" }, aliases: ["leg lift", "legs", "पैर उठाना", "ಕಾಲು ಎತ್ತು"] },
];

/**
 * 21 guided exercise video entries adapted from Akash's lib/guides.ts.
 * Media files are staged safely OUTSIDE public/ at media-staging/guides/<id>/.
 * ZERO activity credit is granted for provisional content.
 */
export const VIDEO_GUIDES: readonly VideoGuide[] = RAW_VIDEO_GUIDES.map((g) => ({
  ...g,
  availableAudioLangs: ["en", "hi", "kn"] as const,
  reviewStatus: "provisional" as const,
  attribution: "Akash (Kadam team project)" as const,
  isPubliclyServed: false as const,
  stagingPath: `media-staging/guides/${g.id}`,
}));

export const VIDEO_GUIDE_IDS: readonly string[] = VIDEO_GUIDES.map((g) => g.id);

export function getVideoGuideDisplayName(guide: VideoGuide, uiLang: Lang): string {
  if (uiLang === "hi" || uiLang === "kn" || uiLang === "en") {
    return guide.name[uiLang];
  }
  return guide.name.en;
}

export function isVideoGuideAudioLangSupported(lang: Lang): lang is VideoGuideAudioLang {
  return lang === "en" || lang === "hi" || lang === "kn";
}

export function getGuideMediaUrl(
  guide: VideoGuide,
  file: "poster.jpg" | "en.mp4" | "hi.mp4" | "kn.mp4",
  localReviewEnabled: boolean,
): string | undefined {
  if (guide.approvedPublicBaseUrl) {
    return `${guide.approvedPublicBaseUrl.replace(/\/$/, "")}/${guide.id}/${file}`;
  }
  if (localReviewEnabled) {
    return `/api/dev/guide-media/${guide.id}/${file}`;
  }
  return undefined;
}

export function filterVideoGuides(
  guides: readonly VideoGuide[],
  group: "all" | VideoGuideGroup,
  query: string,
  uiLang: Lang,
): VideoGuide[] {
  const q = query.trim().toLocaleLowerCase(uiLang);
  return guides.filter((guide) => {
    if (group !== "all" && guide.guideGroup !== group) return false;
    if (!q) return true;
    const fields = [
      guide.id,
      guide.name.en,
      guide.name.hi,
      guide.name.kn,
      ...guide.aliases,
    ];
    return fields.some((value) => value.toLocaleLowerCase(uiLang).includes(q));
  });
}

export type VideoGuideMatchResult =
  | { kind: "unique"; guide: VideoGuide }
  | { kind: "multiple"; guides: VideoGuide[] }
  | { kind: "none" };

/**
 * Resolves a spoken guide selection strictly against the ACTUAL displayed card order.
 * Never selects a filtered-out or unknown exercise.
 */
export function resolveDisplayedVideoGuide(
  displayed: readonly VideoGuide[],
  options: { lang: Lang; position?: number | null; query?: string | null },
): VideoGuideMatchResult {
  if (!displayed.length) return { kind: "none" };
  if (typeof options.position === "number" && Number.isInteger(options.position)) {
    const idx = options.position - 1;
    if (idx >= 0 && idx < displayed.length) return { kind: "unique", guide: displayed[idx] };
    return { kind: "none" };
  }
  const raw = options.query?.trim().toLocaleLowerCase(options.lang) ?? "";
  if (!raw) return { kind: "none" };

  const exactId = displayed.find((g) => g.id.toLowerCase() === raw);
  if (exactId) return { kind: "unique", guide: exactId };

  const matches = displayed.filter((g) => {
    const fields = [g.name.en, g.name.hi, g.name.kn, ...g.aliases];
    return fields.some((f) => {
      const low = f.toLocaleLowerCase(options.lang);
      return low.includes(raw) || (raw.length >= 3 && raw.includes(low));
    });
  });
  if (matches.length === 1) return { kind: "unique", guide: matches[0] };
  if (matches.length > 1) return { kind: "multiple", guides: matches };
  return { kind: "none" };
}

/** Finds the active reviewed step for a playback timestamp (returns null if unverified/unavailable). */
export function findActiveReviewedStep(
  steps: readonly VideoGuideStepSlot[] | undefined,
  currentTimeSeconds: number,
): VideoGuideStepSlot | null {
  if (!steps?.length || !Number.isFinite(currentTimeSeconds) || currentTimeSeconds < 0) return null;
  return (
    steps.find(
      (s) => currentTimeSeconds >= s.startTime && currentTimeSeconds < s.endTime,
    ) ?? null
  );
}
