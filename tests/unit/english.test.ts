import { describe, expect, it } from "vitest";
import { messages } from "@/messages";
import { EXERCISE_CATALOG } from "@/lib/exercise/catalog";
import { buildDemoInvitations, formatTimeDisplay, getLocalizedInvitationField } from "@/lib/community/invitations";

describe("English content", () => {
  it("provides the full translation structure without regional-language fallbacks", () => {
    const check = (reference: object, translated: object) => {
      expect(Object.keys(translated).sort()).toEqual(Object.keys(reference).sort());
      for (const [key, value] of Object.entries(translated)) {
        if (typeof value === "object" && value !== null && !Array.isArray(value)) {
          check((reference as Record<string, object>)[key], value);
        } else if (typeof value === "string") {
          expect(value.trim().length).toBeGreaterThan(0);
          expect(value).not.toMatch(/[\u0900-\u097f\u0c80-\u0cff]/);
        }
      }
    };
    check(messages.hi, messages.en);
    expect(messages.en.streakDays(1)).toBe("1 day");
    expect(messages.en.garden.activeDaysCount(2)).toBe("2 active days");
  });

  it("translates every exercise title, summary and instruction", () => {
    for (const exercise of EXERCISE_CATALOG) {
      expect(exercise.title.en).toContain("(demo)");
      expect(exercise.summary.en.length).toBeGreaterThan(0);
      for (const step of exercise.steps) expect(step.instruction.en).toMatch(/^Demo step/);
    }
  });

  it("supports English time labels and old saved demo invitations without changing data", () => {
    const invitation = buildDemoInvitations("2026-12-25")[0];
    delete invitation.demoLabels!.en;
    const before = JSON.stringify(invitation);
    expect(getLocalizedInvitationField(invitation, "title", "en")).toBe("Morning walk");
    expect(getLocalizedInvitationField(invitation, "note", "en")).toBe("An easy 20–30 minute walk.");
    expect(JSON.stringify(invitation)).toBe(before);
    expect(formatTimeDisplay("06:00", "en")).toBe("6:00 AM");
    expect(formatTimeDisplay("17:30", "en")).toBe("5:30 PM");
    expect(formatTimeDisplay("00:00", "en")).toBe("12:00 AM");
    expect(formatTimeDisplay("12:00", "en")).toBe("12:00 PM");
  });
});
