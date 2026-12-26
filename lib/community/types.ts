import type { Activity, Lang } from "@/lib/types";

export type InvitationStatus =
  | "available"
  | "joined"
  | "full"
  | "cancelled"
  | "expired";

export type TimeFilter = "all" | "today" | "tomorrow";

export type Invitation = {
  id: string;
  activity: Activity;
  title?: string;
  locality: string;
  meetingPoint: string;
  /** "YYYY-MM-DD" in Indian Standard Time (Asia/Kolkata). */
  date: string;
  /** "HH:MM" 24-hour time in IST. */
  time: string;
  organiserId: string;
  organiserName: string;
  maxParticipants: number;
  participantIds: string[];
  note?: string;
  cancelled: boolean;
  /** Clearly marks sample/mock listings as demonstration data. */
  isDemo: boolean;
  /** Optional localized meeting point / title for sample data. */
  demoLabels?: Partial<Record<Lang, { title: string; meetingPoint: string; organiserName: string; note?: string }>>;
  createdAt: string;
  /** Participant IDs who already confirmed they actually completed this activity. */
  confirmedCompletedBy?: string[];
};

export type InvitationInput = {
  activity: Activity;
  locality: string;
  meetingPoint: string;
  date: string;
  time: string;
  maxParticipants: number;
  note?: string;
};

export type LocalReportDraft = {
  id: string;
  invitationId: string;
  reason: string;
  createdAt: string;
};

export type CommunityState = {
  version: 1;
  selectedLocality: string;
  invitations: Invitation[];
  blockedOrganiserIds: string[];
  reportDrafts: LocalReportDraft[];
};

export type ActionResult = {
  ok: boolean;
  reason?:
    | "joined"
    | "left"
    | "already_joined"
    | "full"
    | "expired"
    | "cancelled"
    | "not_found"
    | "forbidden"
    | "invalid"
    | "blocked";
  state: CommunityState;
};
