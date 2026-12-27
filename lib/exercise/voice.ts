import type { Lang } from "@/lib/types";

export type VoiceIntent =
  | "NEXT"
  | "PREVIOUS"
  | "REPEAT"
  | "PAUSE"
  | "RESUME"
  | "SLOWER"
  | "STOP"
  | "HELP";

export type VoiceSpeakOptions = {
  lang: Lang;
  rate: "normal" | "slow";
};

export type VoiceListenResult = {
  transcript: string;
  intent: VoiceIntent | null;
};

/**
 * Swappable interface for future Sarvam AI integration:
 * - speak()  -> Sarvam Bulbul (text-to-speech)
 * - listen() -> Sarvam Saaras (speech-to-text) + Sarvam-105B (intent extraction)
 *
 * Manual controls must always keep working when any method fails or is unavailable.
 */
export interface VoiceService {
  readonly isMock: boolean;
  speak(text: string, options: VoiceSpeakOptions): Promise<{ spoken: boolean; message: string }>;
  stopSpeaking(): void;
  simulateCommand(transcript: string, lang: Lang): VoiceListenResult;
}

const COMMAND_PATTERNS: Record<VoiceIntent, Record<Lang, readonly string[]>> = {
  NEXT: {
    hi: ["अगला बताओ", "अगला", "आगे", "आगे बढ़ो", "next"],
    kn: ["ಮುಂದೆ", "ಮುಂದಿನದು", "ಮುಂದಕ್ಕೆ", "next"],
    en: ["next","next step","go forward"],
    bn: ["পরের ধাপ", "পরবর্তী", "পরের", "সামনে", "next"],
  },
  PREVIOUS: {
    hi: ["पिछला बताओ", "पिछला", "पीछे", "पहले वाला", "previous", "back"],
    kn: ["ಹಿಂದೆ", "ಹಿಂದಿನದು", "previous", "back"],
    en: ["previous","back","previous step"],
    bn: ["আগেরটি", "আগের ধাপ", "পিছনে", "previous", "back"],
  },
  REPEAT: {
    hi: ["फिर से बताओ", "फिर से", "दोहराओ", "दोबारा", "repeat"],
    kn: ["ಮತ್ತೆ ಹೇಳಿ", "ಮತ್ತೊಮ್ಮೆ", "ಮತ್ತೆ", "repeat"],
    en: ["repeat","say again","repeat instruction"],
    bn: ["আবার বলুন", "আবার", "repeat"],
  },
  PAUSE: {
    hi: ["रुक जाओ", "रुको", "रोको", "थोड़ी देर रुको", "pause"],
    kn: ["ನಿಲ್ಲಿಸಿ", "ತಡೆಯಿರಿ", "pause"],
    en: ["pause","pause session"],
    bn: ["থামুন", "বিরতি", "একটু থামুন", "pause"],
  },
  RESUME: {
    hi: ["फिर शुरू करो", "शुरू करो", "जारी रखो", "आगे चलाओ", "resume"],
    kn: ["ಮತ್ತೆ ಶುರು ಮಾಡಿ", "ಮುಂದುವರಿಸಿ", "ಶುರು ಮಾಡಿ", "resume"],
    en: ["resume","continue","resume session"],
    bn: ["আবার শুরু করুন", "চালিয়ে যান", "শুরু করুন", "resume"],
  },
  SLOWER: {
    hi: ["धीरे बोलो", "धीरे", "आराम से बोलो", "slower", "slow"],
    kn: ["ನಿಧಾನವಾಗಿ ಹೇಳಿ", "ನಿಧಾನ", "slower", "slow"],
    en: ["slower","slow down","speak slowly"],
    bn: ["ধীরে বলুন", "ধীরে", "আস্তে বলুন", "slower", "slow"],
  },
  STOP: {
    hi: ["बंद करो", "समाप्त", "खत्म करो", "सत्र बंद करो", "stop"],
    kn: ["ಮುಗಿಸಿ", "ಸಾಕು", "ಬಂದ್ ಮಾಡಿ", "stop"],
    en: ["stop","stop session","finish session"],
    bn: ["বন্ধ করুন", "শেষ করুন", "থাক", "stop"],
  },
  HELP: {
    hi: ["मदद", "सहायता", "समझ नहीं आया", "help"],
    kn: ["ಸಹಾಯ", "ಅರ್ಥವಾಗಲಿಲ್ಲ", "help"],
    en: ["help","show help"],
    bn: ["সাহায্য", "বুঝতে পারিনি", "help"],
  },
};

const INTENT_ORDER: readonly VoiceIntent[] = [
  "PREVIOUS",
  "REPEAT",
  "SLOWER",
  "RESUME",
  "PAUSE",
  "STOP",
  "HELP",
  "NEXT",
];

/** Normalizes and parses a spoken Hindi/Kannada phrase into a supported voice intent. */
export function parseVoiceCommand(transcript: string, lang: Lang): VoiceIntent | null {
  const clean = transcript.trim().toLowerCase().replace(/[।.!?,]+$/g, "");
  if (!clean) return null;

  for (const intent of INTENT_ORDER) {
    const phrases = COMMAND_PATTERNS[intent][lang];
    for (const phrase of phrases) {
      if (clean === phrase.toLowerCase() || clean.includes(phrase.toLowerCase())) {
        return intent;
      }
    }
  }
  return null;
}

/** Developer-only sample phrases used to test every intent without live paid APIs. */
export const DEV_VOICE_SAMPLES: Record<Lang, readonly { intent: VoiceIntent; phrase: string }[]> = {
  en: [
    { intent: "NEXT", phrase: "Next step" },
    { intent: "PREVIOUS", phrase: "Previous step" },
    { intent: "REPEAT", phrase: "Repeat instruction" },
    { intent: "PAUSE", phrase: "Pause session" },
    { intent: "RESUME", phrase: "Resume session" },
    { intent: "SLOWER", phrase: "Speak slowly" },
    { intent: "STOP", phrase: "Stop session" },
    { intent: "HELP", phrase: "Show help" },
  ],
  hi: [
    { intent: "NEXT", phrase: "अगला बताओ" },
    { intent: "PREVIOUS", phrase: "पिछला बताओ" },
    { intent: "REPEAT", phrase: "फिर से बताओ" },
    { intent: "PAUSE", phrase: "रुक जाओ" },
    { intent: "RESUME", phrase: "जारी रखो" },
    { intent: "SLOWER", phrase: "धीरे बोलो" },
    { intent: "STOP", phrase: "बंद करो" },
    { intent: "HELP", phrase: "मदद" },
  ],
  kn: [
    { intent: "NEXT", phrase: "ಮುಂದೆ" },
    { intent: "PREVIOUS", phrase: "ಹಿಂದೆ" },
    { intent: "REPEAT", phrase: "ಮತ್ತೆ ಹೇಳಿ" },
    { intent: "PAUSE", phrase: "ನಿಲ್ಲಿಸಿ" },
    { intent: "RESUME", phrase: "ಮುಂದುವರಿಸಿ" },
    { intent: "SLOWER", phrase: "ನಿಧಾನವಾಗಿ ಹೇಳಿ" },
    { intent: "STOP", phrase: "ಮುಗಿಸಿ" },
    { intent: "HELP", phrase: "ಸಹಾಯ" },
  ],
  bn: [
    { intent: "NEXT", phrase: "পরের ধাপ" },
    { intent: "PREVIOUS", phrase: "আগেরটি" },
    { intent: "REPEAT", phrase: "আবার বলুন" },
    { intent: "PAUSE", phrase: "থামুন" },
    { intent: "RESUME", phrase: "আবার শুরু করুন" },
    { intent: "SLOWER", phrase: "ধীরে বলুন" },
    { intent: "STOP", phrase: "বন্ধ করুন" },
    { intent: "HELP", phrase: "সাহায্য" },
  ],
};

/**
 * Safe mock implementation for Phase 2 development.
 * Clearly flagged isMock = true so UI never pretends mock responses are live Sarvam AI.
 */
export class MockVoiceService implements VoiceService {
  readonly isMock = true;
  private shouldFail = false;

  constructor(options?: { shouldFail?: boolean }) {
    this.shouldFail = Boolean(options?.shouldFail);
  }

  async speak(text: string, options: VoiceSpeakOptions): Promise<{ spoken: boolean; message: string }> {
    if (this.shouldFail) {
      throw new Error("Mock voice service unavailable");
    }
    const speed = options.rate === "slow" ? "slow" : "normal";
    return {
      spoken: true,
      message: `${speed}: ${text.slice(0, 40)}`,
    };
  }

  stopSpeaking(): void {
    // No live audio channel in mock mode.
  }

  simulateCommand(transcript: string, lang: Lang): VoiceListenResult {
    if (this.shouldFail) {
      throw new Error("Mock voice recognition unavailable");
    }
    return {
      transcript,
      intent: parseVoiceCommand(transcript, lang),
    };
  }
}

export const defaultVoiceService: VoiceService = new MockVoiceService();
