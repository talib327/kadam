import { validateTranslatedOutput } from "@/lib/announcements/validation";
import { getTranslationRoute } from "@/lib/i18n/capabilities";
import type { Lang } from "@/lib/types";
import type { ConnectMessage, ConnectMessageTranslation } from "./connectTypes";

export type MessageTranslationResult =
  | { ok: true; translation: ConnectMessageTranslation; fromCache: boolean }
  | { ok: false; reason: "same_language" | "unsupported_pair" | "pivot_disabled" | "deleted" | "unavailable" };

export interface MessageTranslator {
  readonly isMock: boolean;
  translate(input: {
    text: string;
    sourceLang: Lang;
    targetLang: Lang;
    allowPivot?: boolean;
  }): Promise<
    | { ok: true; translatedText: string; model: "mayura:v1" | "sarvam-translate:v1" | "mock"; isPivot: boolean }
    | { ok: false; reason: "same_language" | "unsupported_pair" | "pivot_disabled" | "unavailable" }
  >;
}

/**
 * Deterministic synthetic fixture table for zero-credit testing & local demo.
 * Covers Hindi <-> Kannada <-> Bengali <-> English for the sample morning walk chat.
 * NEVER fabricates translations for unknown arbitrary messages.
 */
const SYNTHETIC_CHAT_FIXTURES: Record<string, string> = {
  // Hindi original: "कल सुबह 6 बजे पार्क में मिलते हैं।"
  "hi->kn::कल सुबह 6 बजे पार्क में मिलते हैं।": "ನಾಳೆ ಬೆಳಿಗ್ಗೆ 6 ಗಂಟೆಗೆ ಉದ್ಯಾನವನದಲ್ಲಿ ಭೇಟಿಯಾಗೋಣ.",
  "hi->bn::कल सुबह 6 बजे पार्क में मिलते हैं।": "আগামীকাল সকাল 6 টায় পার্কে দেখা হচ্ছে।",
  "hi->en::कल सुबह 6 बजे पार्क में मिलते हैं।": "Let us meet at the park tomorrow at 6 AM.",

  // Kannada original: "ಸರಿ, ನಾನು ಬರುತ್ತೇನೆ."
  "kn->hi::ಸರಿ, ನಾನು ಬರುತ್ತೇನೆ.": "ठीक है, मैं आऊँगी।",
  "kn->bn::ಸರಿ, ನಾನು ಬರುತ್ತೇನೆ.": "ঠিক আছে, আমি আসব।",
  "kn->en::ಸರಿ, ನಾನು ಬರುತ್ತೇನೆ.": "Okay, I will come.",

  // Bengali original: "আমিও আসছি।"
  "bn->hi::আমিও আসছি।": "मैं भी आ रही हूँ।",
  "bn->kn::আমিও আসছি।": "ನಾನೂ ಬರುತ್ತಿದ್ದೇನೆ.",
  "bn->en::আমিও আসছি।": "I am coming too.",

  // Extra multi-turn test message (Hindi -> Kannada/Bengali/English)
  "hi->kn::मैं 6 बजे आऊँगा।": "ನಾನು 6 ಗಂಟೆಗೆ ಬರುತ್ತೇನೆ.",
  "hi->bn::मैं 6 बजे आऊँगा।": "আমি 6 টায় আসব।",
  "hi->en::मैं 6 बजे आऊँगा।": "I will come at 6.",
};

/**
 * Deterministic mock message translator.
 * Supports fixture lookups across hi/kn/bn/en for demo/testing ONLY.
 */
export class MockMessageTranslator implements MessageTranslator {
  readonly isMock = true;
  private readonly fixtures: Record<string, string>;
  public callCount = 0;

  constructor(fixtures?: Record<string, string>) {
    this.fixtures = fixtures ?? SYNTHETIC_CHAT_FIXTURES;
  }

  async translate(input: {
    text: string;
    sourceLang: Lang;
    targetLang: Lang;
    allowPivot?: boolean;
  }) {
    if (input.sourceLang === input.targetLang) {
      return { ok: false as const, reason: "same_language" as const };
    }
    const key = `${input.sourceLang}->${input.targetLang}::${input.text.trim()}`;
    const match = this.fixtures[key];
    if (!match) {
      const route = getTranslationRoute(input.sourceLang, input.targetLang);
      if (route === "pivot_required" && !input.allowPivot) {
        return { ok: false as const, reason: "pivot_disabled" as const };
      }
      return { ok: false as const, reason: "unavailable" as const };
    }
    this.callCount += 1;
    const checked = validateTranslatedOutput(input.text, match, input.targetLang);
    if (!checked.ok) {
      return { ok: false as const, reason: "unavailable" as const };
    }
    return {
      ok: true as const,
      translatedText: checked.text,
      model: "mock" as const,
      isPivot: false,
    };
  }
}

export const defaultMockMessageTranslator = new MockMessageTranslator();

// Group-scoped in-flight request deduplication (never leaks across groups).
const inFlight = new Map<string, Promise<MessageTranslationResult>>();

export function inFlightMessageTranslationCount(): number {
  return inFlight.size;
}

/**
 * Translates a single visible message on demand:
 * - Skips soft-deleted messages.
 * - Skips same-language messages (0 calls).
 * - Reuses cached translation stored on message (0 calls).
 * - Deduplicates concurrent in-flight requests scoped strictly to groupId + messageId + targetLang.
 */
export async function translateMessageOnDemand(params: {
  message: ConnectMessage;
  targetLang: Lang;
  translator: MessageTranslator;
  allowPivot?: boolean;
}): Promise<MessageTranslationResult> {
  const { message, targetLang, translator, allowPivot = false } = params;
  if (message.deletedAt) {
    return { ok: false, reason: "deleted" };
  }
  if (message.sourceLang === targetLang) {
    return { ok: false, reason: "same_language" };
  }
  const cached = message.translations[targetLang];
  if (cached) {
    return { ok: true, translation: cached, fromCache: true };
  }

  const key = `${message.groupId}::${message.id}::${targetLang}`;
  const pending = inFlight.get(key);
  if (pending) return pending;

  const task = (async (): Promise<MessageTranslationResult> => {
    const res = await translator.translate({
      text: message.originalText,
      sourceLang: message.sourceLang,
      targetLang,
      allowPivot,
    });
    if (!res.ok) return res;
    return {
      ok: true,
      fromCache: false,
      translation: {
        messageId: message.id,
        targetLang,
        translatedText: res.translatedText,
        providerModel: res.model,
        isPivot: res.isPivot,
        createdAt: new Date().toISOString(),
      },
    };
  })().finally(() => {
    inFlight.delete(key);
  });

  inFlight.set(key, task);
  return task;
}
