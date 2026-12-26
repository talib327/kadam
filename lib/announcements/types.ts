import type { Lang } from "@/lib/types";

export const ANNOUNCEMENT_MAX_CHARS = 300;
export const ANNOUNCEMENT_DAILY_QUOTA_PER_ORGANISER = 5;

export type AnnouncementTranslationStatus = "pending" | "translated" | "unavailable";

export type MembershipRole = "organiser" | "approved" | "pending" | "none";

export type TranslationDirection = "hi->kn" | "kn->hi";

export type Announcement = {
  id: string;
  groupId: string;
  authorId: string;
  authorName: string;
  /** Original message is authoritative and NEVER overwritten by a translation. */
  originalText: string;
  sourceLanguage: Lang;
  translations: Partial<Record<Lang, string>>;
  createdAt: string;
  translationStatus: AnnouncementTranslationStatus;
  /** Clearly marks local/synthetic demo data. */
  isDemo: boolean;
};

export type CreateAnnouncementInput = {
  groupId: string;
  originalText: string;
  sourceLanguage: Lang;
};

export type TranslationFailureReason =
  | "disabled"
  | "unsupported_direction"
  | "same_language"
  | "invalid_input"
  | "timeout"
  | "provider_error"
  | "invalid_output";

export type TranslationResult =
  | { ok: true; translatedText: string }
  | { ok: false; reason: TranslationFailureReason };

export interface AnnouncementTranslator {
  readonly isMock: boolean;
  translate(input: {
    text: string;
    sourceLanguage: Lang;
    targetLanguage: Lang;
  }): Promise<TranslationResult>;
}

/**
 * Abstract per-organiser daily quota store.
 * Production requires an atomic database-backed implementation (Phase 3B).
 */
export interface AnnouncementQuotaStore {
  countForDay(authorId: string, istDate: string): number;
  increment(authorId: string, istDate: string): void;
}
