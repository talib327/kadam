import type { SupabaseClient } from "@supabase/supabase-js";
import type { Lang } from "@/lib/types";

export type AuthEnsureResult =
  | { ok: true; userId: string; isAnonymous: boolean; created: boolean }
  | { ok: false; error: "auth_required" | "rate_limited" | "network_error" };

let inFlightSignIn: Promise<AuthEnsureResult> | null = null;

/**
 * Ensures a single Supabase Anonymous Auth session exists when the user
 * intentionally enters connected community mode.
 * - Checks existing session FIRST (never creates duplicate anonymous users).
 * - Deduplicates concurrent calls via an in-flight singleton promise.
 * - Never called automatically during local diary usage.
 * - Clearing browser data / changing phones loses anonymous access until linked later.
 */
export async function ensureAnonymousSession(
  client: SupabaseClient,
): Promise<AuthEnsureResult> {
  if (inFlightSignIn) return inFlightSignIn;

  inFlightSignIn = (async (): Promise<AuthEnsureResult> => {
    try {
      const existing = await client.auth.getUser();
      if (existing.data?.user) {
        return {
          ok: true,
          userId: existing.data.user.id,
          isAnonymous: Boolean(existing.data.user.is_anonymous),
          created: false,
        };
      }
      // Re-check local session only if getUser reported missing session (avoids needless signup).
      const signedIn = await client.auth.signInAnonymously();
      if (signedIn.error || !signedIn.data?.user) {
        const msg = signedIn.error?.message?.toLowerCase() ?? "";
        if (signedIn.error?.status === 429 || msg.includes("rate limit")) {
          return { ok: false, error: "rate_limited" };
        }
        return { ok: false, error: "auth_required" };
      }
      return {
        ok: true,
        userId: signedIn.data.user.id,
        isAnonymous: Boolean(signedIn.data.user.is_anonymous),
        created: true,
      };
    } catch {
      return { ok: false, error: "network_error" };
    }
  })().finally(() => {
    inFlightSignIn = null;
  });

  return inFlightSignIn;
}

/**
 * Synchronizes ONLY the minimum necessary community profile (`display_name`, `preferred_lang`).
 * NEVER uploads local diary logs, activity counts, step history, or virtual plant data.
 */
export async function syncCommunityProfile(
  client: SupabaseClient,
  input: { userId: string; displayName: string; preferredLang: Lang },
): Promise<{ ok: true } | { ok: false; error: "invalid_input" | "network_error" | "forbidden" }> {
  const safeName = input.displayName.trim().slice(0, 40);
  if (!safeName) return { ok: false, error: "invalid_input" };

  try {
    const { error } = await client.from("profiles").upsert(
      {
        id: input.userId,
        display_name: safeName,
        preferred_lang: input.preferredLang,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" },
    );
    if (error) {
      if (error.code === "42501") return { ok: false, error: "forbidden" };
      return { ok: false, error: "network_error" };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "network_error" };
  }
}

export function resetAuthInFlightForTests(): void {
  inFlightSignIn = null;
}
