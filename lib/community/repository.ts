import type { ActionResult, CommunityState, InvitationInput } from "./types";

/**
 * Backend-agnostic repository contract for Chalo Saath.
 * Replace MockCommunityRepository with an API-backed implementation later
 * without rewriting any community UI components.
 */
export interface CommunityRepository {
  load(today: string): CommunityState;
  setLocality(locality: string, today: string): CommunityState;
  createInvitation(
    input: InvitationInput,
    organiser: { id: string; name: string },
    today: string,
  ): ActionResult;
  updateInvitation(
    invitationId: string,
    input: InvitationInput,
    userId: string,
    today: string,
  ): ActionResult;
  cancelInvitation(invitationId: string, userId: string, today: string): ActionResult;
  joinInvitation(invitationId: string, userId: string, today: string, now?: Date): ActionResult;
  leaveInvitation(invitationId: string, userId: string, today: string): ActionResult;
  blockOrganiser(organiserId: string, today: string): CommunityState;
  unblockOrganiser(organiserId: string, today: string): CommunityState;
  saveReportDraft(invitationId: string, reason: string, today: string): CommunityState;
  markCompleted(invitationId: string, userId: string, today: string): CommunityState;
}
