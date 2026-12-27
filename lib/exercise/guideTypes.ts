import type { Lang } from "@/lib/types";

/**
 * TAD §5.6 tone labels kept strictly as metadata.
 * Never send these tags as text to Sarvam Bulbul or display them on screen.
 */
export type GuideTone = "warm" | "calm" | "cheerful" | "serious";

export type BulbulVoiceSettings = {
  pace: number;
  pitch: number;
  temperature: number;
};

export type GuideDrawing = {
  id: string;
  /** Expected static SVG path under /public/guides/ (<= 20 KB, mirrored for viewer L/R). */
  src: string;
  alt: Record<Lang, string>;
};

export type GuideLine = {
  id: string;
  text: Record<Lang, string>;
  tone: GuideTone;
  drawingId: string;
  /** Expected static MP3 path per language under /public/audio/guides/. */
  audioFile: Partial<Record<Lang, string>>;
  /** Pause added by the app after this line finishes playing (ms). */
  pauseAfterMs: number;
  isSafetyLine?: boolean;
};

export type GuideReviewStatus = "demo" | "approved";

export type GuideMove = {
  id: string;
  slug: string;
  title: Record<Lang, string>;
  summary: Record<Lang, string>;
  posture: "seated" | "standing_chair";
  reviewStatus: GuideReviewStatus;
  /** Filled only after Akash provides steps, yoga teacher approves, and native speakers review. */
  approvedBy?: {
    yogaTeacher?: string;
    hiReviewer?: string;
    knReviewer?: string;
    approvedAt?: string;
  };
  drawings: GuideDrawing[];
  lines: GuideLine[];
};
