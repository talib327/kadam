import { afterEach, describe, expect, it, vi } from "vitest";
import { getSarvamFeatureKey, isSarvamFeatureEnabled } from "../../lib/sarvam/config";

describe("getSarvamFeatureKey (server-only safety gate)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("fails closed when key is missing, blank, or feature flag is not 'true'", () => {
    vi.stubEnv("SARVAM_API_KEY", "");
    vi.stubEnv("SARVAM_WELCOME_ENABLED", "true");
    vi.stubEnv("SARVAM_API_DISABLED", "false");
    expect(getSarvamFeatureKey("SARVAM_WELCOME_ENABLED")).toBeNull();
    expect(isSarvamFeatureEnabled("SARVAM_WELCOME_ENABLED")).toBe(false);

    vi.stubEnv("SARVAM_API_KEY", "   ");
    expect(getSarvamFeatureKey("SARVAM_WELCOME_ENABLED")).toBeNull();

    vi.stubEnv("SARVAM_API_KEY", "fake-key");
    vi.stubEnv("SARVAM_VOICE_ENABLED", undefined);
    expect(getSarvamFeatureKey("SARVAM_VOICE_ENABLED")).toBeNull();

    vi.stubEnv("SARVAM_SPEAK_ENABLED", "false");
    expect(getSarvamFeatureKey("SARVAM_SPEAK_ENABLED")).toBeNull();
  });

  it("enables only the explicitly opted-in feature when kill switch is off", () => {
    vi.stubEnv("SARVAM_API_KEY", "  fake-key  ");
    vi.stubEnv("SARVAM_API_DISABLED", "false");
    vi.stubEnv("SARVAM_WELCOME_ENABLED", "true");
    vi.stubEnv("SARVAM_VOICE_ENABLED", "false");
    vi.stubEnv("SARVAM_SPEAK_ENABLED", "false");
    vi.stubEnv("SARVAM_MAYURA_ENABLED", "false");

    expect(getSarvamFeatureKey("SARVAM_WELCOME_ENABLED")).toBe("fake-key");
    expect(getSarvamFeatureKey("SARVAM_VOICE_ENABLED")).toBeNull();
    expect(getSarvamFeatureKey("SARVAM_SPEAK_ENABLED")).toBeNull();
    expect(getSarvamFeatureKey("SARVAM_MAYURA_ENABLED")).toBeNull();
  });

  it("global kill switch SARVAM_API_DISABLED=true overrides every enabled flag", () => {
    vi.stubEnv("SARVAM_API_KEY", "fake-key");
    vi.stubEnv("SARVAM_API_DISABLED", "true");
    for (const flag of [
      "SARVAM_WELCOME_ENABLED",
      "SARVAM_VOICE_ENABLED",
      "SARVAM_SPEAK_ENABLED",
      "SARVAM_MAYURA_ENABLED",
    ] as const) {
      vi.stubEnv(flag, "true");
      expect(getSarvamFeatureKey(flag)).toBeNull();
    }
  });
});
