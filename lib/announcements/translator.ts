import type { Lang } from "@/lib/types";
import { ANNOUNCEMENT_MAX_CHARS, type AnnouncementTranslator, type TranslationResult } from "./types";
import { isSupportedTranslationDirection, validateTranslatedOutput } from "./validation";

/**
 * Deterministic synthetic fixture table for tests and explicitly labelled demo mode.
 * These fixtures are illustrative ONLY and do NOT represent live Mayura accuracy.
 * Unknown messages ALWAYS return unavailable rather than fabricating translations.
 * Pure module — zero server SDK imports, safe for client components.
 */
const SYNTHETIC_FIXTURES: Record<string, string> = {
  // Hindi -> Kannada
  "hi->kn::कल सुबह 6 बजे पार्क में मिलते हैं।":
    "ನಾಳೆ ಬೆಳಿಗ್ಗೆ 6 ಗಂಟೆಗೆ ಉದ್ಯಾನವನದಲ್ಲಿ ಭೇಟಿಯಾಗೋಣ.",
  "hi->kn::आज शाम 6 बजे बैठक है, सुबह 6 बजे नहीं।":
    "ಇಂದು ಸಂಜೆ 6 ಗಂಟೆಗೆ ಸಭೆ ಇದೆ, ಬೆಳಿಗ್ಗೆ 6 ಗಂಟೆಗೆ ಅಲ್ಲ.",
  "hi->kn::आज की सैर रद्द कर दी गई है।":
    "ಇಂದಿನ ನಡಿಗೆ ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ.",
  "hi->kn::कल का योग सुबह 7 बजे तक स्थगित किया गया है।":
    "ನಾಳೆಯ ಯೋಗ ಬೆಳಿಗ್ಗೆ 7 ಗಂಟೆಯವರೆಗೆ ಮುಂದೂಡಲಾಗಿದೆ.",
  "hi->kn::28 तारीख को सुबह 6:30 बजे Gandhi Nagar Park में 10 लोग मिलेंगे।":
    "28 ನೇ ತಾರೀಖು ಬೆಳಿಗ್ಗೆ 6:30 ಕ್ಕೆ Gandhi Nagar Park ನಲ್ಲಿ 10 ಜನರು ಭೇಟಿಯಾಗುತ್ತಾರೆ.",
  "hi->kn::आज की walk सुबह 6 बजे main gate से शुरू होगी।":
    "ಇಂದಿನ walk ಬೆಳಿಗ್ಗೆ 6 ಗಂಟೆಗೆ main gate ನಿಂದ ಶುರುವಾಗುತ್ತದೆ.",

  // Kannada -> Hindi
  "kn->hi::ನಾಳೆ ಬೆಳಿಗ್ಗೆ 6 ಗಂಟೆಗೆ ಉದ್ಯಾನವನದಲ್ಲಿ ಭೇಟಿಯಾಗೋಣ.":
    "कल सुबह 6 बजे पार्क में मिलते हैं।",
  "kn->hi::ಇಂದು ಸಂಜೆ 6 ಗಂಟೆಗೆ ಸಭೆ ಇದೆ.":
    "आज शाम 6 बजे बैठक है।",
  "kn->hi::ಇಂದಿನ ಬ್ಯಾಡ್ಮಿಂಟನ್ ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ.":
    "आज का बैडमिंटन रद्द कर दिया गया है।",
  "kn->hi::ನಾಳೆಯ ನಡಿಗೆ 7:15 ಕ್ಕೆ ಮುಂದೂಡಲಾಗಿದೆ.":
    "कल की सैर 7:15 बजे तक स्थगित कर दी गई है।",
  "kn->hi::ಇಂದಿನ yoga ತರಗತಿ Shanti Puram ನಲ್ಲಿ 15 ಜನರಿಗೆ ಇದೆ.":
    "आज की yoga कक्षा Shanti Puram में 15 लोगों के लिए है।",
};

/**
 * Strictly separated mock translator for tests and clearly labelled local demos.
 * Never fabricates translations for arbitrary unknown strings.
 */
export class MockAnnouncementTranslator implements AnnouncementTranslator {
  readonly isMock = true;
  private readonly fixtures: Record<string, string>;
  private readonly simulateFailure?: "timeout" | "provider_error" | "invalid_output" | "disabled";

  constructor(options?: {
    fixtures?: Record<string, string>;
    simulateFailure?: "timeout" | "provider_error" | "invalid_output" | "disabled";
  }) {
    this.fixtures = options?.fixtures ?? SYNTHETIC_FIXTURES;
    this.simulateFailure = options?.simulateFailure;
  }

  async translate(input: {
    text: string;
    sourceLanguage: Lang;
    targetLanguage: Lang;
  }): Promise<TranslationResult> {
    if (this.simulateFailure) {
      return { ok: false, reason: this.simulateFailure };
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
    const key = `${input.sourceLanguage}->${input.targetLanguage}::${text}`;
    const match = this.fixtures[key];
    if (!match) {
      return { ok: false, reason: "provider_error" };
    }
    const checked = validateTranslatedOutput(text, match, input.targetLanguage);
    if (!checked.ok) {
      return { ok: false, reason: "invalid_output" };
    }
    return { ok: true, translatedText: checked.text };
  }
}

export const defaultMockAnnouncementTranslator = new MockAnnouncementTranslator();
