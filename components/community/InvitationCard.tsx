import {
  formatTimeDisplay,
  getInvitationStatus,
  getLocalizedInvitationField,
  LOCAL_USER_ID,
} from "@/lib/community/invitations";
import type { Invitation } from "@/lib/community/types";
import { addDays } from "@/lib/streak";
import type { Lang } from "@/lib/types";
import type { Messages } from "@/messages";
import { Clock3, MapPin, UsersRound, Share2 } from "lucide-react";
import { Icon } from "@/components/Icon";

type Props = {
  invitation: Invitation;
  lang: Lang;
  today: string;
  t: Messages;
  preview?: boolean;
  onOpen?: (inv: Invitation) => void;
  onJoin?: (inv: Invitation) => void;
  onLeave?: (inv: Invitation) => void;
  onShare?: (inv: Invitation) => void;
};

export function InvitationCard({
  invitation,
  lang,
  today,
  t,
  preview = false,
  onOpen,
  onJoin,
  onLeave,
  onShare,
}: Props) {
  const c = t.community;
  const status = getInvitationStatus(invitation, LOCAL_USER_ID);
  const isOwner = invitation.organiserId === LOCAL_USER_ID;

  const title =
    getLocalizedInvitationField(invitation, "title", lang) || t.activity[invitation.activity];
  const meetingPoint = getLocalizedInvitationField(invitation, "meetingPoint", lang);
  const organiserName = isOwner
    ? c.youLabel
    : getLocalizedInvitationField(invitation, "organiserName", lang);
  const note = getLocalizedInvitationField(invitation, "note", lang);
  const dateLabel =
    invitation.date === today
      ? t.today
      : invitation.date === addDays(today, 1)
        ? c.tomorrow
        : invitation.date;
  const timeLabel = formatTimeDisplay(invitation.time, lang);

  return (
    <article className={status === "cancelled" ? "invite-card cancelled" : "invite-card"}>
      <div className="invite-top">
        <span className="invite-icon" aria-hidden="true">
          <Icon name={invitation.activity} size={30} />
        </span>
        <div className="invite-heading">
          <h3>{title}</h3>
          <div className="invite-badges">
            <span className={`invite-status status-${status}`}>{c.status[status]}</span>
            {invitation.isDemo && <span className="demo-badge">{c.demoBadge}</span>}
          </div>
        </div>
      </div>

      <dl className="invite-meta">
        <div>
          <dt className="sr-only">{c.chooseDate}</dt>
          <dd>
            <Clock3 size={21} aria-hidden />
            <span>{dateLabel}, {timeLabel}</span>
          </dd>
        </div>
        <div>
          <dt className="sr-only">{c.meetingPlaceLabel}</dt>
          <dd>
            <MapPin size={21} aria-hidden />
            <span>
              {isOwner || status === "joined" ? `${meetingPoint} (${invitation.locality})` : invitation.locality}
            </span>
          </dd>
        </div>
        <div>
          <dt className="sr-only">{c.maxPeopleLabel}</dt>
          <dd>
            <UsersRound size={21} aria-hidden />
            <span>{c.participants(invitation.participantIds.length, invitation.maxParticipants)}</span>
          </dd>
        </div>
        <div>
          <dt className="sr-only">{c.organisedBy(organiserName)}</dt>
          <dd>{c.organisedBy(organiserName)}</dd>
        </div>
      </dl>

      {note && <p className="invite-note">{note}</p>}

      {!preview && (
        <div className="invite-actions">
          {status === "available" && onJoin && (
            <button type="button" className="primary invite-action-main" onClick={() => onJoin(invitation)}>
              {c.join}
            </button>
          )}
          {status === "joined" && !isOwner && onLeave && (
            <button type="button" className="quiet invite-action-main" onClick={() => onLeave(invitation)}>
              {c.leave}
            </button>
          )}
          {onOpen && (
            <button type="button" className="quiet" onClick={() => onOpen(invitation)}>
              {c.details}
            </button>
          )}
          {onShare && status !== "cancelled" && (
            <button type="button" className="quiet" aria-label={c.share} onClick={() => onShare(invitation)}>
              <Share2 size={21} aria-hidden /> {c.share}
            </button>
          )}
        </div>
      )}
    </article>
  );
}
