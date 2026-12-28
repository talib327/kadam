import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import type { Lang } from "@/lib/types";
import type { AsyncCommunityConnectRepository } from "./asyncConnectAdapter";
import {
  CONNECT_MAX_GROUP_DESC_CHARS,
  CONNECT_MAX_GROUP_NAME_CHARS,
  CONNECT_MAX_MESSAGE_CHARS,
  CONNECT_PAGE_SIZE,
  type ConnectBackendMode,
  type ConnectError,
  type ConnectGroup,
  type ConnectGroupPlace,
  type ConnectJoinRequest,
  type ConnectLeaderboardOptIn,
  type ConnectMember,
  type ConnectMessage,
  type ConnectMessageTranslation,
  type ConnectProfile,
  type ConnectResult,
  type ConnectRole,
  type CreateConnectGroupInput,
  type JoinRequestStatus,
  type RealtimeEvent,
} from "./connectTypes";

function mapPostgrestError(err: { code?: string; message?: string; status?: number } | null): ConnectError {
  if (!err) return "network_error";
  const code = err.code ?? "";
  const msg = (err.message ?? "").toLowerCase();
  if (err.status === 401 || code === "PGRST301" || msg.includes("jwt") || msg.includes("auth")) {
    return "unauthorized";
  }
  if (err.status === 429 || msg.includes("rate limit")) return "rate_limited";
  if (code === "42501" || msg.includes("forbidden") || msg.includes("row-level security")) {
    return "forbidden";
  }
  if (msg.includes("already an active member")) return "already_member";
  if (msg.includes("cannot downgrade or remove the group owner")) return "cannot_remove_owner";
  if (msg.includes("not found") || code === "PGRST116") return "not_found";
  if (code === "22P02" || code === "23514") return "invalid_input";
  return "network_error";
}

function makeClientMsgId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "00000000-0000-4000-8000-" + String(Date.now()).padStart(12, "0").slice(-12);
}

function mapGroup(row: Record<string, unknown>): ConnectGroup {
  return {
    id: String(row.id),
    ownerId: String(row.owner_id),
    name: String(row.name),
    description: String(row.description ?? ""),
    activity: row.activity as ConnectGroup["activity"],
    locality: String(row.locality),
    preferredLang: row.preferred_lang as Lang,
    isDemo: Boolean(row.is_demo),
    createdAt: String(row.created_at),
  };
}

function mapMessage(
  row: Record<string, unknown>,
  nameByUserId: Map<string, string>,
  translationsByMsgId: Map<string, Partial<Record<Lang, ConnectMessageTranslation>>>,
): ConnectMessage {
  const id = String(row.id);
  const senderId = String(row.sender_id);
  return {
    id,
    clientMsgId: String(row.client_msg_id),
    groupId: String(row.group_id),
    senderId,
    senderName: nameByUserId.get(senderId) ?? "Member",
    originalText: row.deleted_at ? "" : String(row.original_text ?? ""),
    sourceLang: row.source_lang as Lang,
    createdAt: String(row.created_at),
    deletedAt: row.deleted_at ? String(row.deleted_at) : undefined,
    deletedBy: row.deleted_by ? String(row.deleted_by) : undefined,
    deliveryState: "sent",
    translations: row.deleted_at ? {} : translationsByMsgId.get(id) ?? {},
  };
}

/**
 * Genuine Supabase repository implementing AsyncCommunityConnectRepository.
 * - Uses authenticated user-scoped Supabase queries + Postgres RLS exclusively.
 * - NEVER writes to local demo storage when network/auth/RLS fails.
 * - Supports Supabase Realtime subscriptions with cleanup & reconnect callbacks.
 */
export class SupabaseConnectRepository implements AsyncCommunityConnectRepository {
  readonly mode: ConnectBackendMode = "connected";
  readonly isLocalDemo = false;
  readonly supportsCrossDeviceSync = true;

  private readonly memberNameCache = new Map<string, Map<string, string>>();
  private activeChannels = new Set<RealtimeChannel>();

  constructor(private readonly client: SupabaseClient) {}

  private async fetchMemberNames(groupId: string): Promise<Map<string, string>> {
    const { data } = await this.client.rpc("get_group_member_names", {
      p_group_id: groupId,
    });
    const map = new Map<string, string>();
    if (Array.isArray(data)) {
      for (const row of data as Array<Record<string, unknown>>) {
        map.set(String(row.user_id), String(row.display_name ?? "Member"));
      }
    }
    this.memberNameCache.set(groupId, map);
    return map;
  }

  async listGroups(): Promise<ConnectResult<ConnectGroup[]>> {
    try {
      const { data, error } = await this.client
        .from("groups")
        .select("id, owner_id, name, description, activity, locality, preferred_lang, is_demo, created_at")
        .order("created_at", { ascending: false });
      if (error) return { ok: false, error: mapPostgrestError(error) };
      return { ok: true, data: (data ?? []).map((r) => mapGroup(r as Record<string, unknown>)) };
    } catch {
      return { ok: false, error: "network_error" };
    }
  }

  async getGroup(groupId: string): Promise<ConnectResult<ConnectGroup | null>> {
    try {
      const { data, error } = await this.client
        .from("groups")
        .select("id, owner_id, name, description, activity, locality, preferred_lang, is_demo, created_at")
        .eq("id", groupId)
        .maybeSingle();
      if (error) return { ok: false, error: mapPostgrestError(error) };
      return { ok: true, data: data ? mapGroup(data as Record<string, unknown>) : null };
    } catch {
      return { ok: false, error: "network_error" };
    }
  }

  async getGroupPlace(groupId: string): Promise<ConnectResult<ConnectGroupPlace | null>> {
    try {
      const { data, error } = await this.client
        .from("group_places")
        .select("group_id, meeting_point, schedule_summary, updated_at")
        .eq("group_id", groupId)
        .maybeSingle();
      if (error) return { ok: false, error: mapPostgrestError(error) };
      if (!data) return { ok: true, data: null };
      const r = data as Record<string, unknown>;
      return {
        ok: true,
        data: {
          groupId: String(r.group_id),
          meetingPoint: String(r.meeting_point ?? ""),
          scheduleSummary: String(r.schedule_summary ?? ""),
          updatedAt: String(r.updated_at),
        },
      };
    } catch {
      return { ok: false, error: "network_error" };
    }
  }

  async listMembers(groupId: string): Promise<ConnectResult<ConnectMember[]>> {
    try {
      const { data, error } = await this.client.rpc("get_group_member_names", {
        p_group_id: groupId,
      });
      if (error) return { ok: false, error: mapPostgrestError(error) };
      const members: ConnectMember[] = (Array.isArray(data) ? data : []).map((row) => {
        const r = row as Record<string, unknown>;
        return {
          groupId,
          userId: String(r.user_id),
          displayName: String(r.display_name ?? "Member"),
          role: r.role as ConnectRole,
          status: r.status as ConnectMember["status"],
          joinedAt: "",
        };
      });
      return { ok: true, data: members };
    } catch {
      return { ok: false, error: "network_error" };
    }
  }

  async listJoinRequests(groupId: string): Promise<ConnectResult<ConnectJoinRequest[]>> {
    try {
      const { data, error } = await this.client
        .from("group_join_requests")
        .select("id, group_id, user_id, status, created_at, reviewed_by, reviewed_at")
        .eq("group_id", groupId)
        .eq("status", "pending")
        .order("created_at", { ascending: true });
      if (error) return { ok: false, error: mapPostgrestError(error) };
      return {
        ok: true,
        data: (data ?? []).map((row) => {
          const r = row as Record<string, unknown>;
          return {
            id: String(r.id),
            groupId: String(r.group_id),
            userId: String(r.user_id),
            displayName: "Member",
            status: r.status as JoinRequestStatus,
            createdAt: String(r.created_at),
            reviewedBy: r.reviewed_by ? String(r.reviewed_by) : undefined,
            reviewedAt: r.reviewed_at ? String(r.reviewed_at) : undefined,
          };
        }),
      };
    } catch {
      return { ok: false, error: "network_error" };
    }
  }

  async getMyMembership(groupId: string, actor: ConnectProfile): Promise<ConnectResult<ConnectMember | null>> {
    try {
      const { data, error } = await this.client
        .from("group_members")
        .select("group_id, user_id, role, status, joined_at")
        .eq("group_id", groupId)
        .eq("user_id", actor.id)
        .eq("status", "active")
        .maybeSingle();
      if (error) return { ok: false, error: mapPostgrestError(error) };
      if (!data) return { ok: true, data: null };
      const r = data as Record<string, unknown>;
      return {
        ok: true,
        data: {
          groupId: String(r.group_id),
          userId: String(r.user_id),
          displayName: actor.displayName,
          role: r.role as ConnectRole,
          status: r.status as ConnectMember["status"],
          joinedAt: String(r.joined_at),
        },
      };
    } catch {
      return { ok: false, error: "network_error" };
    }
  }

  async getMyJoinRequest(groupId: string, actor: ConnectProfile): Promise<ConnectResult<ConnectJoinRequest | null>> {
    try {
      const { data, error } = await this.client
        .from("group_join_requests")
        .select("id, group_id, user_id, status, created_at, reviewed_by, reviewed_at")
        .eq("group_id", groupId)
        .eq("user_id", actor.id)
        .maybeSingle();
      if (error) return { ok: false, error: mapPostgrestError(error) };
      if (!data) return { ok: true, data: null };
      const r = data as Record<string, unknown>;
      return {
        ok: true,
        data: {
          id: String(r.id),
          groupId: String(r.group_id),
          userId: String(r.user_id),
          displayName: actor.displayName,
          status: r.status as JoinRequestStatus,
          createdAt: String(r.created_at),
          reviewedBy: r.reviewed_by ? String(r.reviewed_by) : undefined,
          reviewedAt: r.reviewed_at ? String(r.reviewed_at) : undefined,
        },
      };
    } catch {
      return { ok: false, error: "network_error" };
    }
  }

  async createGroup(input: CreateConnectGroupInput): Promise<ConnectResult<ConnectGroup>> {
    const name = input.name.trim();
    const description = (input.description ?? "").trim();
    const locality = input.locality.trim();
    if (
      name.length < 2 ||
      name.length > CONNECT_MAX_GROUP_NAME_CHARS ||
      description.length > CONNECT_MAX_GROUP_DESC_CHARS ||
      locality.length < 2
    ) {
      return { ok: false, error: "invalid_input" };
    }
    try {
      // owner_id is enforced server-side by trg_set_group_owner trigger.
      const { data, error } = await this.client
        .from("groups")
        .insert({
          name,
          description,
          activity: input.activity,
          locality,
          preferred_lang: input.preferredLang,
          is_demo: false,
        })
        .select("id, owner_id, name, description, activity, locality, preferred_lang, is_demo, created_at")
        .single();
      if (error) return { ok: false, error: mapPostgrestError(error) };
      return { ok: true, data: mapGroup(data as Record<string, unknown>) };
    } catch {
      return { ok: false, error: "network_error" };
    }
  }

  async requestJoin(groupId: string, actor: ConnectProfile): Promise<ConnectResult<ConnectJoinRequest>> {
    try {
      const { data, error } = await this.client.rpc("request_join_group", {
        p_group_id: groupId,
      });
      if (error) return { ok: false, error: mapPostgrestError(error) };
      const r = data as Record<string, unknown>;
      return {
        ok: true,
        data: {
          id: String(r.id),
          groupId: String(r.group_id),
          userId: String(r.user_id),
          displayName: actor.displayName,
          status: r.status as JoinRequestStatus,
          createdAt: String(r.created_at),
        },
      };
    } catch {
      return { ok: false, error: "network_error" };
    }
  }

  async reviewJoinRequest(
    requestId: string,
    decision: Extract<JoinRequestStatus, "approved" | "rejected">,
    actor: ConnectProfile,
  ): Promise<ConnectResult<ConnectJoinRequest>> {
    try {
      const { error } = await this.client.rpc("review_join_request", {
        p_request_id: requestId,
        p_decision: decision,
      });
      if (error) return { ok: false, error: mapPostgrestError(error) };
      return {
        ok: true,
        data: {
          id: requestId,
          groupId: "",
          userId: "",
          displayName: "",
          status: decision,
          createdAt: new Date().toISOString(),
          reviewedBy: actor.id,
          reviewedAt: new Date().toISOString(),
        },
      };
    } catch {
      return { ok: false, error: "network_error" };
    }
  }

  async leaveGroup(groupId: string, actor: ConnectProfile): Promise<ConnectResult<true>> {
    try {
      const { error } = await this.client
        .from("group_members")
        .update({ status: "left" })
        .eq("group_id", groupId)
        .eq("user_id", actor.id);
      if (error) return { ok: false, error: mapPostgrestError(error) };
      return { ok: true, data: true };
    } catch {
      return { ok: false, error: "network_error" };
    }
  }

  async removeMember(groupId: string, targetUserId: string): Promise<ConnectResult<true>> {
    try {
      const { error } = await this.client
        .from("group_members")
        .update({ status: "removed" })
        .eq("group_id", groupId)
        .eq("user_id", targetUserId);
      if (error) return { ok: false, error: mapPostgrestError(error) };
      return { ok: true, data: true };
    } catch {
      return { ok: false, error: "network_error" };
    }
  }

  async setMemberRole(
    groupId: string,
    targetUserId: string,
    role: Exclude<ConnectRole, "owner">,
  ): Promise<ConnectResult<ConnectMember>> {
    try {
      const { data, error } = await this.client
        .from("group_members")
        .update({ role })
        .eq("group_id", groupId)
        .eq("user_id", targetUserId)
        .select("group_id, user_id, role, status, joined_at")
        .single();
      if (error) return { ok: false, error: mapPostgrestError(error) };
      const r = data as Record<string, unknown>;
      return {
        ok: true,
        data: {
          groupId: String(r.group_id),
          userId: String(r.user_id),
          displayName: "Member",
          role: r.role as ConnectRole,
          status: r.status as ConnectMember["status"],
          joinedAt: String(r.joined_at),
        },
      };
    } catch {
      return { ok: false, error: "network_error" };
    }
  }

  async listMessages(
    groupId: string,
    _actor: ConnectProfile,
    opts?: { limit?: number; before?: string },
  ): Promise<ConnectResult<{ messages: ConnectMessage[]; hasMore: boolean }>> {
    const limit = Math.max(1, Math.min(opts?.limit ?? CONNECT_PAGE_SIZE, 100));
    try {
      let query = this.client
        .from("group_messages")
        .select("id, client_msg_id, group_id, sender_id, original_text, source_lang, deleted_at, deleted_by, created_at")
        .eq("group_id", groupId)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(limit + 1);

      if (opts?.before) {
        query = query.lt("created_at", opts.before);
      }

      const [msgRes, nameMap] = await Promise.all([query, this.fetchMemberNames(groupId)]);
      if (msgRes.error) return { ok: false, error: mapPostgrestError(msgRes.error) };

      const rawRows = (msgRes.data ?? []) as Array<Record<string, unknown>>;
      const hasMore = rawRows.length > limit;
      const pageRows = (hasMore ? rawRows.slice(0, limit) : rawRows).reverse();

      const msgIds = pageRows.filter((r) => !r.deleted_at).map((r) => String(r.id));
      const transMap = new Map<string, Partial<Record<Lang, ConnectMessageTranslation>>>();
      if (msgIds.length > 0) {
        const transRes = await this.client
          .from("group_message_translations")
          .select("message_id, target_lang, translated_text, provider_model, is_pivot, created_at")
          .in("message_id", msgIds);
        if (!transRes.error && Array.isArray(transRes.data)) {
          for (const row of transRes.data as Array<Record<string, unknown>>) {
            const mId = String(row.message_id);
            const tLang = row.target_lang as Lang;
            const current = transMap.get(mId) ?? {};
            current[tLang] = {
              messageId: mId,
              targetLang: tLang,
              translatedText: String(row.translated_text),
              providerModel: row.provider_model as ConnectMessageTranslation["providerModel"],
              isPivot: Boolean(row.is_pivot),
              createdAt: String(row.created_at),
            };
            transMap.set(mId, current);
          }
        }
      }

      const messages = pageRows.map((row) => mapMessage(row, nameMap, transMap));
      messages.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
      return { ok: true, data: { messages, hasMore } };
    } catch {
      return { ok: false, error: "network_error" };
    }
  }

  async sendMessage(
    groupId: string,
    text: string,
    sourceLang: Lang,
    actor: ConnectProfile,
    opts?: { clientMsgId?: string },
  ): Promise<ConnectResult<ConnectMessage>> {
    const trimmed = text.trim();
    if (!trimmed || trimmed.length > CONNECT_MAX_MESSAGE_CHARS) {
      return { ok: false, error: "invalid_input" };
    }
    const clientMsgId = opts?.clientMsgId ?? makeClientMsgId();
    try {
      // sender_id & created_at are enforced server-side by trg_enforce_message_identity.
      const { data, error } = await this.client
        .from("group_messages")
        .upsert(
          {
            group_id: groupId,
            client_msg_id: clientMsgId,
            original_text: trimmed,
            source_lang: sourceLang,
          },
          { onConflict: "group_id,sender_id,client_msg_id", ignoreDuplicates: false },
        )
        .select("id, client_msg_id, group_id, sender_id, original_text, source_lang, deleted_at, deleted_by, created_at")
        .single();
      if (error) return { ok: false, error: mapPostgrestError(error) };
      const nameMap = this.memberNameCache.get(groupId) ?? new Map([[actor.id, actor.displayName]]);
      return { ok: true, data: mapMessage(data as Record<string, unknown>, nameMap, new Map()) };
    } catch {
      return { ok: false, error: "network_error" };
    }
  }

  async deleteMessage(groupId: string, messageId: string, actor: ConnectProfile): Promise<ConnectResult<ConnectMessage>> {
    try {
      // tg_guard_message_update scrubs original_text -> '[deleted]' and locks immutable columns.
      const { data, error } = await this.client
        .from("group_messages")
        .update({
          deleted_at: new Date().toISOString(),
          deleted_by: actor.id,
        })
        .eq("group_id", groupId)
        .eq("id", messageId)
        .select("id, client_msg_id, group_id, sender_id, original_text, source_lang, deleted_at, deleted_by, created_at")
        .single();
      if (error) return { ok: false, error: mapPostgrestError(error) };
      const nameMap = this.memberNameCache.get(groupId) ?? new Map();
      return { ok: true, data: mapMessage(data as Record<string, unknown>, nameMap, new Map()) };
    } catch {
      return { ok: false, error: "network_error" };
    }
  }

  async reportMessage(
    groupId: string,
    messageId: string,
    reason: string,
    actor: ConnectProfile,
  ): Promise<ConnectResult<true>> {
    const trimmed = reason.trim();
    if (trimmed.length < 3 || trimmed.length > 200) return { ok: false, error: "invalid_input" };
    try {
      const { error } = await this.client.from("group_message_reports").insert({
        group_id: groupId,
        message_id: messageId,
        reporter_id: actor.id,
        reason: trimmed,
      });
      if (error) return { ok: false, error: mapPostgrestError(error) };
      return { ok: true, data: true };
    } catch {
      return { ok: false, error: "network_error" };
    }
  }

  async toggleBlockUser(targetUserId: string, actor: ConnectProfile): Promise<ConnectResult<string[]>> {
    try {
      const currentRes = await this.getBlockedUserIds(actor);
      if (!currentRes.ok) return currentRes;
      if (currentRes.data.includes(targetUserId)) {
        const { error } = await this.client
          .from("user_blocks")
          .delete()
          .eq("blocker_id", actor.id)
          .eq("blocked_id", targetUserId);
        if (error) return { ok: false, error: mapPostgrestError(error) };
        return { ok: true, data: currentRes.data.filter((id) => id !== targetUserId) };
      }
      const { error } = await this.client
        .from("user_blocks")
        .insert({ blocker_id: actor.id, blocked_id: targetUserId });
      if (error) return { ok: false, error: mapPostgrestError(error) };
      return { ok: true, data: [...currentRes.data, targetUserId] };
    } catch {
      return { ok: false, error: "network_error" };
    }
  }

  async getBlockedUserIds(actor: ConnectProfile): Promise<ConnectResult<string[]>> {
    try {
      const { data, error } = await this.client
        .from("user_blocks")
        .select("blocked_id")
        .eq("blocker_id", actor.id);
      if (error) return { ok: false, error: mapPostgrestError(error) };
      return {
        ok: true,
        data: (data ?? []).map((row) => String((row as Record<string, unknown>).blocked_id)),
      };
    } catch {
      return { ok: false, error: "network_error" };
    }
  }

  async listLeaderboard(groupId: string): Promise<ConnectResult<ConnectLeaderboardOptIn[]>> {
    try {
      const { data, error } = await this.client
        .from("group_leaderboard_opt_ins")
        .select("group_id, user_id, display_name, streak_days, opted_in, updated_at")
        .eq("group_id", groupId)
        .eq("opted_in", true)
        .order("streak_days", { ascending: false });
      if (error) return { ok: false, error: mapPostgrestError(error) };
      return {
        ok: true,
        data: (data ?? []).map((row) => {
          const r = row as Record<string, unknown>;
          return {
            groupId: String(r.group_id),
            userId: String(r.user_id),
            displayName: String(r.display_name ?? "Member"),
            streakDays: Number(r.streak_days ?? 0),
            optedIn: Boolean(r.opted_in),
            updatedAt: String(r.updated_at),
            isPrototypeSelfReported: true,
          };
        }),
      };
    } catch {
      return { ok: false, error: "network_error" };
    }
  }

  async setLeaderboardOptIn(
    groupId: string,
    actor: ConnectProfile,
    input: { optedIn: boolean; streakDays: number },
  ): Promise<ConnectResult<ConnectLeaderboardOptIn>> {
    const safeStreak = Math.max(0, Math.min(3650, Math.floor(input.streakDays)));
    try {
      const { data, error } = await this.client
        .from("group_leaderboard_opt_ins")
        .upsert(
          {
            group_id: groupId,
            user_id: actor.id,
            display_name: actor.displayName.trim().slice(0, 40) || "Member",
            streak_days: safeStreak,
            opted_in: Boolean(input.optedIn),
          },
          { onConflict: "group_id,user_id" },
        )
        .select("group_id, user_id, display_name, streak_days, opted_in, updated_at")
        .single();
      if (error) return { ok: false, error: mapPostgrestError(error) };
      const r = data as Record<string, unknown>;
      return {
        ok: true,
        data: {
          groupId: String(r.group_id),
          userId: String(r.user_id),
          displayName: String(r.display_name),
          streakDays: Number(r.streak_days),
          optedIn: Boolean(r.opted_in),
          updatedAt: String(r.updated_at),
          isPrototypeSelfReported: true,
        },
      };
    } catch {
      return { ok: false, error: "network_error" };
    }
  }

  subscribeGroup(
    groupId: string,
    listener: (event: RealtimeEvent) => void,
    onReconnect?: () => void,
  ): () => void {
    const channelName = `kadam-connect-${groupId}-${Date.now()}`;
    let sawSubscribed = false;
    const channel = this.client
      .channel(channelName)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "group_messages",
          filter: `group_id=eq.${groupId}`,
        },
        (payload) => {
          const row = payload.new as Record<string, unknown>;
          const nameMap = this.memberNameCache.get(groupId) ?? new Map();
          listener({
            type: "message_added",
            groupId,
            message: mapMessage(row, nameMap, new Map()),
            senderTabId: "supabase-realtime",
          });
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "group_messages",
          filter: `group_id=eq.${groupId}`,
        },
        (payload) => {
          const row = payload.new as Record<string, unknown>;
          if (row.deleted_at) {
            listener({
              type: "message_deleted",
              groupId,
              messageId: String(row.id),
              senderTabId: "supabase-realtime",
            });
          } else {
            listener({
              type: "snapshot_updated",
              groupId,
              senderTabId: "supabase-realtime",
              at: Date.now(),
            });
          }
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "group_members",
          filter: `group_id=eq.${groupId}`,
        },
        () => {
          listener({
            type: "snapshot_updated",
            groupId,
            senderTabId: "supabase-realtime",
            at: Date.now(),
          });
        },
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          if (sawSubscribed) {
            onReconnect?.();
          }
          sawSubscribed = true;
        }
      });

    this.activeChannels.add(channel);

    return () => {
      this.activeChannels.delete(channel);
      void this.client.removeChannel(channel);
    };
  }
}
