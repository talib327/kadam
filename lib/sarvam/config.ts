export type SarvamFeatureFlag =
  | "SARVAM_WELCOME_ENABLED"
  | "SARVAM_VOICE_ENABLED"
  | "SARVAM_SPEAK_ENABLED"
  | "SARVAM_MAYURA_ENABLED"
  | "SARVAM_DICTATE_ENABLED"
  | "SARVAM_COMMUNITY_TRANSLATE_ENABLED"
  | "SARVAM_READ_ALOUD_ENABLED"
  | "SARVAM_DOCUMENT_AI_ENABLED"
  | "SARVAM_PRISM_ENABLED";

export type SarvamGateReason = "kill_switch" | "feature_disabled" | "missing_key";

export type SarvamFeatureStatus =
  | { ok: true; key: string }
  | { ok: false; reason: SarvamGateReason };

/**
 * Single server-side gate for every live Sarvam AI integration.
 * Never logs or exposes API key values.
 */
export function getSarvamFeatureStatus(flag: SarvamFeatureFlag): SarvamFeatureStatus {
  if (process.env.SARVAM_API_DISABLED === "true") {
    return { ok: false, reason: "kill_switch" };
  }
  if (process.env[flag] !== "true") {
    return { ok: false, reason: "feature_disabled" };
  }
  const key = process.env.SARVAM_API_KEY?.trim();
  if (!key) {
    return { ok: false, reason: "missing_key" };
  }
  return { ok: true, key };
}

export function getSarvamFeatureKey(flag: SarvamFeatureFlag): string | null {
  const status = getSarvamFeatureStatus(flag);
  return status.ok ? status.key : null;
}

export function isSarvamFeatureEnabled(flag: SarvamFeatureFlag): boolean {
  return getSarvamFeatureKey(flag) !== null;
}
