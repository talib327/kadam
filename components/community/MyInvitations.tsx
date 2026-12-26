import { LOCAL_USER_ID } from "@/lib/community/invitations";
import type { Invitation } from "@/lib/community/types";
import type { Lang } from "@/lib/types";
import type { Messages } from "@/messages";
import { InvitationCard } from "./InvitationCard";

type Props = {
  mode: "created" | "joined";
  invitations: Invitation[];
  lang: Lang;
  today: string;
  t: Messages;
  onOpen: (inv: Invitation) => void;
  onLeave: (inv: Invitation) => void;
  onShare: (inv: Invitation) => void;
};

export function MyInvitations({
  mode,
  invitations,
  lang,
  today,
  t,
  onOpen,
  onLeave,
  onShare,
}: Props) {
  const c = t.community;
  const list =
    mode === "created"
      ? invitations.filter((inv) => inv.organiserId === LOCAL_USER_ID)
      : invitations.filter(
          (inv) => inv.participantIds.includes(LOCAL_USER_ID) && inv.organiserId !== LOCAL_USER_ID,
        );

  return (
    <section className="my-invites-section">
      <h2>{mode === "created" ? c.createdTitle : c.joinedTitle}</h2>
      {list.length === 0 ? (
        <p className="note">{mode === "created" ? c.noCreated : c.noJoined}</p>
      ) : (
        <div className="invite-list">
          {list.map((inv) => (
            <InvitationCard
              key={inv.id}
              invitation={inv}
              lang={lang}
              today={today}
              t={t}
              onOpen={onOpen}
              onLeave={mode === "joined" ? onLeave : undefined}
              onShare={onShare}
            />
          ))}
        </div>
      )}
    </section>
  );
}
