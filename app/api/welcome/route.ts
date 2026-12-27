import { getSarvamTtsLocale, isWelcomeLangSupported } from "@/lib/i18n/capabilities";
import { getSarvamFeatureStatus } from "@/lib/sarvam/config";
import type { GreetingId } from "../../../lib/welcome";

const greetings: Record<GreetingId, string> = {
  "en-morning": "Good morning! Welcome to Kadam. Let's start the day with a small step.",
  "en-afternoon": "Good afternoon! Welcome to Kadam. Ready for a little movement?",
  "en-evening": "Good evening! Welcome to Kadam. Let's take a moment to stretch.",
  "hi-morning": "सुप्रभात! कदम में आपका स्वागत है। आइए, एक छोटे से कदम से दिन शुरू करें।",
  "hi-afternoon": "नमस्कार! कदम में आपका स्वागत है। चलिए, इस दोपहर थोड़ा चलें।",
  "hi-evening": "शुभ संध्या! कदम में आपका स्वागत है। आइए, थोड़ा समय अपने लिए निकालें।",
  "kn-morning": "ಶುಭೋದಯ! ಕದಮ್‌ಗೆ ಸ್ವಾಗತ. ಪುಟ್ಟ ಹೆಜ್ಜೆಯೊಂದಿಗೆ ದಿನ ಆರಂಭಿಸೋಣ.",
  "kn-afternoon": "ಶುಭ ಮಧ್ಯಾಹ್ನ! ಕದಮ್‌ಗೆ ಸ್ವಾಗತ. ಸ್ವಲ್ಪ ಹೊತ್ತು ನಡೆಯೋಣವೇ?",
  "kn-evening": "ಶುಭ ಸಂಜೆ! ಕದಮ್‌ಗೆ ಸ್ವಾಗತ. ನಮಗಾಗಿ ಸ್ವಲ್ಪ ಸಮಯ ಮೀಸಲಿಡೋಣ.",
  // Draft Bengali greetings — requires native Bengali speaker review before live synthesis.
  "bn-morning": "সুপ্রভাত। আজ একটু হাঁটবেন?",
  "bn-afternoon": "শুভ অপরাহ্ন। আজ একটু সময় নিয়ে হাঁটুন।",
  "bn-evening": "শুভ সন্ধ্যা। আজ কেমন কাটল?",
  // Draft Phase 5B/5C greetings — require native-speaker review before live synthesis.
  "ta-morning": "காலை வணக்கம்! கடம் செயலிக்கு வரவேற்கிறோம். இன்று கொஞ்சம் நடக்கலாமா?",
  "ta-afternoon": "மதிய வணக்கம்! இன்று கொஞ்ச நேரம் மெதுவாக நடக்கலாம்.",
  "ta-evening": "மாலை வணக்கம்! இன்றைய நாள் எப்படி இருந்தது?",
  "te-morning": "శుభోదయం! కదమ్‌కు స్వాగతం. ఈరోజు కొంచెం నడుద్దామా?",
  "te-afternoon": "శుభ మధ్యాహ్నం! ఈరోజు కాసేపు నడుద్దాం.",
  "te-evening": "శుభ సాయంత్రం! ఈరోజు ఎలా గడిచింది?",
  "mr-morning": "सुप्रभात! कदममध्ये आपले स्वागत आहे. आज थोडे चालूया का?",
  "mr-afternoon": "नमस्कार! आज थोडा वेळ आरामशीर चालूया.",
  "mr-evening": "शुभ संध्याकाळ! आजचा दिवस कसा गेला?",
  "gu-morning": "સુપ્રભાત! કદમમાં આપનું સ્વાગત છે. આજે થોડું ચાલીએ?",
  "gu-afternoon": "નમસ્કાર! આજે થોડો સમય આરામથી ચાલીએ.",
  "gu-evening": "શુભ સાંજ! આજનો દિવસ કેવો રહ્યો?",
  "ml-morning": "സുപ്രഭാതം! കദത്തിലേക്ക് സ്വാഗതം. ഇന്ന് കുറച്ച് നടക്കാമോ?",
  "ml-afternoon": "നമസ്കാരം! ഇന്ന് കുറച്ചു നേരം പതുക്കെ നടക്കാം.",
  "ml-evening": "ശുഭ സന്ധ്യ! ഇന്നത്തെ ദിവസം എങ്ങനെയായിരുന്നു?",
  "pa-morning": "ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਕਦਮ ਵਿੱਚ ਤੁਹਾਡਾ ਸਵਾਗਤ ਹੈ। ਅੱਜ ਥੋੜ੍ਹਾ ਤੁਰੀਏ?",
  "pa-afternoon": "ਨਮਸਕਾਰ! ਅੱਜ ਥੋੜ੍ਹਾ ਸਮਾਂ ਆਰਾਮ ਨਾਲ ਤੁਰੀਏ।",
  "pa-evening": "ਸ਼ੁਭ ਸ਼ਾਮ! ਅੱਜ ਦਾ ਦਿਨ ਕਿਵੇਂ ਰਿਹਾ?",
  "or-morning": "ସୁପ୍ରଭାତ! କଦମରେ ଆପଣଙ୍କୁ ସ୍ୱାଗତ। ଆଜି ଟିକେ ଚାଲିବା କି?",
  "or-afternoon": "ନମସ୍କାର! ଆଜି କିଛି ସମୟ ଧୀରେ ଧୀରେ ଚାଲନ୍ତୁ।",
  "or-evening": "ଶୁଭ ସନ୍ଧ୍ୟା! ଆଜିର ଦିନ କେମିତି କଟିଲା?",
};

// A process-wide ceiling also bounds spend when client IP headers are untrusted.
let resetAt = 0;
let requests = 0;
const clips = new Map<string, Promise<Uint8Array<ArrayBuffer>>>();

async function synthesize(id: GreetingId, key: string) {
  const langCode = getSarvamTtsLocale(id.slice(0, 2) as Parameters<typeof getSarvamTtsLocale>[0]);
  if (!langCode) throw new Error("Unsupported language");
  const response = await fetch("https://api.sarvam.ai/text-to-speech", {
    method: "POST",
    headers: { "api-subscription-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "bulbul:v3",
      speaker: "shubh",
      language_code: langCode,
      text: greetings[id],
      output_audio_codec: "wav",
    }),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) {
    console.warn(`[welcome] Sarvam TTS returned HTTP ${response.status} for ${id}`);
    throw new Error("Speech unavailable");
  }
  const { audios } = await response.json();
  if (!Array.isArray(audios) || typeof audios[0] !== "string") {
    console.warn(`[welcome] Sarvam TTS missing audio array for ${id}`);
    throw new Error("Missing audio");
  }
  const wav = Buffer.from(audios[0], "base64");
  if (wav.length <= 44 || wav.toString("ascii", 0, 4) !== "RIFF" ||
      wav.toString("ascii", 8, 12) !== "WAVE") {
    console.warn(`[welcome] Sarvam TTS returned invalid WAV header for ${id}`);
    throw new Error("Invalid audio");
  }
  return new Uint8Array(wav);
}

export async function POST(request: Request) {
  const now = Date.now();
  if (now >= resetAt) {
    resetAt = now + 60000;
    requests = 0;
  }
  if (++requests > 60) {
    return new Response(null, { status: 429, headers: {
      "Retry-After": String(Math.ceil((resetAt - now) / 1000)),
    } });
  }

  const params = new URL(request.url).searchParams;
  const id = params.get("id");
  if (params.size !== 1 || !id || !Object.hasOwn(greetings, id) || !isWelcomeLangSupported(id.slice(0, 2))) {
    return new Response(null, { status: 400 });
  }
  if (request.headers.get("sec-fetch-site") !== "same-origin") {
    return new Response(null, { status: 403 });
  }
  // Next.js can expose an empty stream even for a bodyless POST.
  if (request.body) {
    const reader = request.body.getReader();
    try {
      if (!(await reader.read()).done) {
        void reader.cancel().catch(() => {});
        return new Response(null, { status: 400 });
      }
    } catch {
      return new Response(null, { status: 400 });
    } finally {
      reader.releaseLock();
    }
  }
  const gate = getSarvamFeatureStatus("SARVAM_WELCOME_ENABLED");
  // Fail closed by default unless explicitly enabled and global kill switch is off.
  if (!gate.ok) {
    console.warn(`[welcome] 503 (${gate.reason}) — no Sarvam request made`);
    return new Response(null, {
      status: 503,
      headers: { "X-Kadam-Reason": gate.reason },
    });
  }
  const key = gate.key;

  // 33 possible entries (11 languages × morning/afternoon/evening). Share in-flight work and drop failures for retry.
  let clip = clips.get(id);
  if (!clip) {
    clip = synthesize(id as GreetingId, key).catch((error) => {
      clips.delete(id);
      throw error;
    });
    clips.set(id, clip);
  }
  try {
    return new Response(await clip, { headers: { "Content-Type": "audio/wav" } });
  } catch {
    return new Response(null, { status: 502 });
  }
}
