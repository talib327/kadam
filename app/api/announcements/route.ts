/**
 * Production boundary for POST /api/announcements (Phase 3A -> Phase 3B).
 *
 * SECURITY:
 * - Fails closed (503) on this branch because trusted server-side authentication
 *   (Supabase Auth) and shared group membership / RLS storage do NOT exist yet.
 * - NEVER trusts client-supplied authorId, role, or approved flags.
 * - NEVER exposes an unrestricted Mayura translation endpoint.
 * - Live Mayura translation (lib/announcements/translator.ts) also remains
 *   disabled by default unless SARVAM_MAYURA_ENABLED === "true".
 *
 * Phase 3B integration checklist (for backend developer):
 * 1. Authenticate requester session server-side (reject 401 if unauthenticated).
 * 2. Look up group & verify organiser membership in Postgres (reject 403 otherwise).
 * 3. Enforce atomic daily quota of 5 posts/organiser/day in Postgres (reject 429).
 * 4. Call createAnnouncementWithTranslation() with MayuraAnnouncementTranslator.
 * 5. Persist originalText + translations atomically and return the saved record.
 */
export async function POST() {
  return Response.json(
    {
      error: "Announcements backend unavailable until server authentication and database are connected.",
    },
    {
      status: 503,
      headers: { "Cache-Control": "no-store, private" },
    },
  );
}
