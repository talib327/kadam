import { getSarvamTtsLocale } from "@/lib/i18n/capabilities";
import { getSarvamFeatureKey } from "@/lib/sarvam/config";
import type { Lang } from "@/lib/types";
import {
  buildConfirmationText,
  buildNavigationAckText,
  MAX_CONFIRMATION_CHARS,
  MAX_SPEAK_BODY_BYTES,
  validateSpeakRequest,
} from "@/lib/voice/confirmation";

// Conservative temporary process-wide cap until authenticated per-user quotas exist.
const DAILY_SPEAK_LIMIT = 30;
let day = "";
let used = 0;

function isValidWav(wav: Uint8Array): boolean {
  if (wav.length <= 44) return false;
  return (
    wav[0] === 0x52 &&
    wav[1] === 0x49 &&
    wav[2] === 0x46 &&
    wav[3] === 0x46 && // RIFF
    wav[8] === 0x57 &&
    wav[9] === 0x41 &&
    wav[10] === 0x56 &&
    wav[11] === 0x45 // WAVE
  );
}

async function synthesize(text: string, lang: Lang, key: string): Promise<Uint8Array<ArrayBuffer>> {
  const langCode = getSarvamTtsLocale(lang);
  if (!langCode) throw new Error("Unsupported language");
  const response = await fetch("https://api.sarvam.ai/text-to-speech", {
    method: "POST",
    headers: { "api-subscription-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "bulbul:v3",
      speaker: "shubh",
      language_code: langCode,
      text,
      output_audio_codec: "wav",
    }),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("Speech synthesis failed");
  const payload = await response.json();
  if (!Array.isArray(payload?.audios) || typeof payload.audios[0] !== "string") {
    throw new Error("Missing audio payload");
  }
  const wav = Buffer.from(payload.audios[0], "base64");
  const bytes = new Uint8Array(wav);
  if (!isValidWav(bytes)) throw new Error("Invalid WAV audio");
  return bytes;
}

/**
 * Structured Bulbul v3 confirmation endpoint (Phase 2, TAD §6).
 * - Disabled by default: requires SARVAM_SPEAK_ENABLED === "true" and SARVAM_API_KEY.
 * - Accepts structured activity confirmation payloads ONLY (rejects arbitrary text).
 * - Never persists audio or logs personal content.
 * - Sends Cache-Control: no-store, private so personalized clips are not cached persistently.
 */
export async function POST(request: Request) {
  const key = getSarvamFeatureKey("SARVAM_SPEAK_ENABLED");
  if (!key) {
    return new Response(null, { status: 503, headers: { "Cache-Control": "no-store, private" } });
  }
  if (request.headers.get("sec-fetch-site") !== "same-origin") {
    return new Response(null, { status: 403, headers: { "Cache-Control": "no-store, private" } });
  }
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader !== null && Number(contentLengthHeader) > MAX_SPEAK_BODY_BYTES) {
    return new Response(null, { status: 413, headers: { "Cache-Control": "no-store, private" } });
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return new Response(null, { status: 400, headers: { "Cache-Control": "no-store, private" } });
  }
  if (new TextEncoder().encode(rawText).byteLength > MAX_SPEAK_BODY_BYTES) {
    return new Response(null, { status: 413, headers: { "Cache-Control": "no-store, private" } });
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawText);
  } catch {
    return new Response(null, { status: 400, headers: { "Cache-Control": "no-store, private" } });
  }

  const validation = validateSpeakRequest(parsedBody);
  if (!validation.ok) {
    return new Response(null, { status: 400, headers: { "Cache-Control": "no-store, private" } });
  }

  const sentence =
    validation.value.type === "navigation_ack"
      ? buildNavigationAckText(validation.value.lang, validation.value.ack)
      : buildConfirmationText(validation.value.lang, validation.value.entries);
  if (!sentence || sentence.length > MAX_CONFIRMATION_CHARS) {
    return new Response(null, { status: 400, headers: { "Cache-Control": "no-store, private" } });
  }

  const today = new Date().toISOString().slice(0, 10);
  if (day !== today) {
    day = today;
    used = 0;
  }
  if (++used > DAILY_SPEAK_LIMIT) {
    return new Response(null, { status: 429, headers: { "Cache-Control": "no-store, private" } });
  }

  try {
    const wav = await synthesize(sentence, validation.value.lang, key);
    return new Response(wav, {
      status: 200,
      headers: {
        "Content-Type": "audio/wav",
        "Cache-Control": "no-store, private",
      },
    });
  } catch {
    return new Response(null, { status: 502, headers: { "Cache-Control": "no-store, private" } });
  }
}
