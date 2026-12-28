import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { getSupabasePublicConfig, getSupabaseServiceConfig } from "./env";

/**
 * Creates a fresh per-request user-scoped Supabase server client using cookies.
 * Always verify identity with `supabase.auth.getUser()` (never trust `getSession()` alone).
 */
export async function createSupabaseServerClient(): Promise<SupabaseClient | null> {
  if (typeof window !== "undefined") {
    throw new Error("createSupabaseServerClient() can only be called on the server.");
  }
  const config = getSupabasePublicConfig();
  if (!config) return null;

  const cookieStore = await cookies();
  return createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Setting cookies inside read-only Server Components is safely ignored;
          // proxy.ts refreshes cookies on incoming requests.
        }
      },
    },
  });
}

/**
 * Creates a server-only privileged client STRICTLY for:
 * - writing trusted server-generated rows to `group_message_translations`, and
 * - calling `consume_community_voice_quota` atomically.
 * Ordinary CRUD/messages MUST use the user-scoped client under Postgres RLS.
 */
export function createSupabaseServiceClient(): SupabaseClient | null {
  if (typeof window !== "undefined") {
    throw new Error("createSupabaseServiceClient() cannot run in the browser.");
  }
  const config = getSupabaseServiceConfig();
  if (!config) return null;

  return createClient(config.url, config.secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
