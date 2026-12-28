"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabasePublicConfig } from "./env";

let browserClient: SupabaseClient | null = null;

/**
 * Returns a singleton browser Supabase client when public config is set,
 * or null when connected mode is disabled/unconfigured.
 * Uses cookie persistence via @supabase/ssr so Next.js API routes verify the session.
 */
export function getSupabaseBrowserClient(): SupabaseClient | null {
  const config = getSupabasePublicConfig();
  if (!config) return null;
  if (!browserClient) {
    browserClient = createBrowserClient(config.url, config.publishableKey);
  }
  return browserClient;
}
