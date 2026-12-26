"use client";

import {
  buildDemoInvitations,
  DEMO_LOCALITIES,
  isInvitationExpired,
  validateInvitationInput,
} from "./invitations";
import type { CommunityRepository } from "./repository";
import type { ActionResult, CommunityState, Invitation, InvitationInput } from "./types";

/** Stored separately from kadam.v1 so prototype mock data never mixes with real logs. */
export const COMMUNITY_STORAGE_KEY = "kadam.community.v1";

function createInitialState(today: string): CommunityState {
  return {
    version: 1,
    selectedLocality: DEMO_LOCALITIES[0],
    invitations: buildDemoInvitations(today),
    blockedOrganiserIds: [],
    reportDrafts: [],
  };
}

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

export class MockCommunityRepository implements CommunityRepository {
  private memory: CommunityState | null = null;

  private canUseStorage(): boolean {
    return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
  }

  private persist(state: CommunityState): CommunityState {
    this.memory = state;
    if (this.canUseStorage()) {
      try {
        window.localStorage.setItem(COMMUNITY_STORAGE_KEY, JSON.stringify(state));
      } catch {
        // Private browsing or quota errors keep session working in memory.
      }
    }
    return state;
  }

  load(today: string): CommunityState {
    if (this.canUseStorage()) {
      try {
        const raw = window.localStorage.getItem(COMMUNITY_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as CommunityState;
          if (parsed && parsed.version === 1 && Array.isArray(parsed.invitations)) {
            this.memory = parsed;
            return parsed;
          }
        }
      } catch {
        // Corrupted JSON falls back cleanly to fresh sample state.
      }
    }
    if (this.memory) return this.memory;
    return this.persist(createInitialState(today));
  }

  setLocality(locality: string, today: string): CommunityState {
    const state = this.load(today);
    return this.persist({ ...state, selectedLocality: locality.trim() });
  }

  createInvitation(
    input: InvitationInput,
    organiser: { id: string; name: string },
    today: string,
  ): ActionResult {
    const state = this.load(today);
    if (validateInvitationInput(input, today)) {
      return { ok: false, reason: "invalid", state };
    }
    const invitation: Invitation = {
      id: makeId("inv"),
      activity: input.activity,
      locality: input.locality.trim(),
      meetingPoint: input.meetingPoint.trim(),
      date: input.date,
      time: input.time,
      organiserId: organiser.id,
      organiserName: organiser.name.trim(),
      maxParticipants: input.maxParticipants,
      participantIds: [organiser.id],
      note: input.note?.trim() || undefined,
      cancelled: false,
      isDemo: false,
      createdAt: new Date().toISOString(),
      confirmedCompletedBy: [],
    };
    const next = this.persist({
      ...state,
      selectedLocality: invitation.locality,
      invitations: [invitation, ...state.invitations],
    });
    return { ok: true, state: next };
  }

  updateInvitation(
    invitationId: string,
    input: InvitationInput,
    userId: string,
    today: string,
  ): ActionResult {
    const state = this.load(today);
    const existing = state.invitations.find((i) => i.id === invitationId);
    if (!existing) return { ok: false, reason: "not_found", state };
    if (existing.organiserId !== userId) return { ok: false, reason: "forbidden", state };
    if (existing.cancelled) return { ok: false, reason: "cancelled", state };
    if (validateInvitationInput(input, today)) return { ok: false, reason: "invalid", state };

    const updatedMax = Math.max(input.maxParticipants, existing.participantIds.length);
    const invitations = state.invitations.map((inv) =>
      inv.id === invitationId
        ? {
            ...inv,
            activity: input.activity,
            locality: input.locality.trim(),
            meetingPoint: input.meetingPoint.trim(),
            date: input.date,
            time: input.time,
            maxParticipants: updatedMax,
            note: input.note?.trim() || undefined,
          }
        : inv,
    );
    return { ok: true, state: this.persist({ ...state, invitations }) };
  }

  cancelInvitation(invitationId: string, userId: string, today: string): ActionResult {
    const state = this.load(today);
    const existing = state.invitations.find((i) => i.id === invitationId);
    if (!existing) return { ok: false, reason: "not_found", state };
    if (existing.organiserId !== userId) return { ok: false, reason: "forbidden", state };

    const invitations = state.invitations.map((inv) =>
      inv.id === invitationId ? { ...inv, cancelled: true } : inv,
    );
    return { ok: true, reason: "cancelled", state: this.persist({ ...state, invitations }) };
  }

  joinInvitation(
    invitationId: string,
    userId: string,
    today: string,
    now = new Date(),
  ): ActionResult {
    const state = this.load(today);
    const existing = state.invitations.find((i) => i.id === invitationId);
    if (!existing) return { ok: false, reason: "not_found", state };
    if (existing.cancelled) return { ok: false, reason: "cancelled", state };
    if (state.blockedOrganiserIds.includes(existing.organiserId)) {
      return { ok: false, reason: "blocked", state };
    }
    if (isInvitationExpired(existing, now)) return { ok: false, reason: "expired", state };
    if (existing.participantIds.includes(userId)) {
      return { ok: false, reason: "already_joined", state };
    }
    if (existing.participantIds.length >= existing.maxParticipants) {
      return { ok: false, reason: "full", state };
    }

    const invitations = state.invitations.map((inv) =>
      inv.id === invitationId ? { ...inv, participantIds: [...inv.participantIds, userId] } : inv,
    );
    return { ok: true, reason: "joined", state: this.persist({ ...state, invitations }) };
  }

  leaveInvitation(invitationId: string, userId: string, today: string): ActionResult {
    const state = this.load(today);
    const existing = state.invitations.find((i) => i.id === invitationId);
    if (!existing) return { ok: false, reason: "not_found", state };
    if (existing.organiserId === userId) return { ok: false, reason: "forbidden", state };

    const invitations = state.invitations.map((inv) =>
      inv.id === invitationId
        ? { ...inv, participantIds: inv.participantIds.filter((id) => id !== userId) }
        : inv,
    );
    return { ok: true, reason: "left", state: this.persist({ ...state, invitations }) };
  }

  blockOrganiser(organiserId: string, today: string): CommunityState {
    const state = this.load(today);
    if (state.blockedOrganiserIds.includes(organiserId)) return state;
    return this.persist({
      ...state,
      blockedOrganiserIds: [...state.blockedOrganiserIds, organiserId],
    });
  }

  unblockOrganiser(organiserId: string, today: string): CommunityState {
    const state = this.load(today);
    return this.persist({
      ...state,
      blockedOrganiserIds: state.blockedOrganiserIds.filter((id) => id !== organiserId),
    });
  }

  saveReportDraft(invitationId: string, reason: string, today: string): CommunityState {
    const state = this.load(today);
    const draft = {
      id: makeId("rep"),
      invitationId,
      reason: reason.trim(),
      createdAt: new Date().toISOString(),
    };
    return this.persist({
      ...state,
      reportDrafts: [draft, ...state.reportDrafts],
    });
  }

  markCompleted(invitationId: string, userId: string, today: string): CommunityState {
    const state = this.load(today);
    const invitations = state.invitations.map((inv) => {
      if (inv.id !== invitationId) return inv;
      const done = inv.confirmedCompletedBy ?? [];
      if (done.includes(userId)) return inv;
      return { ...inv, confirmedCompletedBy: [...done, userId] };
    });
    return this.persist({ ...state, invitations });
  }
}

export const defaultCommunityRepository: CommunityRepository = new MockCommunityRepository();
