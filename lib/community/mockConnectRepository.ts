"use client";

import type { Lang } from "@/lib/types";
import type { CommunityConnectRepository } from "./connectRepository";
import {
  CONNECT_MAX_GROUP_DESC_CHARS,
  CONNECT_MAX_GROUP_NAME_CHARS,
  CONNECT_MAX_MESSAGE_CHARS,
  CONNECT_PAGE_SIZE,
  type ConnectGroup,
  type ConnectJoinRequest,
  type ConnectMember,
  type ConnectMessage,
  type ConnectMessageTranslation,
  type ConnectProfile,
  type ConnectResult,
  type ConnectRole,
  type ConnectSnapshot,
  type CreateConnectGroupInput,
  type JoinRequestStatus,
  type RealtimeEvent,
} from "./connectTypes";

/** Stored strictly separately from kadam.v1, kadam.groups.v1, kadam.community.v1, kadam.announcements.v1. */
export const CONNECT_STORAGE_KEY = "kadam.connect.v1";
export const CONNECT_BROADCAST_CHANNEL = "kadam.connect.v1";
export const DEMO_TAB_PROFILE_KEY = "kadam.connect.tab_profile.v1";

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 100_000)}`;
}

export function getOrCreateTabSessionId(): string {
  if (typeof window === "undefined" || typeof window.sessionStorage === "undefined") {
    return makeId("tab");
  }
  try {
    const existing = window.sessionStorage.getItem(DEMO_TAB_PROFILE_KEY);
    if (existing) return existing;
    const created = makeId("demo-user");
    window.sessionStorage.setItem(DEMO_TAB_PROFILE_KEY, created);
    return created;
  } catch {
    return makeId("tab");
  }
}

export function buildInitialConnectSnapshot(now = new Date()): ConnectSnapshot {
  const t1 = new Date(now.getTime() - 25 * 60_000).toISOString();
  const t2 = new Date(now.getTime() - 15 * 60_000).toISOString();
  const t3 = new Date(now.getTime() - 8 * 60_000).toISOString();

  const groups: ConnectGroup[] = [
    {
      id: "demo-connect-walk",
      ownerId: "demo-ramesh",
      name: "Gandhi Nagar Morning Walk (Demo)",
      description: "Friendly daily walk at the main park gate. Local demo group only.",
      activity: "walk",
      locality: "Gandhi Nagar",
      preferredLang: "hi",
      isDemo: true,
      createdAt: t1,
    },
    {
      id: "demo-connect-yoga",
      ownerId: "demo-lakshmi",
      name: "Shanti Puram Gentle Yoga (Demo)",
      description: "Morning seated and standing stretches. Local demo group only.",
      activity: "yoga",
      locality: "Shanti Puram",
      preferredLang: "kn",
      isDemo: true,
      createdAt: t1,
    },
  ];

  const members: ConnectMember[] = [
    {
      groupId: "demo-connect-walk",
      userId: "demo-ramesh",
      displayName: "Ramesh (Demo)",
      role: "owner",
      status: "active",
      joinedAt: t1,
    },
    {
      groupId: "demo-connect-walk",
      userId: "demo-lakshmi",
      displayName: "Lakshmi (Demo)",
      role: "admin",
      status: "active",
      joinedAt: t1,
    },
    {
      groupId: "demo-connect-walk",
      userId: "demo-anita",
      displayName: "Anita (Demo)",
      role: "member",
      status: "active",
      joinedAt: t1,
    },
    {
      groupId: "demo-connect-yoga",
      userId: "demo-lakshmi",
      displayName: "Lakshmi (Demo)",
      role: "owner",
      status: "active",
      joinedAt: t1,
    },
  ];

  const messages: ConnectMessage[] = [
    {
      id: "demo-msg-1",
      clientMsgId: "demo-msg-1",
      groupId: "demo-connect-walk",
      senderId: "demo-ramesh",
      senderName: "Ramesh (Demo)",
      originalText: "कल सुबह 6 बजे पार्क में मिलते हैं।",
      sourceLang: "hi",
      createdAt: t1,
      deliveryState: "sent",
      translations: {},
    },
    {
      id: "demo-msg-2",
      clientMsgId: "demo-msg-2",
      groupId: "demo-connect-walk",
      senderId: "demo-lakshmi",
      senderName: "Lakshmi (Demo)",
      originalText: "ಸರಿ, ನಾನು ಬರುತ್ತೇನೆ.",
      sourceLang: "kn",
      createdAt: t2,
      deliveryState: "sent",
      translations: {},
    },
    {
      id: "demo-msg-3",
      clientMsgId: "demo-msg-3",
      groupId: "demo-connect-walk",
      senderId: "demo-anita",
      senderName: "Anita (Demo)",
      originalText: "আমিও আসছি।",
      sourceLang: "bn",
      createdAt: t3,
      deliveryState: "sent",
      translations: {},
    },
  ];

  return {
    version: 1,
    groups,
    members,
    joinRequests: [],
    messages,
    reports: [],
    blockedUserIds: [],
    mutedGroupIds: [],
    autoTranslateEnabled: false,
    translationDisclosureAccepted: false,
  };
}

/**
 * Local demo repository implementing CommunityConnectRepository.
 * Uses BroadcastChannel for SAME-ORIGIN multi-tab simulation ONLY.
 * Does NOT provide real cross-device sync, authentication, or database RLS.
 */
export class MockConnectRepository implements CommunityConnectRepository {
  readonly isLocalDemo = true;
  readonly supportsCrossDeviceSync = false;

  private memory: ConnectSnapshot | null = null;
  private listeners = new Set<(event: RealtimeEvent) => void>();
  private channel: BroadcastChannel | null = null;
  private readonly tabId: string;
  private readonly storageKey: string;

  constructor(options?: { storageKey?: string; disableBroadcast?: boolean }) {
    this.storageKey = options?.storageKey ?? CONNECT_STORAGE_KEY;
    this.tabId = makeId("tab");
    this.disableBroadcast = Boolean(options?.disableBroadcast);
  }

  private readonly disableBroadcast: boolean;

  private ensureChannel(): BroadcastChannel | null {
    if (this.disableBroadcast || typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
      return null;
    }
    if (this.channel) return this.channel;
    try {
      this.channel = new BroadcastChannel(CONNECT_BROADCAST_CHANNEL);
      this.channel.onmessage = (e: MessageEvent<RealtimeEvent>) => {
        const event = e.data;
        if (!event || event.senderTabId === this.tabId) return;
        // Refresh memory from shared localStorage when another tab updates state.
        this.reloadFromStorage();
        this.notifyLocal(event);
      };
      return this.channel;
    } catch {
      this.channel = null;
      return null;
    }
  }

  private canUseStorage(): boolean {
    return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
  }

  private reloadFromStorage(): ConnectSnapshot | null {
    if (!this.canUseStorage()) return this.memory;
    try {
      const raw = window.localStorage.getItem(this.storageKey);
      if (!raw) return this.memory;
      const parsed = JSON.parse(raw) as ConnectSnapshot;
      if (parsed && parsed.version === 1 && Array.isArray(parsed.groups)) {
        this.memory = parsed;
        return parsed;
      }
    } catch {
      // Ignore corrupt data and keep existing snapshot.
    }
    return this.memory;
  }

  private load(): ConnectSnapshot {
    const stored = this.reloadFromStorage();
    if (stored) return stored;
    return this.persist(buildInitialConnectSnapshot());
  }

  private persist(snapshot: ConnectSnapshot): ConnectSnapshot {
    this.memory = snapshot;
    if (this.canUseStorage()) {
      try {
        window.localStorage.setItem(this.storageKey, JSON.stringify(snapshot));
      } catch {
        // Keep operating in memory on quota/private mode errors.
      }
    }
    return snapshot;
  }

  private emit(event: RealtimeEvent) {
    this.notifyLocal(event);
    try {
      this.ensureChannel()?.postMessage(event);
    } catch {
      // Ignore closed channel errors.
    }
  }

  private notifyLocal(event: RealtimeEvent) {
    for (const listener of this.listeners) {
      listener(event);
    }
  }

  private activeMember(snapshot: ConnectSnapshot, groupId: string, userId: string): ConnectMember | null {
    return (
      snapshot.members.find(
        (m) => m.groupId === groupId && m.userId === userId && m.status === "active",
      ) ?? null
    );
  }

  private isAdmin(snapshot: ConnectSnapshot, groupId: string, userId: string): boolean {
    const m = this.activeMember(snapshot, groupId, userId);
    return m !== null && (m.role === "owner" || m.role === "admin");
  }

  subscribe(listener: (event: RealtimeEvent) => void): () => void {
    this.ensureChannel();
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  listGroups(): ConnectGroup[] {
    return [...this.load().groups].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  getGroup(groupId: string): ConnectGroup | null {
    return this.load().groups.find((g) => g.id === groupId) ?? null;
  }

  getMyMembership(groupId: string, actor: ConnectProfile): ConnectMember | null {
    return this.activeMember(this.load(), groupId, actor.id);
  }

  getMyJoinRequest(groupId: string, actor: ConnectProfile): ConnectJoinRequest | null {
    return (
      this.load().joinRequests.find((r) => r.groupId === groupId && r.userId === actor.id) ?? null
    );
  }

  listMembers(groupId: string, actor: ConnectProfile): ConnectResult<ConnectMember[]> {
    const s = this.load();
    if (!this.activeMember(s, groupId, actor.id)) {
      return { ok: false, error: "forbidden" };
    }
    return {
      ok: true,
      data: s.members.filter((m) => m.groupId === groupId && m.status === "active"),
    };
  }

  listJoinRequests(groupId: string, actor: ConnectProfile): ConnectResult<ConnectJoinRequest[]> {
    const s = this.load();
    if (!this.isAdmin(s, groupId, actor.id)) {
      return { ok: false, error: "forbidden" };
    }
    return {
      ok: true,
      data: s.joinRequests.filter((r) => r.groupId === groupId && r.status === "pending"),
    };
  }

  createGroup(input: CreateConnectGroupInput, actor: ConnectProfile): ConnectResult<ConnectGroup> {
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
    const s = this.load();
    const now = new Date().toISOString();
    const group: ConnectGroup = {
      id: makeId("grp"),
      ownerId: actor.id,
      name,
      description,
      activity: input.activity,
      locality,
      preferredLang: input.preferredLang,
      isDemo: true,
      createdAt: now,
    };
    const ownerMember: ConnectMember = {
      groupId: group.id,
      userId: actor.id,
      displayName: actor.displayName.trim() || "Member",
      role: "owner",
      status: "active",
      joinedAt: now,
    };
    this.persist({
      ...s,
      groups: [group, ...s.groups],
      members: [...s.members, ownerMember],
    });
    this.emit({ type: "snapshot_updated", groupId: group.id, senderTabId: this.tabId, at: Date.now() });
    return { ok: true, data: group };
  }

  requestJoin(groupId: string, actor: ConnectProfile): ConnectResult<ConnectJoinRequest> {
    const s = this.load();
    if (!s.groups.some((g) => g.id === groupId)) {
      return { ok: false, error: "not_found" };
    }
    if (this.activeMember(s, groupId, actor.id)) {
      return { ok: false, error: "already_member" };
    }
    const existing = s.joinRequests.find((r) => r.groupId === groupId && r.userId === actor.id);
    if (existing && existing.status === "pending") {
      return { ok: false, error: "already_requested" };
    }
    const req: ConnectJoinRequest = {
      id: existing?.id ?? makeId("req"),
      groupId,
      userId: actor.id,
      displayName: actor.displayName.trim() || "Member",
      status: "pending",
      createdAt: new Date().toISOString(),
    };
    const nextReqs = existing
      ? s.joinRequests.map((r) => (r.id === req.id ? req : r))
      : [...s.joinRequests, req];
    this.persist({ ...s, joinRequests: nextReqs });
    this.emit({ type: "snapshot_updated", groupId, senderTabId: this.tabId, at: Date.now() });
    return { ok: true, data: req };
  }

  reviewJoinRequest(
    requestId: string,
    decision: Extract<JoinRequestStatus, "approved" | "rejected">,
    actor: ConnectProfile,
  ): ConnectResult<ConnectJoinRequest> {
    const s = this.load();
    const req = s.joinRequests.find((r) => r.id === requestId);
    if (!req) return { ok: false, error: "not_found" };
    if (!this.isAdmin(s, req.groupId, actor.id)) {
      return { ok: false, error: "forbidden" };
    }
    const now = new Date().toISOString();
    const updatedReq: ConnectJoinRequest = {
      ...req,
      status: decision,
      reviewedBy: actor.id,
      reviewedAt: now,
    };
    let nextMembers = s.members;
    if (decision === "approved") {
      const existingMember = s.members.find(
        (m) => m.groupId === req.groupId && m.userId === req.userId,
      );
      if (existingMember) {
        nextMembers = s.members.map((m) =>
          m.groupId === req.groupId && m.userId === req.userId
            ? { ...m, status: "active" as const, joinedAt: now }
            : m,
        );
      } else {
        nextMembers = [
          ...s.members,
          {
            groupId: req.groupId,
            userId: req.userId,
            displayName: req.displayName,
            role: "member",
            status: "active",
            joinedAt: now,
          },
        ];
      }
    }
    this.persist({
      ...s,
      joinRequests: s.joinRequests.map((r) => (r.id === requestId ? updatedReq : r)),
      members: nextMembers,
    });
    this.emit({ type: "snapshot_updated", groupId: req.groupId, senderTabId: this.tabId, at: Date.now() });
    return { ok: true, data: updatedReq };
  }

  leaveGroup(groupId: string, actor: ConnectProfile): ConnectResult<true> {
    const s = this.load();
    const member = this.activeMember(s, groupId, actor.id);
    if (!member) return { ok: false, error: "not_found" };
    if (member.role === "owner") return { ok: false, error: "cannot_remove_owner" };
    const nextMembers = s.members.map((m) =>
      m.groupId === groupId && m.userId === actor.id ? { ...m, status: "left" as const } : m,
    );
    this.persist({ ...s, members: nextMembers });
    this.emit({ type: "snapshot_updated", groupId, senderTabId: this.tabId, at: Date.now() });
    return { ok: true, data: true };
  }

  removeMember(
    groupId: string,
    targetUserId: string,
    actor: ConnectProfile,
  ): ConnectResult<true> {
    const s = this.load();
    if (!this.isAdmin(s, groupId, actor.id)) {
      return { ok: false, error: "forbidden" };
    }
    const target = this.activeMember(s, groupId, targetUserId);
    if (!target) return { ok: false, error: "not_found" };
    if (target.role === "owner") return { ok: false, error: "cannot_remove_owner" };
    const nextMembers = s.members.map((m) =>
      m.groupId === groupId && m.userId === targetUserId
        ? { ...m, status: "removed" as const }
        : m,
    );
    this.persist({ ...s, members: nextMembers });
    this.emit({ type: "snapshot_updated", groupId, senderTabId: this.tabId, at: Date.now() });
    return { ok: true, data: true };
  }

  setMemberRole(
    groupId: string,
    targetUserId: string,
    role: Exclude<ConnectRole, "owner">,
    actor: ConnectProfile,
  ): ConnectResult<ConnectMember> {
    const s = this.load();
    const actorMember = this.activeMember(s, groupId, actor.id);
    if (!actorMember || actorMember.role !== "owner") {
      return { ok: false, error: "forbidden" };
    }
    const target = this.activeMember(s, groupId, targetUserId);
    if (!target) return { ok: false, error: "not_found" };
    if (target.role === "owner") return { ok: false, error: "cannot_remove_owner" };
    const updated: ConnectMember = { ...target, role };
    this.persist({
      ...s,
      members: s.members.map((m) =>
        m.groupId === groupId && m.userId === targetUserId ? updated : m,
      ),
    });
    this.emit({ type: "snapshot_updated", groupId, senderTabId: this.tabId, at: Date.now() });
    return { ok: true, data: updated };
  }

  listMessages(
    groupId: string,
    actor: ConnectProfile,
    opts?: { limit?: number; before?: string },
  ): ConnectResult<{ messages: ConnectMessage[]; hasMore: boolean }> {
    const s = this.load();
    if (!this.activeMember(s, groupId, actor.id)) {
      return { ok: false, error: "forbidden" };
    }
    const limit = Math.max(1, Math.min(opts?.limit ?? CONNECT_PAGE_SIZE, 100));
    const filtered = s.messages
      .filter((m) => m.groupId === groupId && !s.blockedUserIds.includes(m.senderId))
      .filter((m) => !opts?.before || m.createdAt < opts.before)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));

    const hasMore = filtered.length > limit;
    const page = hasMore ? filtered.slice(filtered.length - limit) : filtered;
    return { ok: true, data: { messages: page, hasMore } };
  }

  sendMessage(
    groupId: string,
    text: string,
    sourceLang: Lang,
    actor: ConnectProfile,
    opts?: { clientMsgId?: string; simulateFailure?: boolean },
  ): ConnectResult<ConnectMessage> {
    const s = this.load();
    if (!this.activeMember(s, groupId, actor.id)) {
      return { ok: false, error: "forbidden" };
    }
    const trimmed = text.trim();
    if (!trimmed || trimmed.length > CONNECT_MAX_MESSAGE_CHARS) {
      return { ok: false, error: "invalid_input" };
    }
    const clientMsgId = opts?.clientMsgId ?? makeId("cmsg");
    // Idempotency: prevent duplicate messages on retry/double-tap.
    const existing = s.messages.find(
      (m) => m.groupId === groupId && m.senderId === actor.id && m.clientMsgId === clientMsgId,
    );
    if (existing && existing.deliveryState === "sent") {
      return { ok: true, data: existing };
    }

    // Guarantee strictly monotonic timestamps inside a group even for rapid same-ms sends.
    const maxExistingMs = s.messages
      .filter((m) => m.groupId === groupId)
      .reduce((max, m) => Math.max(max, Date.parse(m.createdAt) || 0), 0);
    const createdAtMs = Math.max(Date.now(), maxExistingMs + 1);

    const message: ConnectMessage = {
      id: existing?.id ?? makeId("msg"),
      clientMsgId,
      groupId,
      senderId: actor.id,
      senderName: actor.displayName.trim() || "Member",
      originalText: trimmed,
      sourceLang,
      createdAt: existing?.createdAt ?? new Date(createdAtMs).toISOString(),
      deliveryState: opts?.simulateFailure ? "failed" : "sent",
      translations: existing?.translations ?? {},
    };

    const nextMessages = existing
      ? s.messages.map((m) => (m.id === message.id ? message : m))
      : [...s.messages, message];
    this.persist({ ...s, messages: nextMessages });
    if (message.deliveryState === "sent") {
      this.emit({ type: "message_added", groupId, message, senderTabId: this.tabId });
    }
    return { ok: true, data: message };
  }

  deleteMessage(
    groupId: string,
    messageId: string,
    actor: ConnectProfile,
  ): ConnectResult<ConnectMessage> {
    const s = this.load();
    if (!this.activeMember(s, groupId, actor.id)) {
      return { ok: false, error: "forbidden" };
    }
    const target = s.messages.find((m) => m.groupId === groupId && m.id === messageId);
    if (!target) return { ok: false, error: "not_found" };
    const canDelete = target.senderId === actor.id || this.isAdmin(s, groupId, actor.id);
    if (!canDelete) return { ok: false, error: "forbidden" };

    // Immediately invalidate cached translations on soft delete.
    const updated: ConnectMessage = {
      ...target,
      deletedAt: new Date().toISOString(),
      deletedBy: actor.id,
      translations: {},
    };
    this.persist({
      ...s,
      messages: s.messages.map((m) => (m.id === messageId ? updated : m)),
    });
    this.emit({ type: "message_deleted", groupId, messageId, senderTabId: this.tabId });
    return { ok: true, data: updated };
  }

  saveTranslation(
    groupId: string,
    messageId: string,
    translation: ConnectMessageTranslation,
    actor: ConnectProfile,
  ): ConnectResult<ConnectMessage> {
    const s = this.load();
    if (!this.activeMember(s, groupId, actor.id)) {
      return { ok: false, error: "forbidden" };
    }
    const target = s.messages.find((m) => m.groupId === groupId && m.id === messageId);
    if (!target || target.deletedAt) return { ok: false, error: "not_found" };
    const updated: ConnectMessage = {
      ...target,
      translations: {
        ...target.translations,
        [translation.targetLang]: translation,
      },
    };
    this.persist({
      ...s,
      messages: s.messages.map((m) => (m.id === messageId ? updated : m)),
    });
    this.emit({ type: "translation_cached", groupId, messageId, translation, senderTabId: this.tabId });
    return { ok: true, data: updated };
  }

  reportMessage(
    groupId: string,
    messageId: string,
    reason: string,
    actor: ConnectProfile,
  ): ConnectResult<true> {
    const s = this.load();
    if (!this.activeMember(s, groupId, actor.id)) {
      return { ok: false, error: "forbidden" };
    }
    const trimmed = reason.trim();
    if (trimmed.length < 3) return { ok: false, error: "invalid_input" };
    if (!s.messages.some((m) => m.groupId === groupId && m.id === messageId)) {
      return { ok: false, error: "not_found" };
    }
    const report = {
      id: makeId("rep"),
      messageId,
      groupId,
      reporterId: actor.id,
      reason: trimmed.slice(0, 200),
      createdAt: new Date().toISOString(),
    };
    this.persist({ ...s, reports: [report, ...s.reports] });
    return { ok: true, data: true };
  }

  toggleBlockUser(targetUserId: string): string[] {
    const s = this.load();
    const exists = s.blockedUserIds.includes(targetUserId);
    const next = exists
      ? s.blockedUserIds.filter((id) => id !== targetUserId)
      : [...s.blockedUserIds, targetUserId];
    this.persist({ ...s, blockedUserIds: next });
    return next;
  }

  getBlockedUserIds(): string[] {
    return [...this.load().blockedUserIds];
  }

  toggleMuteGroup(groupId: string): string[] {
    const s = this.load();
    const exists = s.mutedGroupIds.includes(groupId);
    const next = exists
      ? s.mutedGroupIds.filter((id) => id !== groupId)
      : [...s.mutedGroupIds, groupId];
    this.persist({ ...s, mutedGroupIds: next });
    return next;
  }

  getMutedGroupIds(): string[] {
    return [...this.load().mutedGroupIds];
  }

  getTranslationPreference(): { enabled: boolean; disclosureAccepted: boolean } {
    const s = this.load();
    return { enabled: s.autoTranslateEnabled, disclosureAccepted: s.translationDisclosureAccepted };
  }

  setTranslationPreference(
    enabled: boolean,
    disclosureAccepted: boolean,
  ): { enabled: boolean; disclosureAccepted: boolean } {
    const s = this.load();
    const safeEnabled = enabled && disclosureAccepted;
    this.persist({
      ...s,
      autoTranslateEnabled: safeEnabled,
      translationDisclosureAccepted: disclosureAccepted,
    });
    return { enabled: safeEnabled, disclosureAccepted };
  }

  close() {
    this.channel?.close();
    this.channel = null;
  }
}

export const defaultMockConnectRepository = new MockConnectRepository();
