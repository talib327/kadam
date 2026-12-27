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
    ta: ["அடுத்த படி", "அடுத்து", "முன்னே", "next"],
    te: ["తదుపరి దశ", "తదుపరి", "ముందుకు", "next"],
    mr: ["पुढचा टप्पा", "पुढे", "पुढचे", "next"],
    gu: ["આગળનું પગલું", "આગળ", "આગળ વધો", "next"],
    ml: ["അടുത്ത ഘട്ടം", "അടുത്തത്", "മുന്നോട്ട്", "next"],
    pa: ["ਅਗਲਾ ਪੜਾਅ", "ਅਗਲਾ", "ਅੱਗੇ", "next"],
    or: ["ପରବର୍ତ୍ତୀ ପର୍ଯ୍ୟାୟ", "ପରବର୍ତ୍ତୀ", "ଆଗକୁ", "next"],
  },
  PREVIOUS: {
    hi: ["पिछला बताओ", "पिछला", "पीछे", "पहले वाला", "previous", "back"],
    kn: ["ಹಿಂದೆ", "ಹಿಂದಿನದು", "previous", "back"],
    en: ["previous","back","previous step"],
    bn: ["আগেরটি", "আগের ধাপ", "পিছনে", "previous", "back"],
    ta: ["முந்தைய படி", "முந்தைய", "பின்னால்", "previous", "back"],
    te: ["మునుపటి దశ", "మునుపటి", "వెనుకకు", "previous", "back"],
    mr: ["मागचा टप्पा", "मागे", "मागचे", "previous", "back"],
    gu: ["પાછલું પગલું", "પાછળ", "પાછલું", "previous", "back"],
    ml: ["മുൻ ഘട്ടം", "മുമ്പത്തേത്", "പിന്നോട്ട്", "previous", "back"],
    pa: ["ਪਿਛਲਾ ਪੜਾਅ", "ਪਿਛਲਾ", "ਪਿੱਛੇ", "previous", "back"],
    or: ["ପୂର୍ବ ପର୍ଯ୍ୟାୟ", "ପୂର୍ବବର୍ତ୍ତୀ", "ପଛକୁ", "previous", "back"],
  },
  REPEAT: {
    hi: ["फिर से बताओ", "फिर से", "दोहराओ", "दोबारा", "repeat"],
    kn: ["ಮತ್ತೆ ಹೇಳಿ", "ಮತ್ತೊಮ್ಮೆ", "ಮತ್ತೆ", "repeat"],
    en: ["repeat","say again","repeat instruction"],
    bn: ["আবার বলুন", "আবার", "repeat"],
    ta: ["மீண்டும் சொல்லுங்கள்", "மீண்டும்", "repeat"],
    te: ["మళ్లీ చెప్పండి", "మళ్లీ", "repeat"],
    mr: ["पुन्हा सांगा", "परत सांगा", "पुन्हा", "repeat"],
    gu: ["ફરીથી કહો", "ફરીથી", "repeat"],
    ml: ["വീണ്ടും പറയൂ", "വീണ്ടും", "repeat"],
    pa: ["ਦੁਬਾਰਾ ਦੱਸੋ", "ਦੁਬਾਰਾ", "repeat"],
    or: ["ପୁଣି କୁହନ୍ତୁ", "ପୁଣି", "repeat"],
  },
  PAUSE: {
    hi: ["रुक जाओ", "रुको", "रोको", "थोड़ी देर रुको", "pause"],
    kn: ["ನಿಲ್ಲಿಸಿ", "ತಡೆಯಿರಿ", "pause"],
    en: ["pause","pause session"],
    bn: ["থামুন", "বিরতি", "একটু থামুন", "pause"],
    ta: ["இடைநிறுத்து", "கொஞ்சம் நிறுத்து", "pause"],
    te: ["ఆపండి", "కాసేపు ఆపండి", "pause"],
    mr: ["थांबा", "थोडे थांबा", "pause"],
    gu: ["થોભો", "રોકો", "pause"],
    ml: ["നിർത്തൂ", "താൽക്കാലികമായി നിർത്തൂ", "pause"],
    pa: ["ਰੁਕੋ", "ਥੋੜ੍ਹਾ ਰੁਕੋ", "pause"],
    or: ["ଅଟକନ୍ତୁ", "ବିରାମ", "pause"],
  },
  RESUME: {
    hi: ["फिर शुरू करो", "शुरू करो", "जारी रखो", "आगे चलाओ", "resume"],
    kn: ["ಮತ್ತೆ ಶುರು ಮಾಡಿ", "ಮುಂದುವರಿಸಿ", "ಶುರು ಮಾಡಿ", "resume"],
    en: ["resume","continue","resume session"],
    bn: ["আবার শুরু করুন", "চালিয়ে যান", "শুরু করুন", "resume"],
    ta: ["தொடரவும்", "மீண்டும் தொடங்கு", "resume"],
    te: ["కొనసాగించండి", "మళ్లీ ప్రారంభించండి", "resume"],
    mr: ["पुन्हा सुरू करा", "सुरू ठेवा", "resume"],
    gu: ["ફરી શરૂ કરો", "ચાલુ રાખો", "resume"],
    ml: ["തുടരൂ", "വീണ്ടും തുടങ്ങൂ", "resume"],
    pa: ["ਜਾਰੀ ਰੱਖੋ", "ਦੁਬਾਰਾ ਸ਼ੁਰੂ ਕਰੋ", "resume"],
    or: ["ଜାରି ରଖନ୍ତୁ", "ପୁଣି ଆରମ୍ଭ କରନ୍ତୁ", "resume"],
  },
  SLOWER: {
    hi: ["धीरे बोलो", "धीरे", "आराम से बोलो", "slower", "slow"],
    kn: ["ನಿಧಾನವಾಗಿ ಹೇಳಿ", "ನಿಧಾನ", "slower", "slow"],
    en: ["slower","slow down","speak slowly"],
    bn: ["ধীরে বলুন", "ধীরে", "আস্তে বলুন", "slower", "slow"],
    ta: ["மெதுவாகச் சொல்லுங்கள்", "மெதுவாக", "slower", "slow"],
    te: ["నెమ్మదిగా చెప్పండి", "నెమ్మదిగా", "slower", "slow"],
    mr: ["हळू बोला", "हळू", "slower", "slow"],
    gu: ["ધીમે બોલો", "ધીમે", "slower", "slow"],
    ml: ["പതുക്കെ പറയൂ", "പതുക്കെ", "slower", "slow"],
    pa: ["ਹੌਲੀ ਬੋਲੋ", "ਹੌਲੀ", "slower", "slow"],
    or: ["ଧୀରେ କୁହନ୍ତୁ", "ଧୀରେ", "slower", "slow"],
  },
  STOP: {
    hi: ["बंद करो", "समाप्त", "खत्म करो", "सत्र बंद करो", "stop"],
    kn: ["ಮುಗಿಸಿ", "ಸಾಕು", "ಬಂದ್ ಮಾಡಿ", "stop"],
    en: ["stop","stop session","finish session"],
    bn: ["বন্ধ করুন", "শেষ করুন", "থাক", "stop"],
    ta: ["நிறுத்தவும்", "முடி", "போதும்", "stop"],
    te: ["ఆపివేయండి", "ముగించండి", "చాలు", "stop"],
    mr: ["बंद करा", "संपवा", "पुरे", "stop"],
    gu: ["બંધ કરો", "પૂરું કરો", "બસ", "stop"],
    ml: ["അവസാനിപ്പിക്കൂ", "മതി", "നിർത്തുക", "stop"],
    pa: ["ਬੰਦ ਕਰੋ", "ਖਤਮ ਕਰੋ", "ਬੱਸ", "stop"],
    or: ["ବନ୍ଦ କରନ୍ତୁ", "ଶେଷ କରନ୍ତୁ", "stop"],
  },
  HELP: {
    hi: ["मदद", "सहायता", "समझ नहीं आया", "help"],
    kn: ["ಸಹಾಯ", "ಅರ್ಥವಾಗಲಿಲ್ಲ", "help"],
    en: ["help","show help"],
    bn: ["সাহায্য", "বুঝতে পারিনি", "help"],
    ta: ["உதவி", "புரியவில்லை", "help"],
    te: ["సహాయం", "అర్థం కాలేదు", "help"],
    mr: ["मदत", "समजले नाही", "help"],
    gu: ["મદદ", "સમજાયું નહીં", "help"],
    ml: ["സഹായം", "മനസ്സിലായില്ല", "help"],
    pa: ["ਮਦਦ", "ਸਮਝ ਨਹੀਂ ਆਇਆ", "help"],
    or: ["ସାହାଯ୍ୟ", "ବୁଝିପାରିଲି ନାହିଁ", "help"],
  },
};

const INTENT_ORDER: readonly VoiceIntent[] = [
  "PREVIOUS",
  "RESUME",
  "REPEAT",
  "SLOWER",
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
  ta: [
    { intent: "NEXT", phrase: "அடுத்த படி" },
    { intent: "PREVIOUS", phrase: "முந்தைய படி" },
    { intent: "REPEAT", phrase: "மீண்டும் சொல்லுங்கள்" },
    { intent: "PAUSE", phrase: "இடைநிறுத்து" },
    { intent: "RESUME", phrase: "தொடரவும்" },
    { intent: "SLOWER", phrase: "மெதுவாகச் சொல்லுங்கள்" },
    { intent: "STOP", phrase: "நிறுத்தவும்" },
    { intent: "HELP", phrase: "உதவி" },
  ],
  te: [
    { intent: "NEXT", phrase: "తదుపరి దశ" },
    { intent: "PREVIOUS", phrase: "మునుపటి దశ" },
    { intent: "REPEAT", phrase: "మళ్లీ చెప్పండి" },
    { intent: "PAUSE", phrase: "ఆపండి" },
    { intent: "RESUME", phrase: "కొనసాగించండి" },
    { intent: "SLOWER", phrase: "నెమ్మదిగా చెప్పండి" },
    { intent: "STOP", phrase: "ఆపివేయండి" },
    { intent: "HELP", phrase: "సహాయం" },
  ],
  mr: [
    { intent: "NEXT", phrase: "पुढचा टप्पा" },
    { intent: "PREVIOUS", phrase: "मागचा टप्पा" },
    { intent: "REPEAT", phrase: "पुन्हा सांगा" },
    { intent: "PAUSE", phrase: "थांबा" },
    { intent: "RESUME", phrase: "पुन्हा सुरू करा" },
    { intent: "SLOWER", phrase: "हळू बोला" },
    { intent: "STOP", phrase: "बंद करा" },
    { intent: "HELP", phrase: "मदत" },
  ],
  gu: [
    { intent: "NEXT", phrase: "આગળનું પગલું" },
    { intent: "PREVIOUS", phrase: "પાછલું પગલું" },
    { intent: "REPEAT", phrase: "ફરીથી કહો" },
    { intent: "PAUSE", phrase: "થોભો" },
    { intent: "RESUME", phrase: "ફરી શરૂ કરો" },
    { intent: "SLOWER", phrase: "ધીમે બોલો" },
    { intent: "STOP", phrase: "બંધ કરો" },
    { intent: "HELP", phrase: "મદદ" },
  ],
  ml: [
    { intent: "NEXT", phrase: "അടുത്ത ഘട്ടം" },
    { intent: "PREVIOUS", phrase: "മുൻ ഘട്ടം" },
    { intent: "REPEAT", phrase: "വീണ്ടും പറയൂ" },
    { intent: "PAUSE", phrase: "നിർത്തൂ" },
    { intent: "RESUME", phrase: "തുടരൂ" },
    { intent: "SLOWER", phrase: "പതുക്കെ പറയൂ" },
    { intent: "STOP", phrase: "അവസാനിപ്പിക്കൂ" },
    { intent: "HELP", phrase: "സഹായം" },
  ],
  pa: [
    { intent: "NEXT", phrase: "ਅਗਲਾ ਪੜਾਅ" },
    { intent: "PREVIOUS", phrase: "ਪਿਛਲਾ ਪੜਾਅ" },
    { intent: "REPEAT", phrase: "ਦੁਬਾਰਾ ਦੱਸੋ" },
    { intent: "PAUSE", phrase: "ਰੁਕੋ" },
    { intent: "RESUME", phrase: "ਜਾਰੀ ਰੱਖੋ" },
    { intent: "SLOWER", phrase: "ਹੌਲੀ ਬੋਲੋ" },
    { intent: "STOP", phrase: "ਬੰਦ ਕਰੋ" },
    { intent: "HELP", phrase: "ਮਦਦ" },
  ],
  or: [
    { intent: "NEXT", phrase: "ପରବର୍ତ୍ତୀ ପର୍ଯ୍ୟାୟ" },
    { intent: "PREVIOUS", phrase: "ପୂର୍ବ ପର୍ଯ୍ୟାୟ" },
    { intent: "REPEAT", phrase: "ପୁଣି କୁହନ୍ତୁ" },
    { intent: "PAUSE", phrase: "ଅଟକନ୍ତୁ" },
    { intent: "RESUME", phrase: "ଜାରି ରଖନ୍ତୁ" },
    { intent: "SLOWER", phrase: "ଧୀରେ କୁହନ୍ତୁ" },
    { intent: "STOP", phrase: "ବନ୍ଦ କରନ୍ତୁ" },
    { intent: "HELP", phrase: "ସାହାଯ୍ୟ" },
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
