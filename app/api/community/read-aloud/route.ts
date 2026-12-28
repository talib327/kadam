import { SarvamAIClient } from "sarvamai";
import {
  consumeCommunityQuota,
  isUuid,
  requireCommunityMember,
} from "@/lib/community/routeAuth";
import { getSarvamTtsLocale } from "@/lib/i18n/capabilities";
import { isSupportedLang } from "@/lib/i18n/languages";
import { getSarvamFeatureKey } from "@/lib/sarvam/config";

const DAILY_READ_ALOUD_LIMIT = 15;

/**
 * POST /api/community/read-aloud
 *
 * SECURITY:
 * - Kept strictly SEPARATE from /api/speak so /api/speak NEVER accepts arbitrary free text.
 * - Disabled by default (SARVAM_READ_ALOUD_ENABLED !== "true").
 * - Authenticated server-side via Supabase `getUser()` + active group membership RPC.
 * - Fetches non-deleted authorized message text (or cached translation) SERVER-SIDE by `messageId`.
 * - Atomic daily quota enforced before calling Bulbul v3.
 */
export async function POST(request: Request) {
  const key = getSarvamFeatureKey("SARVAM_READ_ALOUD_ENABLED");
  if (!key) {
    return Response.json(
      { error: "Message read-aloud feature is currently disabled." },
      { status: 503, headers: { "Cache-Control": "no-store, private" } },
    );
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const groupId = body?.groupId;
  const messageId = body?.messageId;
  const mode = body?.mode;
  const lang = body?.lang;
  if (
    typeof groupId !== "string" ||
    !isUuid(messageId) ||
    (mode !== "original" && mode !== "translated") ||
    !isSupportedLang(lang)
  ) {
    return new Response(null, { status: 400, headers: { "Cache-Control": "no-store, private" } });
  }

  const auth = await requireCommunityMember(request, groupId);
  if (!auth.ok) return auth.response;

  const { data: msg, error: msgErr } = await auth.supabase
    .from("group_messages")
    .select("id, group_id, original_text, source_lang, deleted_at")
    .eq("id", messageId)
    .eq("group_id", groupId)
    .maybeSingle();

  if (msgErr || !msg || msg.deleted_at) {
    return new Response(null, { status: 404, headers: { "Cache-Control": "no-store, private" } });
  }

  let speakText = "";
  let speakLang = lang;
  if (mode === "translated") {
    const { data: cached } = await auth.supabase
      .from("group_message_translations")
      .select("translated_text")
      .eq("message_id", messageId)
      .eq("target_lang", lang)
      .maybeSingle();
    if (!cached?.translated_text) {
      return new Response(null, { status: 404, headers: { "Cache-Control": "no-store, private" } });
    }
    speakText = String(cached.translated_text).trim();
  } else {
    speakText = String(msg.original_text ?? "").trim();
    if (isSupportedLang(msg.source_lang)) speakLang = msg.source_lang;
  }

  const ttsLocale = getSarvamTtsLocale(speakLang);
  if (!speakText || !ttsLocale) {
    return new Response(null, { status: 422, headers: { "Cache-Control": "no-store, private" } });
  }

  const quota = await consumeCommunityQuota(auth.userId, "read_aloud", DAILY_READ_ALOUD_LIMIT);
  if (!quota.ok) {
    return new Response(null, { status: quota.status, headers: { "Cache-Control": "no-store, private" } });
  }

  const client = new SarvamAIClient({ apiSubscriptionKey: key });
  try {
    const res = await client.textToSpeech.convert(
      {
        text: speakText.slice(0, 500),
        language_code: ttsLocale as Parameters<typeof client.textToSpeech.convert>[0]["language_code"],
        model: "bulbul:v3",
      },
      { timeoutInSeconds: 6, maxRetries: 0 },
    );
    const b64 = res.audios?.[0];
    if (!b64) return new Response(null, { status: 502, headers: { "Cache-Control": "no-store, private" } });
    const wav = Buffer.from(b64, "base64");
    if (wav.length < 44 || wav.subarray(0, 4).toString("ascii") !== "RIFF") {
      return new Response(null, { status: 502, headers: { "Cache-Control": "no-store, private" } });
    }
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
