import type { Lang } from "@/lib/types";
import type { CommunityConnectRepository } from "./connectRepository";
import type {
  ConnectBackendMode,
  ConnectGroup,
  ConnectGroupPlace,
  ConnectJoinRequest,
  ConnectLeaderboardOptIn,
  ConnectMember,
  ConnectMessage,
  ConnectProfile,
  ConnectResult,
  ConnectRole,
  CreateConnectGroupInput,
  JoinRequestStatus,
  RealtimeEvent,
} from "./connectTypes";

/**
 * Asynchronous repository contract shared by:
 * - AsyncMockConnectAdapter (local demo, BroadcastChannel only)
 * - SupabaseConnectRepository (genuine Postgres + RLS + Realtime)
 *
 * Connected implementations MUST NEVER silently write to local demo storage on failure.
 */
export interface AsyncCommunityConnectRepository {
  readonly mode: ConnectBackendMode;
  readonly isLocalDemo: boolean;
  readonly supportsCrossDeviceSync: boolean;

  listGroups(): Promise<ConnectResult<ConnectGroup[]>>;
  getGroup(groupId: string): Promise<ConnectResult<ConnectGroup | null>>;
  getGroupPlace(groupId: string): Promise<ConnectResult<ConnectGroupPlace | null>>;
  listMembers(groupId: string, actor: ConnectProfile): Promise<ConnectResult<ConnectMember[]>>;
  listJoinRequests(groupId: string, actor: ConnectProfile): Promise<ConnectResult<ConnectJoinRequest[]>>;
  getMyMembership(groupId: string, actor: ConnectProfile): Promise<ConnectResult<ConnectMember | null>>;
  getMyJoinRequest(groupId: string, actor: ConnectProfile): Promise<ConnectResult<ConnectJoinRequest | null>>;

  createGroup(input: CreateConnectGroupInput, actor: ConnectProfile): Promise<ConnectResult<ConnectGroup>>;
  requestJoin(groupId: string, actor: ConnectProfile): Promise<ConnectResult<ConnectJoinRequest>>;
  reviewJoinRequest(
    requestId: string,
    decision: Extract<JoinRequestStatus, "approved" | "rejected">,
    actor: ConnectProfile,
  ): Promise<ConnectResult<ConnectJoinRequest>>;
  leaveGroup(groupId: string, actor: ConnectProfile): Promise<ConnectResult<true>>;
  removeMember(groupId: string, targetUserId: string, actor: ConnectProfile): Promise<ConnectResult<true>>;
  setMemberRole(
    groupId: string,
    targetUserId: string,
    role: Exclude<ConnectRole, "owner">,
    actor: ConnectProfile,
  ): Promise<ConnectResult<ConnectMember>>;

  listMessages(
    groupId: string,
    actor: ConnectProfile,
    opts?: { limit?: number; before?: string },
  ): Promise<ConnectResult<{ messages: ConnectMessage[]; hasMore: boolean }>>;
  sendMessage(
    groupId: string,
    text: string,
    sourceLang: Lang,
    actor: ConnectProfile,
    opts?: { clientMsgId?: string },
  ): Promise<ConnectResult<ConnectMessage>>;
  deleteMessage(groupId: string, messageId: string, actor: ConnectProfile): Promise<ConnectResult<ConnectMessage>>;
  reportMessage(
    groupId: string,
    messageId: string,
    reason: string,
    actor: ConnectProfile,
  ): Promise<ConnectResult<true>>;
  toggleBlockUser(targetUserId: string, actor: ConnectProfile): Promise<ConnectResult<string[]>>;
  getBlockedUserIds(actor: ConnectProfile): Promise<ConnectResult<string[]>>;

  listLeaderboard(groupId: string): Promise<ConnectResult<ConnectLeaderboardOptIn[]>>;
  setLeaderboardOptIn(
    groupId: string,
    actor: ConnectProfile,
    input: { optedIn: boolean; streakDays: number },
  ): Promise<ConnectResult<ConnectLeaderboardOptIn>>;

  subscribeGroup(
    groupId: string,
    listener: (event: RealtimeEvent) => void,
    onReconnect?: () => void,
  ): () => void;
}

/**
 * Wraps the existing synchronous MockConnectRepository in the async interface
 * for isolated tests and explicitly labeled Local Demo mode.
 */
export class AsyncMockConnectAdapter implements AsyncCommunityConnectRepository {
  readonly mode: ConnectBackendMode = "demo";
  readonly isLocalDemo = true;
  readonly supportsCrossDeviceSync = false;

  constructor(private readonly inner: CommunityConnectRepository) {}

  async listGroups(): Promise<ConnectResult<ConnectGroup[]>> {
    return { ok: true, data: this.inner.listGroups() };
  }
  async getGroup(groupId: string): Promise<ConnectResult<ConnectGroup | null>> {
    return { ok: true, data: this.inner.getGroup(groupId) };
  }
  async getGroupPlace(_groupId: string): Promise<ConnectResult<ConnectGroupPlace | null>> {
    return { ok: true, data: null };
  }
  async listMembers(groupId: string, actor: ConnectProfile): Promise<ConnectResult<ConnectMember[]>> {
    return this.inner.listMembers(groupId, actor);
  }
  async listJoinRequests(groupId: string, actor: ConnectProfile): Promise<ConnectResult<ConnectJoinRequest[]>> {
    return this.inner.listJoinRequests(groupId, actor);
  }
  async getMyMembership(groupId: string, actor: ConnectProfile): Promise<ConnectResult<ConnectMember | null>> {
    return { ok: true, data: this.inner.getMyMembership(groupId, actor) };
  }
  async getMyJoinRequest(groupId: string, actor: ConnectProfile): Promise<ConnectResult<ConnectJoinRequest | null>> {
    return { ok: true, data: this.inner.getMyJoinRequest(groupId, actor) };
  }
  async createGroup(input: CreateConnectGroupInput, actor: ConnectProfile): Promise<ConnectResult<ConnectGroup>> {
    return this.inner.createGroup(input, actor);
  }
  async requestJoin(groupId: string, actor: ConnectProfile): Promise<ConnectResult<ConnectJoinRequest>> {
    return this.inner.requestJoin(groupId, actor);
  }
  async reviewJoinRequest(
    requestId: string,
    decision: Extract<JoinRequestStatus, "approved" | "rejected">,
    actor: ConnectProfile,
  ): Promise<ConnectResult<ConnectJoinRequest>> {
    return this.inner.reviewJoinRequest(requestId, decision, actor);
  }
  async leaveGroup(groupId: string, actor: ConnectProfile): Promise<ConnectResult<true>> {
    return this.inner.leaveGroup(groupId, actor);
  }
  async removeMember(groupId: string, targetUserId: string, actor: ConnectProfile): Promise<ConnectResult<true>> {
    return this.inner.removeMember(groupId, targetUserId, actor);
  }
  async setMemberRole(
    groupId: string,
    targetUserId: string,
    role: Exclude<ConnectRole, "owner">,
    actor: ConnectProfile,
  ): Promise<ConnectResult<ConnectMember>> {
    return this.inner.setMemberRole(groupId, targetUserId, role, actor);
  }
  async listMessages(
    groupId: string,
    actor: ConnectProfile,
    opts?: { limit?: number; before?: string },
  ): Promise<ConnectResult<{ messages: ConnectMessage[]; hasMore: boolean }>> {
    return this.inner.listMessages(groupId, actor, opts);
  }
  async sendMessage(
    groupId: string,
    text: string,
    sourceLang: Lang,
    actor: ConnectProfile,
    opts?: { clientMsgId?: string },
  ): Promise<ConnectResult<ConnectMessage>> {
    return this.inner.sendMessage(groupId, text, sourceLang, actor, opts);
  }
  async deleteMessage(groupId: string, messageId: string, actor: ConnectProfile): Promise<ConnectResult<ConnectMessage>> {
    return this.inner.deleteMessage(groupId, messageId, actor);
  }
  async reportMessage(
    groupId: string,
    messageId: string,
    reason: string,
    actor: ConnectProfile,
  ): Promise<ConnectResult<true>> {
    return this.inner.reportMessage(groupId, messageId, reason, actor);
  }
  async toggleBlockUser(targetUserId: string): Promise<ConnectResult<string[]>> {
    return { ok: true, data: this.inner.toggleBlockUser(targetUserId) };
  }
  async getBlockedUserIds(): Promise<ConnectResult<string[]>> {
    return { ok: true, data: this.inner.getBlockedUserIds() };
  }
  async listLeaderboard(): Promise<ConnectResult<ConnectLeaderboardOptIn[]>> {
    return { ok: true, data: [] };
  }
  async setLeaderboardOptIn(
    groupId: string,
    actor: ConnectProfile,
    input: { optedIn: boolean; streakDays: number },
  ): Promise<ConnectResult<ConnectLeaderboardOptIn>> {
    return {
      ok: true,
      data: {
        groupId,
        userId: actor.id,
        displayName: actor.displayName,
        streakDays: Math.max(0, Math.min(3650, Math.floor(input.streakDays))),
        optedIn: input.optedIn,
        updatedAt: new Date().toISOString(),
        isPrototypeSelfReported: true,
      },
    };
  }
  subscribeGroup(groupId: string, listener: (event: RealtimeEvent) => void): () => void {
    return this.inner.subscribe((event) => {
      if (!event.groupId || event.groupId === groupId) {
        listener(event);
      }
    });
  }
}
