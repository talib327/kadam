import { describe, expect, it } from "vitest";
import {
  buildDemoInvitations,
  canConfirmActivityCompletion,
  filterDiscoveryInvitations,
  getInvitationStatus,
  isInvitationExpired,
  LOCAL_USER_ID,
} from "@/lib/community/invitations";
import { MockCommunityRepository } from "@/lib/community/mockRepository";
import { buildShareMessage, buildWhatsAppUrl } from "@/lib/community/share";
import { addDays } from "@/lib/streak";
import { messages } from "@/messages";

const TODAY = "2026-12-25";

describe("community invitation repository", () => {
  it("seeds dynamic demo invitations using future dates", () => {
    const repo = new MockCommunityRepository();
    const state = repo.load(TODAY);
    expect(state.invitations.length).toBeGreaterThanOrEqual(4);
    expect(state.invitations.every((i) => i.isDemo)).toBe(true);
    expect(state.invitations.every((i) => i.date >= TODAY)).toBe(true);
  });

  it("creates, edits, and cancels an owned invitation", () => {
    const repo = new MockCommunityRepository();
    const created = repo.createInvitation(
      {
        activity: "walk",
        locality: "Gandhi Nagar",
        meetingPoint: "Main Park Gate",
        date: addDays(TODAY, 1),
        time: "06:00",
        maxParticipants: 6,
        note: "Easy pace",
      },
      { id: LOCAL_USER_ID, name: "Savitri" },
      TODAY,
    );
    expect(created.ok).toBe(true);
    const inv = created.state.invitations.find((i) => !i.isDemo)!;
    expect(inv.participantIds).toEqual([LOCAL_USER_ID]);

    const edited = repo.updateInvitation(
      inv.id,
      {
        activity: "yoga",
        locality: "Gandhi Nagar",
        meetingPoint: "Banyan Tree Lawn",
        date: addDays(TODAY, 2),
        time: "07:00",
        maxParticipants: 8,
      },
      LOCAL_USER_ID,
      TODAY,
    );
    expect(edited.ok).toBe(true);
    const updated = edited.state.invitations.find((i) => i.id === inv.id)!;
    expect(updated.activity).toBe("yoga");
    expect(updated.meetingPoint).toBe("Banyan Tree Lawn");
    expect(updated.maxParticipants).toBe(8);

    // Non-owner cannot edit or cancel.
    expect(repo.updateInvitation(inv.id, { ...updated }, "other-user", TODAY).ok).toBe(false);
    expect(repo.cancelInvitation(inv.id, "other-user", TODAY).ok).toBe(false);

    const cancelled = repo.cancelInvitation(inv.id, LOCAL_USER_ID, TODAY);
    expect(cancelled.ok).toBe(true);
    expect(getInvitationStatus(cancelled.state.invitations.find((i) => i.id === inv.id)!, LOCAL_USER_ID)).toBe("cancelled");
  });

  it("joins, prevents duplicate joining, respects participant limits, and leaves", () => {
    const repo = new MockCommunityRepository();
    const now = new Date("2026-12-25T06:00:00Z");

    // Join morning walk (4/10 -> 5/10).
    const j1 = repo.joinInvitation("demo-morning-walk", LOCAL_USER_ID, TODAY, now);
    expect(j1.ok).toBe(true);
    const walk = j1.state.invitations.find((i) => i.id === "demo-morning-walk")!;
    expect(walk.participantIds).toHaveLength(5);

    // Duplicate join blocked.
    const dup = repo.joinInvitation("demo-morning-walk", LOCAL_USER_ID, TODAY, now);
    expect(dup.ok).toBe(false);
    expect(dup.reason).toBe("already_joined");

    // Full invitation blocked (demo-shanti-walk is 6/6).
    const full = repo.joinInvitation("demo-shanti-walk", LOCAL_USER_ID, TODAY, now);
    expect(full.ok).toBe(false);
    expect(full.reason).toBe("full");

    // Leave restores count (5/10 -> 4/10).
    const left = repo.leaveInvitation("demo-morning-walk", LOCAL_USER_ID, TODAY);
    expect(left.ok).toBe(true);
    expect(left.state.invitations.find((i) => i.id === "demo-morning-walk")!.participantIds).toHaveLength(4);
  });

  it("blocks expired invitations and hides them from discovery", () => {
    const demos = buildDemoInvitations("2026-12-20");
    const now = new Date("2026-12-25T06:00:00Z");
    expect(isInvitationExpired(demos[0], now)).toBe(true);
    expect(getInvitationStatus(demos[0], LOCAL_USER_ID, now)).toBe("expired");

    const repo = new MockCommunityRepository();
    const state = repo.load("2026-12-20");
    const discovered = filterDiscoveryInvitations(state, {
      userId: LOCAL_USER_ID,
      today: "2026-12-25",
      timeFilter: "all",
      activityFilter: "all",
      now,
    });
    expect(discovered).toHaveLength(0);
  });

  it("filters by locality, date, activity, and blocked organisers", () => {
    const repo = new MockCommunityRepository();
    const state = repo.load(TODAY);
    const now = new Date("2026-12-25T06:00:00Z");

    const walkOnly = filterDiscoveryInvitations(state, {
      userId: LOCAL_USER_ID,
      today: TODAY,
      timeFilter: "tomorrow",
      activityFilter: "walk",
      now,
    });
    expect(walkOnly.map((i) => i.id)).toEqual(["demo-morning-walk"]);

    const blocked = repo.blockOrganiser("demo-org-ramesh", TODAY);
    const afterBlock = filterDiscoveryInvitations(blocked, {
      userId: LOCAL_USER_ID,
      today: TODAY,
      timeFilter: "tomorrow",
      activityFilter: "walk",
      now,
    });
    expect(afterBlock).toHaveLength(0);

    const otherLoc = repo.setLocality("Unknown Village", TODAY);
    expect(
      filterDiscoveryInvitations(otherLoc, {
        userId: LOCAL_USER_ID,
        today: TODAY,
        timeFilter: "all",
        activityFilter: "all",
        now,
      }),
    ).toHaveLength(0);
  });

  it("checks completion eligibility only after scheduled start time and within today/yesterday", () => {
    const repo = new MockCommunityRepository();
    const joined = repo.joinInvitation(
      "demo-badminton-today",
      LOCAL_USER_ID,
      TODAY,
      new Date("2026-12-25T06:00:00Z"),
    );
    const badminton = joined.state.invitations.find((i) => i.id === "demo-badminton-today")!;

    // Before 5:00 PM IST -> not eligible yet.
    expect(canConfirmActivityCompletion(badminton, LOCAL_USER_ID, TODAY, new Date("2026-12-25T16:00:00+05:30"))).toBe(false);
    // After 5:00 PM IST -> eligible!
    expect(canConfirmActivityCompletion(badminton, LOCAL_USER_ID, TODAY, new Date("2026-12-25T17:15:00+05:30"))).toBe(true);
    // Once marked completed -> cannot confirm twice.
    const doneState = repo.markCompleted(badminton.id, LOCAL_USER_ID, TODAY);
    const doneInv = doneState.invitations.find((i) => i.id === badminton.id)!;
    expect(canConfirmActivityCompletion(doneInv, LOCAL_USER_ID, TODAY, new Date("2026-12-25T17:15:00+05:30"))).toBe(false);
  });

  it("generates Hindi and Kannada WhatsApp share messages without personal info", () => {
    const [walk] = buildDemoInvitations(TODAY);
    const shared = buildShareMessage({...walk,isDemo:false,meetingPoint:"Private place",demoLabels:undefined}, "en", TODAY, messages.en);
    expect(shared).toContain(walk.locality);
    expect(shared).not.toContain("Private place");
    const hiMsg = buildShareMessage(walk, "hi", TODAY, messages.hi);
    const knMsg = buildShareMessage(walk, "kn", TODAY, messages.kn);

    expect(hiMsg).toContain("कम्युनिटी पार्क");
    expect(hiMsg).toContain("टहलना");
    expect(hiMsg).not.toContain("http");
    expect(knMsg).toContain("ಕಮ್ಯುನಿಟಿ ಪಾರ್ಕ್");
    expect(knMsg).toContain("ನಡಿಗೆ");
    expect(buildWhatsAppUrl(hiMsg).startsWith("https://wa.me/?text=")).toBe(true);
  });
});
