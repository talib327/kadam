import type { Activity, Lang } from "@/lib/types";

export const CONNECT_MAX_MESSAGE_CHARS = 500;
export const CONNECT_MAX_GROUP_NAME_CHARS = 60;
export const CONNECT_MAX_GROUP_DESC_CHARS = 300;
export const CONNECT_PAGE_SIZE = 20;

export type ConnectRole = "owner" | "admin" | "member";
export type ConnectMemberStatus = "active" | "removed" | "left";
export type JoinRequestStatus = "pending" | "approved" | "rejected";
export type MessageDeliveryState = "sent" | "pending" | "failed";

export type ConnectProfile = {
  id: string;
  displayName: string;
  preferredLang: Lang;
  isDemo: boolean;
};

export type ConnectGroup = {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  activity: Activity;
  locality: string;
  preferredLang: Lang;
  isDemo: boolean;
  createdAt: string;
};

export type ConnectMember = {
  groupId: string;
  userId: string;
  displayName: string;
  role: ConnectRole;
  status: ConnectMemberStatus;
  joinedAt: string;
};

export type ConnectJoinRequest = {
  id: string;
  groupId: string;
  userId: string;
  displayName: string;
  status: JoinRequestStatus;
  createdAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
};

export type ConnectMessageTranslation = {
  messageId: string;
  targetLang: Lang;
  translatedText: string;
  providerModel: "mayura:v1" | "sarvam-translate:v1" | "mock";
  isPivot: boolean;
  createdAt: string;
};

export type ConnectMessage = {
  id: string;
  /** Client-generated idempotency key to prevent duplicate sends/retries. */
  clientMsgId: string;
  groupId: string;
  senderId: string;
  senderName: string;
  originalText: string;
  sourceLang: Lang;
  createdAt: string;
  deletedAt?: string;
  deletedBy?: string;
  deliveryState: MessageDeliveryState;
  translations: Partial<Record<Lang, ConnectMessageTranslation>>;
};

export type ConnectMessageReport = {
  id: string;
  messageId: string;
  groupId: string;
  reporterId: string;
  reason: string;
  createdAt: string;
};

export type CreateConnectGroupInput = {
  name: string;
  description?: string;
  activity: Activity;
  locality: string;
  preferredLang: Lang;
};

export type ConnectSnapshot = {
  version: 1;
  groups: ConnectGroup[];
  members: ConnectMember[];
  joinRequests: ConnectJoinRequest[];
  messages: ConnectMessage[];
  reports: ConnectMessageReport[];
  blockedUserIds: string[];
  mutedGroupIds: string[];
  /** Auto-translate preference — defaults to false until user accepts privacy disclosure. */
  autoTranslateEnabled: boolean;
  translationDisclosureAccepted: boolean;
};

export type ConnectBackendMode = "demo" | "connected" | "offline" | "auth_required";

export type ConnectGroupPlace = {
  groupId: string;
  meetingPoint: string;
  scheduleSummary: string;
  updatedAt: string;
};

export type ConnectLeaderboardOptIn = {
  groupId: string;
  userId: string;
  displayName: string;
  streakDays: number;
  optedIn: boolean;
  updatedAt: string;
  /** True because streak_days is client-reported in this prototype (not server-verified). */
  isPrototypeSelfReported: true;
};

export type ConnectError =
  | "unauthorized"
  | "auth_required"
  | "forbidden"
  | "not_found"
  | "invalid_input"
  | "already_member"
  | "already_requested"
  | "cannot_remove_owner"
  | "rate_limited"
  | "network_error"
  | "backend_unavailable";

export type ConnectResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ConnectError };

export type RealtimeEvent =
  | { type: "snapshot_updated"; groupId?: string; senderTabId: string; at: number }
  | { type: "message_added"; groupId: string; message: ConnectMessage; senderTabId: string }
  | { type: "message_deleted"; groupId: string; messageId: string; senderTabId: string }
  | { type: "translation_cached"; groupId: string; messageId: string; translation: ConnectMessageTranslation; senderTabId: string };
