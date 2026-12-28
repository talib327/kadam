import type { SupabaseClient } from "@supabase/supabase-js";
import { todayInIndia } from "@/lib/streak";
import {
  createSupabaseServerClient,
  createSupabaseServiceClient,
} from "@/lib/supabase/server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

export type CommunityAuthSuccess = {
  ok: true;
  userId: string;
  supabase: SupabaseClient;
};

export type CommunityAuthFailure = {
  ok: false;
  response: Response;
};

/**
 * Genuine server-side Supabase session + active group membership authorization.
 * - Replaces the temporary SUPABASE_AUTH_VERIFIED env-var placeholder completely.
 * - Always calls `supabase.auth.getUser()` (never trusts unverified `getSession()`).
 * - Always enforces `is_active_group_member` via Postgres RLS / SECURITY DEFINER RPC.
 */
export async function requireCommunityMember(
  request: Request,
  groupId: string,
  options?: {
    getClient?: () => Promise<SupabaseClient | null>;
  },
): Promise<CommunityAuthSuccess | CommunityAuthFailure> {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin") {
    return {
      ok: false,
      response: new Response(null, {
        status: 403,
        headers: { "Cache-Control": "no-store, private" },
      }),
    };
  }

  if (!isUuid(groupId)) {
    return {
      ok: false,
      response: Response.json(
        { error: "Invalid group identifier." },
        { status: 400, headers: { "Cache-Control": "no-store, private" } },
      ),
    };
  }

  const supabase = options?.getClient
    ? await options.getClient()
    : await createSupabaseServerClient();

  if (!supabase) {
    return {
      ok: false,
      response: Response.json(
        { error: "Supabase authentication is not configured." },
        { status: 503, headers: { "Cache-Control": "no-store, private" } },
      ),
    };
  }

  const { data: userData, error: userErr } = await supabase.auth.getUser();
  const user = userData?.user;
  if (userErr || !user) {
    return {
      ok: false,
      response: Response.json(
        { error: "Authentication required." },
        { status: 401, headers: { "Cache-Control": "no-store, private" } },
      ),
    };
  }

  const { data: isMember, error: memberErr } = await supabase.rpc(
    "is_active_group_member",
    { p_group_id: groupId },
  );
  if (memberErr || isMember !== true) {
    return {
      ok: false,
      response: Response.json(
        { error: "Active group membership required." },
        { status: 403, headers: { "Cache-Control": "no-store, private" } },
      ),
    };
  }

  return { ok: true, userId: user.id, supabase };
}

export type QuotaResult =
  | { ok: true }
  | { ok: false; status: 429 | 503 };

/**
 * Reserves one atomic unit of daily community voice/translation quota via Postgres RPC.
 * Uses the server-only privileged client so clients can never bypass or tamper with counters.
 */
export async function consumeCommunityQuota(
  userId: string,
  feature: "dictate" | "translate" | "read_aloud",
  dailyLimit: number,
  options?: {
    getServiceClient?: () => SupabaseClient | null;
    istDate?: string;
  },
): Promise<QuotaResult> {
  const service = options?.getServiceClient
    ? options.getServiceClient()
    : createSupabaseServiceClient();

  if (!service) {
    return { ok: false, status: 503 };
  }

  const istDate = options?.istDate ?? todayInIndia(new Date());
  const { data, error } = await service.rpc("consume_community_voice_quota", {
    p_user_id: userId,
    p_ist_date: istDate,
    p_feature: feature,
    p_limit: dailyLimit,
  });

  if (error) {
    return { ok: false, status: 503 };
  }
  return data === true ? { ok: true } : { ok: false, status: 429 };
}
