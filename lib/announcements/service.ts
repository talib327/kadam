import { todayInIndia } from "@/lib/streak";
import type { Lang } from "@/lib/types";
import {
  ANNOUNCEMENT_DAILY_QUOTA_PER_ORGANISER,
  type Announcement,
  type AnnouncementQuotaStore,
  type AnnouncementTranslator,
  type CreateAnnouncementInput,
  type MembershipRole,
} from "./types";
import {
  targetLanguageFor,
  validateAnnouncementInput,
  type ValidationError,
} from "./validation";

export class InMemoryQuotaStore implements AnnouncementQuotaStore {
  private readonly counts = new Map<string, number>();

  private key(authorId: string, istDate: string) {
    return `${authorId}::${istDate}`;
  }

  countForDay(authorId: string, istDate: string): number {
    return this.counts.get(this.key(authorId, istDate)) ?? 0;
  }

  increment(authorId: string, istDate: string): void {
    const k = this.key(authorId, istDate);
    this.counts.set(k, (this.counts.get(k) ?? 0) + 1);
  }
}

export type ServiceCreateResult =
  | { ok: true; announcement: Announcement }
  | { ok: false; error: ValidationError | "forbidden" | "quota_exceeded" | "duplicate" };

/**
 * Group-scoped in-flight deduplication map.
 * Keyed by groupId + announcementId/textHash + targetLanguage so private group caches
 * are NEVER shared across unrelated groups.
 */
const inFlightTranslations = new Map<string, Promise<Announcement>>();

export function canReadAnnouncements(role: MembershipRole): boolean {
  return role === "organiser" || role === "approved";
}

export function canCreateAnnouncement(role: MembershipRole): boolean {
  return role === "organiser";
}

export function inFlightTranslationCount(): number {
  return inFlightTranslations.size;
}

function makeId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `ann-${crypto.randomUUID()}`;
  }
  return `ann-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

/**
 * Orchestrates announcement validation, mock/server role checking, daily quota,
 * and translate-once behavior with preserve-original fallback on any error.
 */
export async function createAnnouncementWithTranslation(params: {
  input: CreateAnnouncementInput;
  actor: { id: string; name: string; role: MembershipRole };
  translator: AnnouncementTranslator;
  quotaStore?: AnnouncementQuotaStore;
  existingInGroup?: readonly Announcement[];
  now?: Date;
  isDemo?: boolean;
}): Promise<ServiceCreateResult> {
  if (!canCreateAnnouncement(params.actor.role)) {
    return { ok: false, error: "forbidden" };
  }

  const valid = validateAnnouncementInput(params.input);
  if (!valid.ok) {
    return { ok: false, error: valid.error };
  }

  const now = params.now ?? new Date();
  const istDate = todayInIndia(now);

  // Prevent accidental duplicate submissions in the same group within 60 seconds.
  if (params.existingInGroup) {
    const duplicate = params.existingInGroup.some(
      (a) =>
        a.groupId === valid.groupId &&
        a.authorId === params.actor.id &&
        a.originalText === valid.text &&
        a.sourceLanguage === valid.sourceLanguage &&
        Math.abs(now.getTime() - new Date(a.createdAt).getTime()) < 60_000,
    );
    if (duplicate) {
      return { ok: false, error: "duplicate" };
    }
  }

  if (params.quotaStore) {
    if (params.quotaStore.countForDay(params.actor.id, istDate) >= ANNOUNCEMENT_DAILY_QUOTA_PER_ORGANISER) {
      return { ok: false, error: "quota_exceeded" };
    }
    params.quotaStore.increment(params.actor.id, istDate);
  }

  const base: Announcement = {
    id: makeId(),
    groupId: valid.groupId,
    authorId: params.actor.id,
    authorName: params.actor.name.trim() || "Organiser",
    originalText: valid.text,
    sourceLanguage: valid.sourceLanguage,
    translations: {},
    createdAt: now.toISOString(),
    translationStatus: "unavailable",
    isDemo: params.isDemo ?? params.translator.isMock,
  };

  const target = targetLanguageFor(valid.sourceLanguage);
  if (!target) {
    // English announcement translation is outside Phase 3A scope; keep original safely.
    return { ok: true, announcement: base };
  }

  const translated = await translateAnnouncementOnce({
    announcement: base,
    targetLanguage: target,
    translator: params.translator,
  });

  return { ok: true, announcement: translated };
}

/**
 * Translates an announcement for one target language:
 * - Reuses stored translation immediately (0 provider calls).
 * - Skips identical source & target language (0 provider calls).
 * - Deduplicates concurrent in-flight requests scoped strictly to groupId + announcementId + target.
 * - Preserves originalText untouched on every failure.
 */
export async function translateAnnouncementOnce(params: {
  announcement: Announcement;
  targetLanguage: Lang;
  translator: AnnouncementTranslator;
}): Promise<Announcement> {
  const { announcement, targetLanguage, translator } = params;

  if (targetLanguage === announcement.sourceLanguage) {
    return announcement;
  }

  if (announcement.translations[targetLanguage]) {
    return {
      ...announcement,
      translationStatus: "translated",
    };
  }

  const key = `${announcement.groupId}::${announcement.id}::${targetLanguage}`;
  const existing = inFlightTranslations.get(key);
  if (existing) return existing;

  const task = (async () => {
    const res = await translator.translate({
      text: announcement.originalText,
      sourceLanguage: announcement.sourceLanguage,
      targetLanguage,
    });
    if (res.ok) {
      return {
        ...announcement,
        translations: {
          ...announcement.translations,
          [targetLanguage]: res.translatedText,
        },
        translationStatus: "translated" as const,
      };
    }
    return {
      ...announcement,
      translationStatus: "unavailable" as const,
    };
  })().finally(() => {
    inFlightTranslations.delete(key);
  });

  inFlightTranslations.set(key, task);
  return task;
}

/**
 * Selects which text to display to a member without ever calling a translator.
 */
export function resolveAnnouncementDisplay(
  announcement: Announcement,
  viewerLang: Lang,
  preferOriginal: boolean,
): {
  text: string;
  showingTranslation: boolean;
  hasTranslationForViewer: boolean;
  translationUnavailableForViewer: boolean;
} {
  if (viewerLang === announcement.sourceLanguage) {
    return {
      text: announcement.originalText,
      showingTranslation: false,
      hasTranslationForViewer: false,
      translationUnavailableForViewer: false,
    };
  }

  const stored = announcement.translations[viewerLang];
  if (stored) {
    return {
      text: preferOriginal ? announcement.originalText : stored,
      showingTranslation: !preferOriginal,
      hasTranslationForViewer: true,
      translationUnavailableForViewer: false,
    };
  }

  return {
    text: announcement.originalText,
    showingTranslation: false,
    hasTranslationForViewer: false,
    // Show "translation unavailable" whenever a viewer reads a different language without a stored translation
    // (including Bengali viewers reading Hindi/Kannada announcements while Mayura stays hi <-> kn).
    translationUnavailableForViewer: true,
  };
}
