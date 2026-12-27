"use client";

import { useState } from "react";
import {
  canConfirmActivityCompletion,
  getInvitationStatus,
  LOCAL_USER_ID,
} from "@/lib/community/invitations";
import {
  buildShareMessage,
  buildWhatsAppUrl,
  copyInvitationText,
  shareInvitationNative,
} from "@/lib/community/share";
import type { Invitation } from "@/lib/community/types";
import type { Lang } from "@/lib/types";
import type { Messages } from "@/messages";
import { Heading } from "@/components/Heading";
import { Icon } from "@/components/Icon";
import type { MembershipRole } from "@/lib/announcements/types";
import { AnnouncementsSection } from "./AnnouncementsSection";
import { InvitationCard } from "./InvitationCard";

type Props = {
  invitation: Invitation;
  lang: Lang;
  today: string;
  t: Messages;
  onBack: () => void;
  onJoin: (inv: Invitation) => void;
  onLeave: (inv: Invitation) => void;
  onEdit: (inv: Invitation) => void;
  onCancelInvite: (inv: Invitation) => void;
  onBlock: (organiserId: string) => void;
  onReport: (invitationId: string, reason: string) => void;
  onConfirmComplete: (inv: Invitation) => "logged" | "duplicate" | null;
};

export function InvitationDetails({
  invitation,
  lang,
  today,
  t,
  onBack,
  onJoin,
  onLeave,
  onEdit,
  onCancelInvite,
  onBlock,
  onReport,
  onConfirmComplete,
}: Props) {
  const c = t.community;
  const status = getInvitationStatus(invitation, LOCAL_USER_ID);
  const isOwner = invitation.organiserId === LOCAL_USER_ID;
  const announcementRole: MembershipRole = isOwner
    ? "organiser"
    : status === "joined"
      ? "approved"
      : "none";
  const canComplete = canConfirmActivityCompletion(invitation, LOCAL_USER_ID, today);
  const shareText = buildShareMessage(invitation, lang, today, t);

  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [feedback, setFeedback] = useState("");

  async function handleCopy() {
    const ok = await copyInvitationText(shareText);
    setFeedback(ok ? c.copiedMsg : shareText);
  }

  async function handleNativeShare() {
    await shareInvitationNative(c.title, shareText);
  }

  function handleReportSubmit() {
    if (!reportReason.trim()) return;
    onReport(invitation.id, reportReason);
    setReportReason("");
    setReportOpen(false);
    setFeedback(c.reportSaved);
  }

  function handleCompleteClick() {
    const outcome = onConfirmComplete(invitation);
    if (!outcome) return;
    setFeedback(outcome === "logged" ? c.completeDone : c.completeDuplicate);
  }

  return (
    <main className="screen has-nav invitation-flow">
      <button type="button" className="quiet" onClick={onBack}>
        {t.back}
      </button>

      <Heading>{c.details}</Heading>

      <InvitationCard invitation={invitation} lang={lang} today={today} t={t} preview />

      <p className="note">{c.confirmJoinHint}</p>

      {/* Primary participation controls */}
      <div className="detail-actions">
        {status === "available" && (
          <button type="button" className="primary" onClick={() => onJoin(invitation)}>
            {c.join}
          </button>
        )}
        {status === "joined" && !isOwner && (
          <button type="button" className="quiet" onClick={() => onLeave(invitation)}>
            {c.leave}
          </button>
        )}
        {status === "full" && <p className="note">{c.cannotJoinFull}</p>}
        {status === "expired" && <p className="note">{c.cannotJoinExpired}</p>}
        {status === "cancelled" && <p className="note">{c.cannotJoinCancelled}</p>}
      </div>

      {/* Post-event completion confirmation integrated with daily streak & plant */}
      {canComplete && (
        <section className="complete-invite-box">
          <p>
            <strong>{c.completePrompt}</strong>
          </p>
          <button type="button" className="primary" onClick={handleCompleteClick}>
            <Icon name="check" size={22} />
            {c.completeYes}
          </button>
        </section>
      )}

      {/* Owner edit & cancel controls */}
      {isOwner && !invitation.cancelled && (
        <section className="owner-actions">
          <button type="button" className="quiet" onClick={() => onEdit(invitation)}>
            <Icon name="edit" size={20} />
            {c.edit}
          </button>
          {!confirmCancelOpen ? (
            <button type="button" className="quiet" onClick={() => setConfirmCancelOpen(true)}>
              {c.cancelInvite}
            </button>
          ) : (
            <div className="note cancel-confirm">
              <p>{c.confirmCancel}</p>
              <div className="chip-row">
                <button
                  type="button"
                  className="quiet"
                  onClick={() => {
                    onCancelInvite(invitation);
                    setConfirmCancelOpen(false);
                  }}
                >
                  {c.yesCancel}
                </button>
                <button type="button" className="quiet" onClick={() => setConfirmCancelOpen(false)}>
                  {c.keepInvite}
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Share section (explicit user action only; no auto-sending) */}
      {status !== "cancelled" && (
        <section className="share-box" aria-labelledby="share-heading">
          <h2 id="share-heading">{c.shareTitle}</h2>
          <p className="share-preview">{shareText}</p>
          <div className="share-actions">
            <a
              className="primary share-link"
              href={buildWhatsAppUrl(shareText)}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Icon name="share" size={22} />
              {c.whatsappBtn}
            </a>
            <button type="button" className="quiet" onClick={handleCopy}>
              <Icon name="copy" size={20} />
              {c.copyBtn}
            </button>
            <button type="button" className="quiet" onClick={handleNativeShare}>
              <Icon name="share" size={20} />
              {c.nativeShareBtn}
            </button>
          </div>
        </section>
      )}

      {/* Announcements (local demo mode; server auth & RLS required for Phase 3B) */}
      <AnnouncementsSection
        groupId={invitation.id}
        role={announcementRole}
        actorId={LOCAL_USER_ID}
        actorName={isOwner ? c.youLabel : invitation.organiserName}
        lang={lang}
      />

      {/* Safety controls (local prototype only) */}
      {!isOwner && (
        <section className="safety-box" aria-labelledby="safety-heading">
          <h2 id="safety-heading">{c.safetyTitle}</h2>
          <p className="dev-voice-note">{c.reportDisclaimer}</p>
          <div className="chip-row">
            <button type="button" className="quiet" onClick={() => setReportOpen(!reportOpen)}>
              <Icon name="flag" size={18} />
              {c.reportBtn}
            </button>
            <button type="button" className="quiet" onClick={() => onBlock(invitation.organiserId)}>
              <Icon name="block" size={18} />
              {c.blockBtn}
            </button>
          </div>
          {reportOpen && (
            <div className="report-form">
              <input
                type="text"
                maxLength={120}
                placeholder={c.reportPlaceholder}
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
              />
              <button type="button" className="quiet" onClick={handleReportSubmit}>
                {c.reportSubmit}
              </button>
            </div>
          )}
        </section>
      )}

      {feedback && (
        <p className="feedback success" role="status">
          <Icon name="check" size={22} />
          <span>{feedback}</span>
        </p>
      )}
    </main>
  );
}
