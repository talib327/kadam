import type { Activity, Lang } from "@/lib/types";

export type ExerciseCategory =
  | "morning_movement"
  | "chair_based"
  | "gentle_stretching"
  | "beginner_yoga"
  | "guided_walking"
  | "breathing";

export type ExercisePosture = "seated" | "standing" | "either";
export type ExerciseDifficulty = "easy" | "gentle";
export type ReviewStatus = "demo" | "approved";

export type LocalizedText = Record<Lang, string>;

export type IllustrationKind =
  | "morning"
  | "chair"
  | "stretch"
  | "yoga"
  | "walk"
  | "breath";

export type ExerciseStep = {
  id: string;
  instruction: LocalizedText;
  /** Optional suggested countdown duration in seconds (never mandatory). */
  durationSeconds?: number;
  illustration: IllustrationKind;
};

export type ExerciseItem = {
  id: string;
  category: ExerciseCategory;
  title: LocalizedText;
  summary: LocalizedText;
  estimatedMinutes: number;
  difficulty: ExerciseDifficulty;
  posture: ExercisePosture;
  illustration: IllustrationKind;
  /** Existing Kadam activity type used when an approved exercise is confirmed. */
  activityType: Activity;
  /**
   * Content governance flag.
   * "demo" exercises are clearly labeled placeholders awaiting professional review
   * and are never automatically logged into the user's activity history.
   */
  reviewStatus: ReviewStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  approvedSafetyText?: Partial<LocalizedText>;
  steps: ExerciseStep[];
};
