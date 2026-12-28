"use client";
import { getBundle } from "@/lib/i18n/loadMessages";
import { useEffect, useRef, useState } from "react";
import {
  filterDiscoveryInvitations,
  LOCAL_USER_ID,
} from "@/lib/community/invitations";
import { defaultCommunityRepository } from "@/lib/community/mockRepository";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AsyncCommunityConnectRepository } from "@/lib/community/asyncConnectAdapter";
import type { ConnectGroup } from "@/lib/community/connectTypes";
import type { CommunityRepository } from "@/lib/community/repository";
import { buildShareMessage, copyInvitationText } from "@/lib/community/share";
import type { CommunityState, Invitation, InvitationInput, TimeFilter } from "@/lib/community/types";
import { update } from "@/lib/store";
import { addLog } from "@/lib/streak";
import { ACTIVITIES, type Activity, type Lang } from "@/lib/types";
import type { Messages } from "@/messages";
import { GroupConnectView, type GroupDetailTab } from "./GroupConnectView";
import { Groups } from "./Groups";
import { Info } from "lucide-react";
import styles from "./GroupsHome.module.css";
import { BackToToday } from "../design/ui";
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
  asyncConnectRepository?: AsyncCommunityConnectRepository | null;
  supabaseClient?: SupabaseClient | null;
  connectedRequested?: boolean;
  currentStreakDays?: number;
  onConnectGroupsLoaded?: (groups: ConnectGroup[]) => void;
  initialActivityFilter?: Activity | "all";
  home?: () => void;
  filterKey?: number;
  connectOpenGroupId?: string | null;
  connectOpenTab?: GroupDetailTab;
  connectVoiceSignalKey?: number;
  connectDictateSignal?: number;
  connectReadLatestSignal?: number;
  connectStopReadingSignal?: number;
};

type CommunityView = "discover" | "my" | "joined";

export function CommunityHome({
  lang,
  today,
  userName,
  t,
  repository = defaultCommunityRepository,
  asyncConnectRepository,
  supabaseClient = null,
  connectedRequested = false,
  currentStreakDays = 0,
  onConnectGroupsLoaded,
  initialActivityFilter = "all",
  filterKey = 0,
  home,
  connectOpenGroupId = null,
  connectOpenTab = "overview",
  connectVoiceSignalKey = 0,
  connectDictateSignal = 0,
  connectReadLatestSignal = 0,
  connectStopReadingSignal = 0,
}: Props) {
  const c = t.community;
  const [community, setCommunity] = useState<CommunityState | null>(null);
  const [view, setView] = useState<CommunityView>("discover");
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("all");
  const [activityFilter, setActivityFilter] = useState<Activity | "all">(initialActivityFilter);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Invitation | null>(null);
  const [toast, setToast] = useState("");
  const invitationsHeading = useRef<HTMLElement>(null);
  const inInvitationFlow = creating || !!editing || !!selectedId;
  const returnToInvitations = useRef(false);
  const shownFilter = useRef(0);

  // Return to invitations after a detail view, or reveal the results of a voice filter.
  useEffect(() => {
    if (inInvitationFlow) {
      returnToInvitations.current = true;
    } else if (invitationsHeading.current && (returnToInvitations.current || shownFilter.current !== filterKey)) {
      shownFilter.current = filterKey;
      returnToInvitations.current = false;
      invitationsHeading.current.scrollIntoView({ block: "start" });
    }
  }, [inInvitationFlow, filterKey, !!community]);

  useEffect(() => {
    if (filterKey > 0) {
      setActivityFilter(initialActivityFilter);
      setView("discover");
      setSelectedId(null);
      setCreating(false);
      setEditing(null);
    }
  }, [initialActivityFilter, filterKey]);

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

  function handleConfirmComplete(inv: Invitation): "logged" | "duplicate" | null {
    let outcome: "logged" | "duplicate" = "logged";
    const saved = update((s) => {
      const updated = addLog(s.logs, inv.activity, inv.date, today);
      if (updated === s.logs) outcome = "duplicate";
      return { logs: updated };
    });
    if (!saved) return null;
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
    <main data-groups-home className={`screen has-nav ${styles.screen}`}>
      <div className="design flex flex-wrap items-center justify-between gap-2">
        <Heading>{t.navCommunity}</Heading>
        {home && <BackToToday lang={lang} home={home}/>}
      </div>
      <LocalitySelector
        value={community.selectedLocality}
        t={t}
        onChange={(loc) => setCommunity(repository.setLocality(loc, today))}
      />
      <h2 className={styles.groupTitle}>{getBundle(lang).rooted.together}</h2>
      <Groups lang={lang} area={community.selectedLocality} />
      <div className="my-5">
        <GroupConnectView
          lang={lang}
          userName={userName}
          defaultLocality={community.selectedLocality}
          t={t}
          asyncRepository={asyncConnectRepository}
          supabaseClient={supabaseClient}
          connectedRequested={connectedRequested}
          currentStreakDays={currentStreakDays}
          onGroupsLoaded={onConnectGroupsLoaded}
          openGroupId={connectOpenGroupId}
          openGroupTab={connectOpenTab}
          voiceSignalKey={connectVoiceSignalKey}
          dictateSignal={connectDictateSignal}
          readLatestSignal={connectReadLatestSignal}
          stopReadingSignal={connectStopReadingSignal}
        />
      </div>
      <header ref={invitationsHeading} className={styles.invitationHeading}>
        <h2>{c.title}</h2>
        <p>{c.subtitle}</p>
      </header>

      <p className={styles.notice} role="note">
        <Info size={23} aria-hidden />
        {c.demoBanner}
      </p>

      <button
        type="button"
        className={`primary ${styles.createInvitation}`}
        onClick={() => {
          setToast("");
          setCreating(true);
        }}
      >
        <Icon name="plus" size={24} />
        {c.createBtn}
      </button>

      <div className={styles.tabs} role="tablist" aria-label={c.title}>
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
            aria-selected={view === tab.id}
            tabIndex={view === tab.id ? 0 : -1}
            onKeyDown={(event) => {
              const tabs = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
              if (!tabs) return;
              const current = Array.from(tabs).indexOf(event.currentTarget);
              const target = {
                ArrowRight: (current + 1) % tabs.length,
                ArrowLeft: (current + tabs.length - 1) % tabs.length,
                Home: 0,
                End: tabs.length - 1,
              }[event.key];
              if (target === undefined) return;
              event.preventDefault();
              tabs[target].focus();
              tabs[target].click();
            }}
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
          <div className={styles.filters}>
            <select
              aria-label={c.chooseDate}
              value={timeFilter}
              onChange={(e) => setTimeFilter(e.currentTarget.value as TimeFilter)}
            >
              <option value="all">{c.allDays}</option>
              <option value="today">{t.today}</option>
              <option value="tomorrow">{c.tomorrow}</option>
            </select>
            <select
              aria-label={c.stepActivity}
              value={activityFilter}
              onChange={(e) => setActivityFilter(e.currentTarget.value as Activity | "all")}
            >
              <option value="all">{c.allActivities}</option>
              {ACTIVITIES.map((a) => (
                <option key={a} value={a}>{t.activity[a]}</option>
              ))}
            </select>
          </div>

          {activityFilter !== "all" && (
            <button className={styles.activeFilter} aria-pressed="true" aria-label={t.activity[activityFilter]}
              title={c.allActivities} onClick={() => setActivityFilter("all")}>
              {t.activity[activityFilter]} <span aria-hidden>×</span>
            </button>
          )}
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
