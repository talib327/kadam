import { SarvamAIClient } from "sarvamai";
import { validateTranslatedOutput } from "@/lib/announcements/validation";
import {
  consumeCommunityQuota,
  isUuid,
  requireCommunityMember,
} from "@/lib/community/routeAuth";
import { getSarvamTranslateLocale, getTranslationRoute } from "@/lib/i18n/capabilities";
import { isSupportedLang } from "@/lib/i18n/languages";
import { getSarvamFeatureKey } from "@/lib/sarvam/config";
import { createSupabaseServiceClient } from "@/lib/supabase/server";

const DAILY_TRANSLATE_LIMIT = 20;

/**
 * POST /api/community/translate
 *
 * SECURITY:
 * - Disabled by default (SARVAM_COMMUNITY_TRANSLATE_ENABLED !== "true").
 * - Authenticated server-side via Supabase `getUser()` + active group membership RPC
 *   (no SUPABASE_AUTH_VERIFIED env placeholder).
 * - Fetches original message text SERVER-SIDE by `messageId` (never translates arbitrary client text).
 * - Checks Postgres `group_message_translations` cache BEFORE consuming quota or calling Sarvam.
 * - Writes new cache rows exclusively via server-only privileged client.
 */
export async function POST(request: Request) {
  const key = getSarvamFeatureKey("SARVAM_COMMUNITY_TRANSLATE_ENABLED");
  if (!key) {
    return Response.json(
      { error: "Community translation feature is currently disabled." },
      { status: 503, headers: { "Cache-Control": "no-store, private" } },
    );
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const groupId = body?.groupId;
  const messageId = body?.messageId;
  const targetLang = body?.targetLang;
  if (typeof groupId !== "string" || !isUuid(messageId) || !isSupportedLang(targetLang)) {
    return new Response(null, { status: 400, headers: { "Cache-Control": "no-store, private" } });
  }

  const auth = await requireCommunityMember(request, groupId);
  if (!auth.ok) return auth.response;

  // Fetch authoritative non-deleted message strictly under user-scoped RLS.
  const { data: msg, error: msgErr } = await auth.supabase
    .from("group_messages")
    .select("id, group_id, original_text, source_lang, deleted_at")
    .eq("id", messageId)
    .eq("group_id", groupId)
    .maybeSingle();

  if (msgErr || !msg || msg.deleted_at) {
    return new Response(null, { status: 404, headers: { "Cache-Control": "no-store, private" } });
  }

  const sourceLang = msg.source_lang;
  const text = String(msg.original_text ?? "").trim();
  if (!isSupportedLang(sourceLang) || !text) {
    return new Response(null, { status: 422, headers: { "Cache-Control": "no-store, private" } });
  }

  const route = getTranslationRoute(sourceLang, targetLang);
  if (route === "same") {
    return Response.json(
      { translatedText: text, model: "mayura:v1", isPivot: false, fromCache: true },
      { headers: { "Cache-Control": "no-store, private" } },
    );
  }

  // Check cached translation BEFORE consuming quota or invoking Sarvam.
  const { data: cached } = await auth.supabase
    .from("group_message_translations")
    .select("translated_text, provider_model, is_pivot")
    .eq("message_id", messageId)
    .eq("target_lang", targetLang)
    .maybeSingle();

  if (cached?.translated_text) {
    return Response.json(
      {
        translatedText: String(cached.translated_text),
        model: String(cached.provider_model),
        isPivot: Boolean(cached.is_pivot),
        fromCache: true,
      },
      { headers: { "Cache-Control": "no-store, private" } },
    );
  }

  if (route === "unsupported") {
    return new Response(null, { status: 422, headers: { "Cache-Control": "no-store, private" } });
  }
  const allowPivot = process.env.SARVAM_TRANSLATE_ALLOW_PIVOT === "true";
  if (route === "pivot_required" && !allowPivot) {
    return Response.json(
      { error: "Direct translation unavailable for this pair; English pivot is disabled." },
      { status: 422, headers: { "Cache-Control": "no-store, private" } },
    );
  }

  const sourceCode = getSarvamTranslateLocale(sourceLang);
  const targetCode = getSarvamTranslateLocale(targetLang);
  if (!sourceCode || !targetCode) {
    return new Response(null, { status: 422, headers: { "Cache-Control": "no-store, private" } });
  }

  const quota = await consumeCommunityQuota(auth.userId, "translate", DAILY_TRANSLATE_LIMIT);
  if (!quota.ok) {
    return new Response(null, { status: quota.status, headers: { "Cache-Control": "no-store, private" } });
  }

  const client = new SarvamAIClient({ apiSubscriptionKey: key });
  try {
    let translatedText = "";
    let model: "mayura:v1" | "sarvam-translate:v1" = "mayura:v1";
    let isPivot = false;

    if (route === "direct") {
      const res = await client.text.translate(
        {
          input: text,
          source_language_code: sourceCode as Parameters<typeof client.text.translate>[0]["source_language_code"],
          target_language_code: targetCode as Parameters<typeof client.text.translate>[0]["target_language_code"],
          model: "mayura:v1",
          mode: "formal",
          numerals_format: "international",
        },
        { timeoutInSeconds: 5, maxRetries: 0 },
      );
      const checked = validateTranslatedOutput(text, res.translated_text, targetLang);
      if (!checked.ok) return new Response(null, { status: 502 });
      translatedText = checked.text;
    } else {
      const hop1 = await client.text.translate(
        {
          input: text,
          source_language_code: sourceCode as Parameters<typeof client.text.translate>[0]["source_language_code"],
          target_language_code: "en-IN",
          model: "sarvam-translate:v1",
          mode: "formal",
          numerals_format: "international",
        },
        { timeoutInSeconds: 5, maxRetries: 0 },
      );
      const hop2 = await client.text.translate(
        {
          input: hop1.translated_text,
          source_language_code: "en-IN",
          target_language_code: targetCode as Parameters<typeof client.text.translate>[0]["target_language_code"],
          model: "sarvam-translate:v1",
          mode: "formal",
          numerals_format: "international",
        },
        { timeoutInSeconds: 5, maxRetries: 0 },
      );
      const checked = validateTranslatedOutput(text, hop2.translated_text, targetLang);
      if (!checked.ok) return new Response(null, { status: 502 });
      translatedText = checked.text;
      model = "sarvam-translate:v1";
      isPivot = true;
    }

    // Store trusted server translation in Postgres cache (service_role only).
    const service = createSupabaseServiceClient();
    if (service) {
      await service.from("group_message_translations").upsert(
        {
          message_id: messageId,
          target_lang: targetLang,
          translated_text: translatedText,
          provider_model: model,
          is_pivot: isPivot,
        },
        { onConflict: "message_id,target_lang" },
      );
    }

    return Response.json(
      { translatedText, model, isPivot, fromCache: false },
      { headers: { "Cache-Control": "no-store, private" } },
    );
  } catch {
    return new Response(null, { status: 502, headers: { "Cache-Control": "no-store, private" } });
  }
}
