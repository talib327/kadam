import { SarvamAIClient } from "sarvamai";
import { getMayuraProviderCode } from "@/lib/i18n/capabilities";
import { getSarvamFeatureKey } from "@/lib/sarvam/config";
import type { Lang } from "@/lib/types";
import { ANNOUNCEMENT_MAX_CHARS, type AnnouncementTranslator, type TranslationResult } from "./types";
import { isSupportedTranslationDirection, validateTranslatedOutput } from "./validation";

/**
 * Server-only Sarvam Mayura v1 translation adapter.
 * Kept strictly separate from client-imported mock translators so `sarvamai`
 * is never bundled into browser JavaScript.
 * - Disabled by default: requires SARVAM_MAYURA_ENABLED === "true" and SARVAM_API_KEY.
 * - Allowlisted directions ONLY: hi-IN -> kn-IN and kn-IN -> hi-IN.
 * - Bounded timeout (5 s) and zero automatic retries (maxRetries: 0).
 */
export class MayuraAnnouncementTranslator implements AnnouncementTranslator {
  readonly isMock = false;
  private readonly timeoutMs: number;
  private readonly model: "mayura:v1" | "sarvam-translate:v1";

  constructor(options?: { timeoutMs?: number; model?: "mayura:v1" | "sarvam-translate:v1" }) {
    this.timeoutMs = options?.timeoutMs ?? 5000;
    this.model = options?.model ?? "mayura:v1";
  }

  async translate(input: {
    text: string;
    sourceLanguage: Lang;
    targetLanguage: Lang;
  }): Promise<TranslationResult> {
    const key = getSarvamFeatureKey("SARVAM_MAYURA_ENABLED");
    if (!key) {
      return { ok: false, reason: "disabled" };
    }

    const text = input.text.trim();
    if (!text || text.length > ANNOUNCEMENT_MAX_CHARS) {
      return { ok: false, reason: "invalid_input" };
    }
    if (input.sourceLanguage === input.targetLanguage) {
      return { ok: false, reason: "same_language" };
    }
    if (!isSupportedTranslationDirection(input.sourceLanguage, input.targetLanguage)) {
      return { ok: false, reason: "unsupported_direction" };
    }

    const sourceCode = getMayuraProviderCode(input.sourceLanguage);
    const targetCode = getMayuraProviderCode(input.targetLanguage);
    if (!sourceCode || !targetCode) {
      return { ok: false, reason: "unsupported_direction" };
    }

    const client = new SarvamAIClient({ apiSubscriptionKey: key });
    try {
      const response = await client.text.translate(
        {
          input: text,
          source_language_code: sourceCode,
          target_language_code: targetCode,
          model: this.model,
          mode: "formal",
          numerals_format: "international",
        },
        {
          timeoutInSeconds: Math.max(1, Math.ceil(this.timeoutMs / 1000)),
          maxRetries: 0,
        },
      );

      const checked = validateTranslatedOutput(text, response?.translated_text, input.targetLanguage);
      if (!checked.ok) {
        return { ok: false, reason: "invalid_output" };
      }
      return { ok: true, translatedText: checked.text };
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      const message = err instanceof Error ? err.message.toLowerCase() : "";
      if (name === "TimeoutError" || name === "AbortError" || message.includes("timeout")) {
        return { ok: false, reason: "timeout" };
      }
      return { ok: false, reason: "provider_error" };
    }
  }
}
