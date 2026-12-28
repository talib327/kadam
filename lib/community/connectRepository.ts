import type { Lang } from "@/lib/types";
import type {
  ConnectGroup,
  ConnectJoinRequest,
  ConnectMember,
  ConnectMessage,
  ConnectMessageTranslation,
  ConnectProfile,
  ConnectResult,
  ConnectRole,
  CreateConnectGroupInput,
  JoinRequestStatus,
  RealtimeEvent,
} from "./connectTypes";

/**
 * Backend-agnostic contract for Kadam Connect (groups, memberships, discussion).
 * Keeps UI completely decoupled from local mock storage vs. future Supabase backend.
 */
export interface CommunityConnectRepository {
  readonly isLocalDemo: boolean;
  readonly supportsCrossDeviceSync: boolean;

  listGroups(): ConnectGroup[];
  getGroup(groupId: string): ConnectGroup | null;
  listMembers(groupId: string, actor: ConnectProfile): ConnectResult<ConnectMember[]>;
  listJoinRequests(groupId: string, actor: ConnectProfile): ConnectResult<ConnectJoinRequest[]>;
  getMyJoinRequest(groupId: string, actor: ConnectProfile): ConnectJoinRequest | null;
  getMyMembership(groupId: string, actor: ConnectProfile): ConnectMember | null;

  createGroup(input: CreateConnectGroupInput, actor: ConnectProfile): ConnectResult<ConnectGroup>;
  requestJoin(groupId: string, actor: ConnectProfile): ConnectResult<ConnectJoinRequest>;
  reviewJoinRequest(
    requestId: string,
    decision: Extract<JoinRequestStatus, "approved" | "rejected">,
    actor: ConnectProfile,
  ): ConnectResult<ConnectJoinRequest>;
  leaveGroup(groupId: string, actor: ConnectProfile): ConnectResult<true>;
  removeMember(groupId: string, targetUserId: string, actor: ConnectProfile): ConnectResult<true>;
  setMemberRole(
    groupId: string,
    targetUserId: string,
    role: Exclude<ConnectRole, "owner">,
    actor: ConnectProfile,
  ): ConnectResult<ConnectMember>;

  listMessages(
    groupId: string,
    actor: ConnectProfile,
    opts?: { limit?: number; before?: string },
  ): ConnectResult<{ messages: ConnectMessage[]; hasMore: boolean }>;
  sendMessage(
    groupId: string,
    text: string,
    sourceLang: Lang,
    actor: ConnectProfile,
    opts?: { clientMsgId?: string; simulateFailure?: boolean },
  ): ConnectResult<ConnectMessage>;
  deleteMessage(groupId: string, messageId: string, actor: ConnectProfile): ConnectResult<ConnectMessage>;
  saveTranslation(
    groupId: string,
    messageId: string,
    translation: ConnectMessageTranslation,
    actor: ConnectProfile,
  ): ConnectResult<ConnectMessage>;

  reportMessage(
    groupId: string,
    messageId: string,
    reason: string,
    actor: ConnectProfile,
  ): ConnectResult<true>;
  toggleBlockUser(targetUserId: string): string[];
  getBlockedUserIds(): string[];
  toggleMuteGroup(groupId: string): string[];
  getMutedGroupIds(): string[];

  getTranslationPreference(): { enabled: boolean; disclosureAccepted: boolean };
  setTranslationPreference(enabled: boolean, disclosureAccepted: boolean): { enabled: boolean; disclosureAccepted: boolean };

  subscribe(listener: (event: RealtimeEvent) => void): () => void;
}

const UNAVAILABLE = { ok: false as const, error: "backend_unavailable" as const };

/**
 * Fail-closed Supabase adapter boundary.
 * Intentionally ships WITHOUT @supabase/supabase-js installed or any credentials.
 * Replace internals only after Supabase project creation, auth setup, and RLS verification.
 */
export class SupabaseConnectRepositoryStub implements CommunityConnectRepository {
  readonly isLocalDemo = false;
  readonly supportsCrossDeviceSync = false;

  listGroups(): ConnectGroup[] {
    return [];
  }
  getGroup(_groupId: string): ConnectGroup | null {
    return null;
  }
  listMembers(_groupId: string, _actor: ConnectProfile): ConnectResult<ConnectMember[]> {
    return UNAVAILABLE;
  }
  listJoinRequests(_groupId: string, _actor: ConnectProfile): ConnectResult<ConnectJoinRequest[]> {
    return UNAVAILABLE;
  }
  getMyJoinRequest(_groupId: string, _actor: ConnectProfile): ConnectJoinRequest | null {
    return null;
  }
  getMyMembership(_groupId: string, _actor: ConnectProfile): ConnectMember | null {
    return null;
  }
  createGroup(_input: CreateConnectGroupInput, _actor: ConnectProfile): ConnectResult<ConnectGroup> {
    return UNAVAILABLE;
  }
  requestJoin(_groupId: string, _actor: ConnectProfile): ConnectResult<ConnectJoinRequest> {
    return UNAVAILABLE;
  }
  reviewJoinRequest(
    _requestId: string,
    _decision: Extract<JoinRequestStatus, "approved" | "rejected">,
    _actor: ConnectProfile,
  ): ConnectResult<ConnectJoinRequest> {
    return UNAVAILABLE;
  }
  leaveGroup(_groupId: string, _actor: ConnectProfile): ConnectResult<true> {
    return UNAVAILABLE;
  }
  removeMember(_groupId: string, _targetUserId: string, _actor: ConnectProfile): ConnectResult<true> {
    return UNAVAILABLE;
  }
  setMemberRole(
    _groupId: string,
    _targetUserId: string,
    _role: Exclude<ConnectRole, "owner">,
    _actor: ConnectProfile,
  ): ConnectResult<ConnectMember> {
    return UNAVAILABLE;
  }
  listMessages(
    _groupId: string,
    _actor: ConnectProfile,
    _opts?: { limit?: number; before?: string },
  ): ConnectResult<{ messages: ConnectMessage[]; hasMore: boolean }> {
    return UNAVAILABLE;
  }
  sendMessage(
    _groupId: string,
    _text: string,
    _sourceLang: Lang,
    _actor: ConnectProfile,
    _opts?: { clientMsgId?: string; simulateFailure?: boolean },
  ): ConnectResult<ConnectMessage> {
    return UNAVAILABLE;
  }
  deleteMessage(_groupId: string, _messageId: string, _actor: ConnectProfile): ConnectResult<ConnectMessage> {
    return UNAVAILABLE;
  }
  saveTranslation(
    _groupId: string,
    _messageId: string,
    _translation: ConnectMessageTranslation,
    _actor: ConnectProfile,
  ): ConnectResult<ConnectMessage> {
    return UNAVAILABLE;
  }
  reportMessage(
    _groupId: string,
    _messageId: string,
    _reason: string,
    _actor: ConnectProfile,
  ): ConnectResult<true> {
    return UNAVAILABLE;
  }
  toggleBlockUser(_targetUserId: string): string[] {
    return [];
  }
  getBlockedUserIds(): string[] {
    return [];
  }
  toggleMuteGroup(_groupId: string): string[] {
    return [];
  }
  getMutedGroupIds(): string[] {
    return [];
  }
  getTranslationPreference(): { enabled: boolean; disclosureAccepted: boolean } {
    return { enabled: false, disclosureAccepted: false };
  }
  setTranslationPreference(_enabled: boolean, _disclosureAccepted: boolean): { enabled: boolean; disclosureAccepted: boolean } {
    return { enabled: false, disclosureAccepted: false };
  }
  subscribe(_listener: (event: RealtimeEvent) => void): () => void {
    return () => {};
  }
}
