import { describe, expect, it } from "vitest";
import { EXERCISE_CATALOG } from "@/lib/exercise/catalog";
import {
  CONFIRM_TTL_MS,
  createExerciseConfirm,
  doesConfirmationSnapshotMatch,
  toConfirmationSnapshot,
} from "@/lib/exercise/voiceResolver";
import { SUPPORTED_LANGS } from "@/lib/i18n/languages";
import { ACK_KEYS, buildNavigationAckText, validateSpeakRequest } from "@/lib/voice/confirmation";
import { validateVoiceResponse } from "@/lib/voice/contract";
import {
  clearConversation,
  CONVERSATION_TTL_MS,
  createActivityConfirmSnapshot,
  createConversationState,
  doesActivityConfirmMatch,
  isConversationActive,
  parseSpokenMinutes,
  updateConversation,
} from "@/lib/voice/conversation";
import {
  existingPipelineAdapter,
  sarvamVoiceAgentsPlaceholder,
} from "@/lib/voice/conversationAdapter";

describe("Phase 6C — in-memory conversation state & expiry", () => {
  it("tracks structured fields without transcripts and expires automatically after 60s", () => {
    const start = 1_700_000_000_000;
    const initial = createConversationState(1);
    expect(isConversationActive(initial, start)).toBe(false);

    const active = updateConversation(
      initial,
      {
        activeTask: "activity_log",
        pendingQuestion: "activity_duration",
        pendingActivity: "walk",
        pendingDay: "today",
      },
      start,
    );
    expect(isConversationActive(active, start)).toBe(true);
    expect(isConversationActive(active, start + CONVERSATION_TTL_MS - 1)).toBe(true);
    expect(isConversationActive(active, start + CONVERSATION_TTL_MS)).toBe(false);

    const cleared = clearConversation(2);
    expect(cleared.sessionId).toBe(2);
    expect(cleared.activeTask).toBe("idle");
    expect(cleared.pendingQuestion).toBeNull();
    expect(cleared.pendingActivity).toBeNull();
  });
});

describe("Phase 6C — spoken minutes parsing (digits, Indic numerals, words)", () => {
  it("parses ASCII, Indic digits, and English/Hindi/Hinglish number words without inventing values", () => {
    expect(parseSpokenMinutes("20 minutes")).toBe(20);
    expect(parseSpokenMinutes("२० मिनट")).toBe(20);
    expect(parseSpokenMinutes("৩০ মিনিট")).toBe(30);
    expect(parseSpokenMinutes("twenty minutes")).toBe(20);
    expect(parseSpokenMinutes("बीस मिनट")).toBe(20);
    expect(parseSpokenMinutes("forty five")).toBe(45);
    expect(parseSpokenMinutes("bees minute")).toBe(20);
    expect(parseSpokenMinutes("0 minutes")).toBeNull();
    expect(parseSpokenMinutes("250 minutes")).toBeNull();
    expect(parseSpokenMinutes("I walked today")).toBeNull();
    // Batch 1 safety: reject times of day, health/pain, exercise counts, and ambiguous numbers.
    expect(parseSpokenMinutes("6:30")).toBeNull();
    expect(parseSpokenMinutes("6 am")).toBeNull();
    expect(parseSpokenMinutes("7 बजे")).toBeNull();
    expect(parseSpokenMinutes("knee pain for 2 days")).toBeNull();
    expect(parseSpokenMinutes("10 reps")).toBeNull();
    expect(parseSpokenMinutes("3 sets")).toBeNull();
    expect(parseSpokenMinutes("1000 steps")).toBeNull();
    expect(parseSpokenMinutes("10 or 20 minutes")).toBeNull();
  });

  it("scopes activity_confirm snapshots separately and rejects stale/expired/mismatched Yes", () => {
    const start = 1_700_000_000_000;
    const snapA = createActivityConfirmSnapshot([{ activity: "walk", day: "today", minutes: 20, note: "" }], 1, 10, start);
    expect(doesActivityConfirmMatch(snapA, snapA, start + 1000)).toBe(true);
    expect(doesActivityConfirmMatch(snapA, snapA, start + 31_000)).toBe(false);
    const snapB = createActivityConfirmSnapshot([{ activity: "yoga", day: "today", minutes: 15, note: "" }], 1, 11, start + 500);
    expect(doesActivityConfirmMatch(snapB, snapA, start + 1000)).toBe(false);
    expect(doesActivityConfirmMatch(null, snapA, start + 1000)).toBe(false);
  });
});

describe("Phase 6C — ConversationProvider adapter & strict contract", () => {
  it("keeps Sarvam Voice Agents placeholder strictly fail-closed while existing pipeline stays ready", async () => {
    expect(existingPipelineAdapter.describe()).toEqual({ ok: true, kind: "existing_pipeline" });
    expect(sarvamVoiceAgentsPlaceholder.liveAvailable).toBe(false);
    expect(sarvamVoiceAgentsPlaceholder.describe()).toEqual({
      ok: false,
      kind: "voice_agents",
      reason: "provider_pending",
    });
    await expect(
      sarvamVoiceAgentsPlaceholder.submitTurn({
        audio: new Blob(["x"]),
        lang: "en",
        context: "general",
        pendingQuestion: null,
        signal: new AbortController().signal,
      }),
    ).rejects.toThrow();
  });

  it("validates provide_duration strictly (1..180 integers only)", () => {
    expect(validateVoiceResponse({ intent: "provide_duration", minutes: 20 })).toMatchObject({
      intent: "provide_duration",
      minutes: 20,
    });
    for (const bad of [0, 181, -5, 12.5, "20", null, undefined]) {
      expect(validateVoiceResponse({ intent: "provide_duration", minutes: bad }).intent).toBe("clarify");
    }
  });

  it("validates all 20 ACK_KEYS across all 11 languages", () => {
    expect(ACK_KEYS).toHaveLength(20);
    for (const lang of SUPPORTED_LANGS) {
      for (const ack of ACK_KEYS) {
        expect(validateSpeakRequest({ type: "navigation_ack", lang, ack }).ok).toBe(true);
        expect(buildNavigationAckText(lang, ack).trim().length).toBeGreaterThan(0);
      }
    }
  });
});

describe("Phase 6B regression — delayed Yes confirmation snapshot protection", () => {
  it("rejects delayed Yes when exerciseId, nonce, sessionId, or expiry mismatches", () => {
    const start = 1_700_000_000_000;
    const confirmA = createExerciseConfirm(EXERCISE_CATALOG[0], 1, 100, start);
    const snapshotA = toConfirmationSnapshot(confirmA);

    // Matching snapshot succeeds before expiry.
    expect(doesConfirmationSnapshotMatch(confirmA, snapshotA, start + 1000)).toBe(true);

    // Expired snapshot rejected.
    expect(doesConfirmationSnapshotMatch(confirmA, snapshotA, start + CONFIRM_TTL_MS)).toBe(false);

    // Replaced by Exercise B -> delayed Yes holding snapshotA MUST be rejected!
    const confirmB = createExerciseConfirm(EXERCISE_CATALOG[1], 2, 101, start + 500);
    expect(doesConfirmationSnapshotMatch(confirmB, snapshotA, start + 1000)).toBe(false);

    // Cancelled confirmation rejected.
    expect(doesConfirmationSnapshotMatch(null, snapshotA, start + 1000)).toBe(false);

    // Missing snapshot rejected.
    expect(doesConfirmationSnapshotMatch(confirmA, null, start + 1000)).toBe(false);
  });
});
