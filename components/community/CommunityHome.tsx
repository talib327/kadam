"use client";

import { useEffect, useState } from "react";
import {
  filterDiscoveryInvitations,
  LOCAL_USER_ID,
} from "@/lib/community/invitations";
import { defaultCommunityRepository } from "@/lib/community/mockRepository";
import type { CommunityRepository } from "@/lib/community/repository";
import { buildShareMessage, copyInvitationText } from "@/lib/community/share";
import type { CommunityState, Invitation, InvitationInput, TimeFilter } from "@/lib/community/types";
import { update } from "@/lib/store";
import { addLog } from "@/lib/streak";
import { ACTIVITIES, type Activity, type Lang } from "@/lib/types";
import type { Messages } from "@/messages";
import { Heading } from "@/components/Heading";
import { Icon } from "@/components/Icon";
import { CreateInvitation } from "./CreateInvitation";
import { InvitationCard } from "./InvitationCard";
import { InvitationDetails } from "./InvitationDetails";
import { LocalitySelector } from "./LocalitySelector";
import { MyInvitations } from "./MyInvitations";

type Props = {
  lang: Lang;
  today: string;
  userName: string;
  t: Messages;
  repository?: CommunityRepository;
};

type CommunityView = "discover" | "my" | "joined";

export function CommunityHome({
  lang,
  today,
  userName,
  t,
  repository = defaultCommunityRepository,
}: Props) {
  const c = t.community;
  const [community, setCommunity] = useState<CommunityState | null>(null);
  const [view, setView] = useState<CommunityView>("discover");
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("all");
  const [activityFilter, setActivityFilter] = useState<Activity | "all">("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Invitation | null>(null);
  const [toast, setToast] = useState("");

  useEffect(() => {
    setCommunity(repository.load(today));
  }, [repository, today]);

  if (!community) return <main className="screen has-nav" />;

  const selected = selectedId
    ? community.invitations.find((inv) => inv.id === selectedId) ?? null
    : null;

  const discovered = filterDiscoveryInvitations(community, {
    userId: LOCAL_USER_ID,
    today,
    timeFilter,
    activityFilter,
  });

  function showToast(msg: string) {
    setToast(msg);
  }

  function handleJoin(inv: Invitation) {
    const res = repository.joinInvitation(inv.id, LOCAL_USER_ID, today);
    setCommunity(res.state);
    if (res.ok) showToast(c.status.joined);
    else if (res.reason === "full") showToast(c.cannotJoinFull);
    else if (res.reason === "expired") showToast(c.cannotJoinExpired);
    else if (res.reason === "cancelled") showToast(c.cannotJoinCancelled);
  }

  function handleLeave(inv: Invitation) {
    const res = repository.leaveInvitation(inv.id, LOCAL_USER_ID, today);
    setCommunity(res.state);
    if (res.ok) showToast(c.leave);
  }

  function handleSubmitInvitation(input: InvitationInput) {
    if (editing) {
      const res = repository.updateInvitation(editing.id, input, LOCAL_USER_ID, today);
      setCommunity(res.state);
      setEditing(null);
      setSelectedId(editing.id);
      showToast(c.updatedMsg);
      return;
    }
    const res = repository.createInvitation(input, { id: LOCAL_USER_ID, name: userName }, today);
    setCommunity(res.state);
    setCreating(false);
    setView("my");
    showToast(c.publishedMsg);
  }

  function handleCancelInvite(inv: Invitation) {
    const res = repository.cancelInvitation(inv.id, LOCAL_USER_ID, today);
    setCommunity(res.state);
    showToast(c.status.cancelled);
  }

  function handleBlock(organiserId: string) {
    const next = repository.blockOrganiser(organiserId, today);
    setCommunity(next);
    setSelectedId(null);
    showToast(c.blockedMsg);
  }

  function handleReport(invitationId: string, reason: string) {
    setCommunity(repository.saveReportDraft(invitationId, reason, today));
  }

  async function handleQuickShare(inv: Invitation) {
    const msg = buildShareMessage(inv, lang, today, t);
    const copied = await copyInvitationText(msg);
    showToast(copied ? c.copiedMsg : msg);
  }

  function handleConfirmComplete(inv: Invitation): "logged" | "duplicate" {
    let outcome: "logged" | "duplicate" = "logged";
    update((s) => {
      const updated = addLog(s.logs, inv.activity, inv.date, today);
      if (updated === s.logs) outcome = "duplicate";
      return { logs: updated };
    });
    setCommunity(repository.markCompleted(inv.id, LOCAL_USER_ID, today));
    return outcome;
  }

  if (creating || editing) {
    return (
      <CreateInvitation
        lang={lang}
        today={today}
        userName={userName}
        defaultLocality={community.selectedLocality}
        initial={editing}
        t={t}
        onCancel={() => {
          setCreating(false);
          setEditing(null);
        }}
        onSubmit={handleSubmitInvitation}
      />
    );
  }

  if (selected) {
    return (
      <InvitationDetails
        invitation={selected}
        lang={lang}
        today={today}
        t={t}
        onBack={() => setSelectedId(null)}
        onJoin={handleJoin}
        onLeave={handleLeave}
        onEdit={(inv) => setEditing(inv)}
        onCancelInvite={handleCancelInvite}
        onBlock={handleBlock}
        onReport={handleReport}
        onConfirmComplete={handleConfirmComplete}
      />
    );
  }

  return (
    <main className="screen has-nav">
      <header className="community-header">
        <Heading>{c.title}</Heading>
        <p className="community-subtitle">{c.subtitle}</p>
      </header>

      <p className="demo-banner" role="note">
        {c.demoBanner}
      </p>

      <button
        type="button"
        className="primary create-invite-btn"
        onClick={() => {
          setToast("");
          setCreating(true);
        }}
      >
        <Icon name="plus" size={24} />
        {c.createBtn}
      </button>

      <div className="segmented-tabs" role="tablist" aria-label={c.title}>
        {(
          [
            { id: "discover", label: c.discoverTab },
            { id: "my", label: c.myTab },
            { id: "joined", label: c.joinedTab },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            className={view === tab.id ? "seg-tab active" : "seg-tab"}
            aria-selected={view === tab.id}
            onClick={() => setView(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {toast && (
        <p className="feedback success" role="status">
          <Icon name="check" size={22} />
          <span>{toast}</span>
        </p>
      )}

      {view === "discover" && (
        <>
          <LocalitySelector
            value={community.selectedLocality}
            t={t}
            onChange={(loc) => setCommunity(repository.setLocality(loc, today))}
          />

          <div className="filter-group">
            <div className="chip-row" role="group" aria-label={c.chooseDate}>
              {(
                [
                  { id: "all", label: c.allDays },
                  { id: "today", label: t.today },
                  { id: "tomorrow", label: c.tomorrow },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className="chip"
                  aria-pressed={timeFilter === opt.id}
                  onClick={() => setTimeFilter(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="chip-row" role="group" aria-label={c.stepActivity}>
              <button
                type="button"
                className="chip"
                aria-pressed={activityFilter === "all"}
                onClick={() => setActivityFilter("all")}
              >
                {c.allActivities}
              </button>
              {ACTIVITIES.map((a) => (
                <button
                  key={a}
                  type="button"
                  className="chip"
                  aria-pressed={activityFilter === a}
                  onClick={() => setActivityFilter(a)}
                >
                  {t.activity[a]}
                </button>
              ))}
            </div>
          </div>

          {discovered.length === 0 ? (
            <section className="empty-state">
              <Icon name="group" size={44} />
              <h2>{c.emptyTitle}</h2>
              <p>{c.emptyHint}</p>
              <button type="button" className="quiet" onClick={() => setCreating(true)}>
                <Icon name="plus" size={20} />
                {c.createBtn}
              </button>
            </section>
          ) : (
            <div className="invite-list">
              {discovered.map((inv) => (
                <InvitationCard
                  key={inv.id}
                  invitation={inv}
                  lang={lang}
                  today={today}
                  t={t}
                  onOpen={(item) => setSelectedId(item.id)}
                  onJoin={handleJoin}
                  onLeave={handleLeave}
                  onShare={handleQuickShare}
                />
              ))}
            </div>
          )}
        </>
      )}

      {view === "my" && (
        <MyInvitations
          mode="created"
          invitations={community.invitations}
          lang={lang}
          today={today}
          t={t}
          onOpen={(inv) => setSelectedId(inv.id)}
          onLeave={handleLeave}
          onShare={handleQuickShare}
        />
      )}

      {view === "joined" && (
        <MyInvitations
          mode="joined"
          invitations={community.invitations}
          lang={lang}
          today={today}
          t={t}
          onOpen={(inv) => setSelectedId(inv.id)}
          onLeave={handleLeave}
          onShare={handleQuickShare}
        />
      )}
    </main>
  );
}
