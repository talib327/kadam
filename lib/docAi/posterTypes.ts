import type { Activity, Lang } from "@/lib/types";

export const POSTER_MAX_BYTES = 5 * 1024 * 1024; // 5 MB mobile-friendly cap
export const POSTER_ALLOWED_MIME = ["image/jpeg", "image/png", "application/pdf"] as const;
export type PosterMime = (typeof POSTER_ALLOWED_MIME)[number];

/** Provenance label so defaults are NEVER disguised as extracted poster data. */
export type FieldSource = "extracted" | "missing" | "user" | "default";

export type RawPosterExtraction = {
  title?: unknown;
  activity?: unknown;
  date?: unknown;
  time?: unknown;
  locality?: unknown;
  meetingPoint?: unknown;
  maxParticipants?: unknown;
  note?: unknown;
  unsupportedDocument?: unknown;
};

export type PosterFieldWarnings =
  | "past_date"
  | "ambiguous_date"
  | "unsupported_activity"
  | "unsupported_document"
  | "missing_date"
  | "missing_time"
  | "missing_locality"
  | "missing_meeting_point"
  | "suspicious_content_stripped";

/**
 * Validated poster draft kept strictly separate from InvitationInput.
 * Does NOT alter InvitationInput schema: `title` is display-only in the review UI.
 */
export type ValidatedPosterDraft = {
  title: string | null;
  activity: Activity | null;
  date: string | null;
  time: string | null;
  locality: string | null;
  meetingPoint: string | null;
  maxParticipants: number | null;
  note: string | null;
  sources: {
    activity: FieldSource;
    date: FieldSource;
    time: FieldSource;
    locality: FieldSource;
    meetingPoint: FieldSource;
    maxParticipants: FieldSource;
    note: FieldSource;
  };
  warnings: PosterFieldWarnings[];
  isDemoFixture: boolean;
};

export type SamplePosterFixture = {
  id: string;
  labelKey: "hiYoga" | "knWalk" | "bnFitness" | "taCycling" | "incomplete" | "ambiguousDate" | "unsupported";
  lang: Lang;
  previewSummary: string;
  rawExtraction: RawPosterExtraction;
};
