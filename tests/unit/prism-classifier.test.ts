import { describe, expect, it, vi } from "vitest";
import {
  classifyUncertainActivityWithPrism,
  evaluatePrismAnswer,
  PRISM_MIN_BUDGET_MS,
  shouldInvokePrismFallback,
} from "@/lib/prism/activityClassifier";
import { validateVoiceResponse } from "@/lib/voice/contract";

describe("Phase 8B — Sarvam Prism activity classification", () => {
  it("invokes Prism fallback ONLY for uncertain potential activity utterances", () => {
    const clarify = validateVoiceResponse({ intent: "clarify" });
    expect(shouldInvokePrismFallback(clarify, "Maine 20 minute walk kiya", null)).toBe(true);
    expect(shouldInvokePrismFallback(clarify, "I rode my bicycle to the market", null)).toBe(true);

    // Must NEVER invoke for clear intents, pending follow-ups, health, nav, control, cancel/back.
    expect(shouldInvokePrismFallback(validateVoiceResponse({ intent: "log", entries: [{ activity: "walk", day: "today", minutes: 20 }] }), "I walked 20 minutes", null)).toBe(false);
    expect(shouldInvokePrismFallback(validateVoiceResponse({ intent: "health" }), "My knee hurts", null)).toBe(false);
    expect(shouldInvokePrismFallback(clarify, "My knee pain is bad", null)).toBe(false);
    expect(shouldInvokePrismFallback(clarify, "Open walking group", null)).toBe(false);
    expect(shouldInvokePrismFallback(clarify, "Pause exercise", null)).toBe(false);
    expect(shouldInvokePrismFallback(clarify, "Cancel", null)).toBe(false);
    expect(shouldInvokePrismFallback(clarify, "I walked", "activity_duration")).toBe(false);
    expect(shouldInvokePrismFallback(clarify, "   ", null)).toBe(false);
  });

  it("evaluates provider probabilities & margin strictly without inventing scores", () => {
    const confident = evaluatePrismAnswer({
      type: "choice",
      choice: "cycling",
      confidence: 0.78,
      probabilities: { walk: 0.05, yoga: 0.02, badminton: 0.01, table_tennis: 0.01, cycling: 0.85, other: 0.02, unclear: 0.04 },
    });
    expect(confident.ok).toBe(true);
    if (confident.ok) {
      expect(confident.decision).toBe("cycling");
      expect(confident.probability).toBe(0.85);
      expect(confident.confidence).toBe(0.78);
    }

    // Ambiguous / close margin rejected.
    const close = evaluatePrismAnswer({
      type: "choice",
      choice: "walk",
      confidence: 0.2,
      probabilities: { walk: 0.48, yoga: 0.42, unclear: 0.1 },
    });
    expect(close.ok).toBe(false);
    if (!close.ok) expect(close.reason).toBe("low_confidence");

    // Unclear choice rejected.
    const unclear = evaluatePrismAnswer({
      type: "choice",
      choice: "unclear",
      confidence: 0.7,
      probabilities: { walk: 0.1, unclear: 0.9 },
    });
    expect(unclear).toMatchObject({ ok: false, reason: "unclear" });

    // Invalid shape rejected.
    expect(evaluatePrismAnswer({ type: "noul" })).toEqual({ ok: false, reason: "invalid_output" });
  });

  it("calls mocked Decisions API with model 'sarvam-prism' and respects budget & disabled state", async () => {
    const create = vi.fn().mockResolvedValue({
      model: "sarvam-prism",
      answers: {
        activity: {
          type: "choice",
          choice: "walk",
          confidence: 0.8,
          probabilities: { walk: 0.86, yoga: 0.02, badminton: 0.02, table_tennis: 0.02, cycling: 0.02, other: 0.02, unclear: 0.04 },
        },
      },
      usage: { input_tokens: 40 },
    });

    const okRes = await classifyUncertainActivityWithPrism({
      transcript: "Park mein 15 minute chala",
      remainingBudgetMs: 3000,
      client: { decisions: { create } as never },
    });
    expect(okRes.ok && okRes.decision).toBe("walk");
    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0][0].model).toBe("sarvam-prism");

    // Insufficient remaining budget skips API call completely.
    const skipped = await classifyUncertainActivityWithPrism({
      transcript: "Park mein chala",
      remainingBudgetMs: PRISM_MIN_BUDGET_MS - 1,
      client: { decisions: { create } as never },
    });
    expect(skipped).toEqual({ ok: false, reason: "budget_exhausted" });
    expect(create).toHaveBeenCalledTimes(1);

    // Disabled by default when no mock client is supplied.
    vi.stubEnv("SARVAM_API_DISABLED", "true");
    vi.stubEnv("SARVAM_PRISM_ENABLED", "false");
    try {
      const disabled = await classifyUncertainActivityWithPrism({
        transcript: "I walked",
        remainingBudgetMs: 3000,
      });
      expect(disabled).toEqual({ ok: false, reason: "disabled" });
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
