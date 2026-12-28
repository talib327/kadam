import { describe, expect, it } from "vitest";
import { EXERCISE_CATALOG, filterExercisesByCategory } from "@/lib/exercise/catalog";
import {
  applyConfirmedExerciseLog,
  INITIAL_SESSION_STATE,
  sessionReducer,
} from "@/lib/exercise/session";
import type { ExerciseItem } from "@/lib/exercise/types";
import {
  CONFIRM_TTL_MS,
  createExerciseConfirm,
  isConfirmationValid,
  resolveDisplayedExercise,
} from "@/lib/exercise/voiceResolver";
import { SUPPORTED_LANGS } from "@/lib/i18n/languages";
import { ACK_KEYS, buildNavigationAckText, validateSpeakRequest } from "@/lib/voice/confirmation";
import { validateVoiceResponse } from "@/lib/voice/contract";

const SYNTHETIC_APPROVED_FIXTURE: ExerciseItem = {
  ...EXERCISE_CATALOG[0],
  id: "synthetic-approved-test-only",
  reviewStatus: "approved",
  reviewedBy: "Unit Test Fixture",
  reviewedAt: "2026-12-27",
  activityType: "yoga",
};

describe("Phase 6B — voiceResolver (catalog, position, multi-match, unknown)", () => {
  it("resolves unique category, exact ID, and displayed position strictly from visible list", () => {
    const resCat = resolveDisplayedExercise(EXERCISE_CATALOG, { lang: "en", category: "beginner_yoga" });
    expect(resCat.kind).toBe("unique");
    if (resCat.kind === "unique") expect(resCat.item.id).toBe("demo-beginner-yoga");

    const filtered = filterExercisesByCategory(EXERCISE_CATALOG, "chair_based");
    const pos1 = resolveDisplayedExercise(filtered, { lang: "en", position: 1 });
    expect(pos1.kind).toBe("unique");
    if (pos1.kind === "unique") expect(pos1.item.id).toBe("demo-chair-based");

    // Out-of-range position against filtered list must return none (never fall back to hidden items).
    expect(resolveDisplayedExercise(filtered, { lang: "en", position: 2 }).kind).toBe("none");
  });

  it("handles multiple matches, unknown exercises, and URL/invalid queries safely", () => {
    const multi = resolveDisplayedExercise(EXERCISE_CATALOG, { lang: "en", activity: "yoga" });
    expect(multi.kind).toBe("multiple");
    if (multi.kind === "multiple") expect(multi.items.length).toBeGreaterThanOrEqual(2);

    expect(resolveDisplayedExercise(EXERCISE_CATALOG, { lang: "en", query: "handstand" }).kind).toBe("none");
    expect(resolveDisplayedExercise(EXERCISE_CATALOG, { lang: "en", query: "https://evil.test" }).kind).toBe("none");
    expect(resolveDisplayedExercise([], { lang: "en", position: 1 }).kind).toBe("none");
  });
});

describe("Phase 6B — 30-second scoped exercise confirmation", () => {
  it("enforces nonce matching and 30s expiration", () => {
    const item = EXERCISE_CATALOG[0];
    const start = 1_700_000_000_000;
    const pending = createExerciseConfirm(item, 42, 1, start);

    expect(isConfirmationValid(pending, 42, start)).toBe(true);
    expect(isConfirmationValid(pending, 42, start + CONFIRM_TTL_MS - 1)).toBe(true);
    expect(isConfirmationValid(pending, 42, start + CONFIRM_TTL_MS)).toBe(false); // expired
    expect(isConfirmationValid(pending, 99, start)).toBe(false); // stale nonce
    expect(isConfirmationValid(null, 42, start)).toBe(false);
  });
});

describe("Phase 6B — explicit state-aware sessionReducer transitions", () => {
  it("keeps slower ON when repeated, handles pause twice, resume twice, and step boundaries", () => {
    let s = sessionReducer(INITIAL_SESSION_STATE, { type: "START", exercise: EXERCISE_CATALOG[0] });
    s = sessionReducer(s, { type: "SHOW_INSTRUCTION" });
    s = sessionReducer(s, { type: "BEGIN_STEP" });
    expect(s.status).toBe("ACTIVE");

    // Repeated SET_SLOWER stays true (never toggles back to normal).
    s = sessionReducer(s, { type: "SET_SLOWER", value: true });
    s = sessionReducer(s, { type: "SET_SLOWER", value: true });
    expect(s.slower).toBe(true);

    // Pause twice stays paused.
    s = sessionReducer(s, { type: "PAUSE" });
    expect(s.status).toBe("PAUSED");
    const pausedAgain = sessionReducer(s, { type: "PAUSE" });
    expect(pausedAgain.status).toBe("PAUSED");

    // Resume twice returns to ACTIVE without resetting step/timer.
    s = sessionReducer(s, { type: "RESUME" });
    expect(s.status).toBe("ACTIVE");
    s = sessionReducer(s, { type: "TICK" });
    const afterTick = s.elapsedSeconds;
    const resumedAgain = sessionReducer(s, { type: "RESUME" });
    expect(resumedAgain.status).toBe("ACTIVE");
    expect(resumedAgain.elapsedSeconds).toBe(afterTick);

    // Previous at step 0 clamps to 0.
    s = sessionReducer(s, { type: "PREVIOUS" });
    expect(s.stepIndex).toBe(0);

    // Stop twice stays EXITED.
    s = sessionReducer(s, { type: "STOP" });
    expect(s.status).toBe("EXITED");
    s = sessionReducer(s, { type: "STOP" });
    expect(s.status).toBe("EXITED");
  });

  it("blocks demo logging and allows synthetic approved completion only once with explicit Yes", () => {
    const today = "2026-12-27";
    const demoAttempt = applyConfirmedExerciseLog([], EXERCISE_CATALOG[0], today, true, false);
    expect(demoAttempt.didLog).toBe(false);
    expect(demoAttempt.reason).toBe("demo");

    const declined = applyConfirmedExerciseLog([], SYNTHETIC_APPROVED_FIXTURE, today, false, false);
    expect(declined.didLog).toBe(false);

    const first = applyConfirmedExerciseLog([], SYNTHETIC_APPROVED_FIXTURE, today, true, false);
    expect(first.didLog).toBe(true);
    expect(first.logs).toHaveLength(1);

    const duplicate = applyConfirmedExerciseLog(first.logs, SYNTHETIC_APPROVED_FIXTURE, today, true, true);
    expect(duplicate.didLog).toBe(false);
    expect(duplicate.reason).toBe("already_logged");
  });
});

describe("Phase 6B — contract validation & 11-language exercise acknowledgements", () => {
  it("validates Phase 6B intents and rejects invalid actions, URLs, and out-of-range positions", () => {
    expect(validateVoiceResponse({ intent: "exercise_discover", category: "beginner_yoga" })).toMatchObject({
      intent: "exercise_discover",
      category: "beginner_yoga",
    });
    expect(validateVoiceResponse({ intent: "exercise_select", position: 1 })).toMatchObject({
      intent: "exercise_select",
      position: 1,
    });
    expect(validateVoiceResponse({ intent: "exercise_select", position: 999 }).intent).toBe("clarify");
    expect(validateVoiceResponse({ intent: "exercise_select", exerciseQuery: "https://bad.test" }).intent).toBe("clarify");
    expect(validateVoiceResponse({ intent: "exercise_confirm", decision: "yes" })).toMatchObject({
      intent: "exercise_confirm",
      decision: "yes",
    });
    expect(validateVoiceResponse({ intent: "exercise_confirm", decision: "maybe" }).intent).toBe("clarify");
    expect(validateVoiceResponse({ intent: "exercise_control", action: "pause" })).toMatchObject({
      intent: "exercise_control",
      action: "pause",
    });
    expect(validateVoiceResponse({ intent: "exercise_control", action: "delete_all" }).intent).toBe("clarify");
  });

  it("validates all 16 ACK_KEYS across all 11 languages", () => {
    for (const lang of SUPPORTED_LANGS) {
      for (const ack of ACK_KEYS) {
        expect(validateSpeakRequest({ type: "navigation_ack", lang, ack }).ok).toBe(true);
        expect(buildNavigationAckText(lang, ack).trim().length).toBeGreaterThan(0);
      }
    }
  });
});
