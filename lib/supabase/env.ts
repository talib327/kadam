/**
 * Safe Supabase environment variable readers (variable NAMES only — zero hardcoded secrets).
 * Connected mode remains disabled until genuine configuration is supplied separately.
 */
export type SupabasePublicConfig = {
  url: string;
  publishableKey: string;
};

export function getSupabasePublicConfig(
  env?: Record<string, string | undefined>,
): SupabasePublicConfig | null {
  // Read NEXT_PUBLIC_* via explicit direct member expressions when `env` is omitted
  // so Next.js/Webpack statically inlines them into browser bundles.
  const url = env
    ? env.NEXT_PUBLIC_SUPABASE_URL?.trim()
    : process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey = env
    ? env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
      env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
    : process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !publishableKey) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  } catch {
    return null;
  }
  return { url, publishableKey };
}

export function isSupabaseConfigured(env?: Record<string, string | undefined>): boolean {
  return getSupabasePublicConfig(env) !== null;
}

/**
 * Server-only privileged key reader.
 * Strictly for writing trusted server-translated cache rows and incrementing
 * atomic usage quotas inside Next.js API Route Handlers.
 * NEVER call from client components or expose via NEXT_PUBLIC_*.
 */
export function getSupabaseServiceConfig(
  env?: Record<string, string | undefined>,
): { url: string; secretKey: string } | null {
  if (typeof window !== "undefined") {
    throw new Error("Server-only Supabase secret key cannot be accessed in the browser.");
  }
  const source = env ?? process.env;
  const url = source.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const secretKey =
    source.SUPABASE_SECRET_KEY?.trim() || source.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !secretKey) return null;
  return { url, secretKey };
}
