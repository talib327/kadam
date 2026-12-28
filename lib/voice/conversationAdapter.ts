import type { Lang } from "@/lib/types";
import type { PendingQuestion } from "./conversation";
import type { VoiceContext } from "./contract";

export type ProviderAvailability =
  | { ok: true; kind: "existing_pipeline" }
  | { ok: false; kind: "voice_agents"; reason: "provider_pending" };

/**
 * Minimal replaceable provider interface separating voice transport from Kadam's
 * strictly validated local action executor.
 */
export interface ConversationProvider {
  readonly id: "existing_pipeline" | "sarvam_voice_agents_placeholder";
  readonly liveAvailable: boolean;
  describe(): ProviderAvailability;
  submitTurn(input: {
    audio: Blob;
    lang: Lang;
    context: VoiceContext;
    pendingQuestion: PendingQuestion;
    signal: AbortSignal;
  }): Promise<Response>;
}

/**
 * Active default adapter reusing Kadam's existing Saaras v4 -> Sarvam 105B -> Bulbul v3
 * HTTP pipeline with ZERO extra or duplicate provider calls.
 */
export const existingPipelineAdapter: ConversationProvider = {
  id: "existing_pipeline",
  liveAvailable: false, // Controlled exclusively by server-side fail-closed feature flags.
  describe: () => ({ ok: true, kind: "existing_pipeline" }),
  submitTurn({ audio, lang, context, pendingQuestion, signal }) {
    const body = new FormData();
    body.append("audio", audio, "voice");
    body.append("lang", lang);
    body.append("context", context);
    if (pendingQuestion) body.append("pendingQuestion", pendingQuestion);
    return fetch("/api/voice", {
      method: "POST",
      body,
      signal: AbortSignal.any([signal, AbortSignal.timeout(13000)]),
    });
  },
};

/**
 * Fail-closed placeholder for future @sarvam/voice-agents-sdk/browser integration.
 * Always rejects session creation until:
 * 1. Dependency installation is explicitly approved,
 * 2. Sarvam dashboard org_id/workspace_id/app_id are provisioned, and
 * 3. A secure server-side signed WebSocket URL / proxy is approved (no browser API keys).
 */
export const sarvamVoiceAgentsPlaceholder: ConversationProvider = {
  id: "sarvam_voice_agents_placeholder",
  liveAvailable: false,
  describe: () => ({ ok: false, kind: "voice_agents", reason: "provider_pending" }),
  async submitTurn() {
    throw new Error("Sarvam Voice Agents live integration is not yet configured.");
  },
};
