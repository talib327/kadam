import { SarvamAIClient } from "sarvamai";
import {
  consumeCommunityQuota,
  requireCommunityMember,
} from "@/lib/community/routeAuth";
import { getSarvamDictateLocale, getSarvamSttLocale } from "@/lib/i18n/capabilities";
import { isSupportedLang } from "@/lib/i18n/languages";
import { getSarvamFeatureKey } from "@/lib/sarvam/config";

const DAILY_DICTATE_LIMIT = 15;

/**
 * POST /api/community/dictate
 *
 * SECURITY & ARCHITECTURE:
 * - Disabled by default: requires SARVAM_DICTATE_ENABLED === "true", SARVAM_API_DISABLED !== "true",
 *   and SARVAM_API_KEY.
 * - Authenticated server-side via Supabase `getUser()` + active group membership RPC
 *   (no SUPABASE_AUTH_VERIFIED env placeholder).
 * - Atomic daily quota enforced via Postgres `consume_community_voice_quota` before calling Sarvam.
 * - Never stores audio recordings and never auto-sends messages (returns editable draft only).
 */
export async function POST(request: Request) {
  const key = getSarvamFeatureKey("SARVAM_DICTATE_ENABLED");
  if (!key || process.env.NODE_ENV === "development") {
    return Response.json(
      { error: "Dictate feature is currently disabled." },
      { status: 503, headers: { "Cache-Control": "no-store, private" } },
    );
  }
  if (Number(request.headers.get("content-length") ?? Infinity) > 2_100_000) {
    return new Response(null, { status: 413, headers: { "Cache-Control": "no-store, private" } });
  }

  const form = await request.formData().catch(() => null);
  const lang = form?.get("lang");
  const audio = form?.get("audio");
  const groupId = form?.get("groupId");
  if (
    !isSupportedLang(lang) ||
    typeof groupId !== "string" ||
    !(audio instanceof Blob) ||
    !audio.size ||
    audio.size > 2_000_000 ||
    !/^audio\/(webm|mp4|ogg|wav)(;|$)/.test(audio.type)
  ) {
    return new Response(null, { status: 400, headers: { "Cache-Control": "no-store, private" } });
  }

  const auth = await requireCommunityMember(request, groupId);
  if (!auth.ok) return auth.response;

  const dictateLocale = getSarvamDictateLocale(lang);
  if (!dictateLocale) {
    return new Response(null, { status: 400, headers: { "Cache-Control": "no-store, private" } });
  }

  const quota = await consumeCommunityQuota(auth.userId, "dictate", DAILY_DICTATE_LIMIT);
  if (!quota.ok) {
    return new Response(null, { status: quota.status, headers: { "Cache-Control": "no-store, private" } });
  }

  const client = new SarvamAIClient({ apiSubscriptionKey: key });
  const file = audio.slice(0, audio.size, audio.type.split(";")[0]);
  try {
    const res = await client.dictate.transcribe(
      {
        file,
        language_code: dictateLocale as Parameters<typeof client.dictate.transcribe>[0]["language_code"],
        mode: "codemix",
        style: { preset: "clean" },
      },
      { timeoutInSeconds: 6, maxRetries: 0 },
    );
    const cleaned = (res.text ?? "").trim();
    const rawTranscript = (res.transcript ?? "").trim();
    if (cleaned) {
      return Response.json(
        { text: cleaned, provider: "dictate", degraded: Boolean(res.degraded) },
        { headers: { "Cache-Control": "no-store, private" } },
      );
    }
    if (rawTranscript) {
      return Response.json(
        { text: rawTranscript, provider: "dictate", degraded: true },
        { headers: { "Cache-Control": "no-store, private" } },
      );
    }
    const sttLocale = getSarvamSttLocale(lang);
    if (res.degraded && sttLocale) {
      const fallback = await client.speechToText.transcribe(
        {
          file,
          model: "saaras:v4",
          language_code: sttLocale as Parameters<typeof client.speechToText.transcribe>[0]["language_code"],
        },
        { timeoutInSeconds: 5, maxRetries: 0 },
      );
      return Response.json(
        { text: (fallback.transcript ?? "").trim(), provider: "saaras_fallback", degraded: true },
        { headers: { "Cache-Control": "no-store, private" } },
      );
    }
    return Response.json(
      { text: "", provider: "dictate", degraded: false },
      { headers: { "Cache-Control": "no-store, private" } },
    );
  } catch {
    return new Response(null, { status: 502, headers: { "Cache-Control": "no-store, private" } });
  }
}
