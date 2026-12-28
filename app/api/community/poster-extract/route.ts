/**
 * POST /api/community/poster-extract (Phase 8A — Sarvam Document AI)
 *
 * SECURITY & ARCHITECTURE:
 * - Unconditionally fails closed (503) until genuine server-side user authentication
 *   and authorization exist. An env var asserting "auth verified" is NOT sufficient.
 * - Live Document AI extraction (`client.docAi.extract()`) also requires
 *   SARVAM_DOCUMENT_AI_ENABLED === "true", SARVAM_API_DISABLED !== "true", and SARVAM_API_KEY.
 * - Never creates an unrestricted public document upload endpoint.
 * - Never logs uploaded files or extracted content.
 *
 * Future authenticated integration (using installed sarvamai DocAiClient):
 *   const client = new SarvamAIClient({ apiSubscriptionKey: key });
 *   const job = await client.docAi.extract({
 *     file,
 *     schema: JSON.stringify(POSTER_EXTRACTION_SCHEMA),
 *     output_format: "json",
 *     mode: "basic",
 *   });
 *   // Poll client.docAi.getStatus(job.job_id) -> client.docAi.getResults(job.job_id)
 *   // Pass result through validatePosterExtraction(result, today, false).
 */
export async function POST() {
  return Response.json(
    {
      error: "Document AI poster extraction is unavailable until authenticated server backend is connected.",
    },
    {
      status: 503,
      headers: { "Cache-Control": "no-store, private" },
    },
  );
}
