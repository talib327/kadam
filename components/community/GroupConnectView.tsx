"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Plus, UsersRound, VolumeX, ArrowLeft, Info, MapPin, Trophy } from "lucide-react";
import {
  AsyncMockConnectAdapter,
  type AsyncCommunityConnectRepository,
} from "@/lib/community/asyncConnectAdapter";
import { DEMO_LEADERBOARD_ENTRIES, rankOptedInMembers } from "@/lib/community/leaderboard";
import {
  DEFAULT_NEARBY_RADIUS_KM,
  DEMO_LOCALITY_COORDS,
  filterWithinRadius,
  requestApproxLocation,
} from "@/lib/community/near";
import {
  defaultMockConnectRepository,
  getOrCreateTabSessionId,
} from "@/lib/community/mockConnectRepository";
import type { CommunityConnectRepository } from "@/lib/community/connectRepository";
import {
  CONNECT_MAX_GROUP_DESC_CHARS,
  CONNECT_MAX_GROUP_NAME_CHARS,
  type ConnectGroup,
  type ConnectGroupPlace,
  type ConnectJoinRequest,
  type ConnectLeaderboardOptIn,
  type ConnectMember,
  type ConnectProfile,
} from "@/lib/community/connectTypes";
import type { MessageTranslator } from "@/lib/community/messageTranslation";
import { SELECTOR_LANG_ORDER, LANGUAGE_NAMES } from "@/lib/i18n/languages";
import { ensureAnonymousSession, syncCommunityProfile } from "@/lib/supabase/auth";
import { ACTIVITIES, type Activity, type Lang } from "@/lib/types";
import type { Messages } from "@/messages";
import { BATCH4_MESSAGES } from "@/messages/batch4";
import { CONNECT_MESSAGES } from "@/messages/connect";
import { CONNECT_STATUS_MESSAGES } from "@/messages/connectStatus";
import { GroupDiscussion } from "./GroupDiscussion";
import { GroupMembers } from "./GroupMembers";

export type GroupDetailTab = "overview" | "discussion" | "members" | "standings";

type ConnectionPhase = "demo" | "connecting" | "connected" | "offline" | "auth_required";

type Props = {
  lang: Lang;
  userName: string;
  defaultLocality: string;
  t: Messages;
  /** Optional legacy synchronous demo repo (preserved for existing callers/tests). */
  repository?: CommunityConnectRepository;
  /** Async repository (AsyncMockConnectAdapter or SupabaseConnectRepository). */
  asyncRepository?: AsyncCommunityConnectRepository | null;
  /** Present only when connected mode is explicitly enabled and configured. */
  supabaseClient?: SupabaseClient | null;
  connectedRequested?: boolean;
  currentStreakDays?: number;
  translator?: MessageTranslator;
  onGroupsLoaded?: (groups: ConnectGroup[]) => void;
  openGroupId?: string | null;
  openGroupTab?: GroupDetailTab;
  voiceSignalKey?: number;
  dictateSignal?: number;
  readLatestSignal?: number;
  stopReadingSignal?: number;
};

export function GroupConnectView({
  lang,
  userName,
  defaultLocality,
  t,
  repository,
  asyncRepository,
  supabaseClient = null,
  connectedRequested = false,
  currentStreakDays = 0,
  translator,
  onGroupsLoaded,
  openGroupId = null,
  openGroupTab = "overview",
  voiceSignalKey = 0,
  dictateSignal = 0,
  readLatestSignal = 0,
  stopReadingSignal = 0,
}: Props) {
  const cm = CONNECT_MESSAGES[lang];
  const b4 = BATCH4_MESSAGES[lang];
  const sm = CONNECT_STATUS_MESSAGES[lang];

  // Resolve active async repository strictly without silently falling back to mock in connected mode.
  const activeLegacyRepo = useMemo(
    () => (connectedRequested ? undefined : repository ?? defaultMockConnectRepository),
    [connectedRequested, repository],
  );
  const activeAsyncRepo = useMemo<AsyncCommunityConnectRepository | null>(() => {
    if (asyncRepository !== undefined) return asyncRepository;
    if (connectedRequested) return null;
    return new AsyncMockConnectAdapter(activeLegacyRepo ?? defaultMockConnectRepository);
  }, [asyncRepository, connectedRequested, activeLegacyRepo]);

  const [connPhase, setConnPhase] = useState<ConnectionPhase>(
    connectedRequested
      ? activeAsyncRepo && supabaseClient
        ? "connecting"
        : "offline"
      : "demo",
  );
  const [authAttempt, setAuthAttempt] = useState(0);
  const [actor, setActor] = useState<ConnectProfile>({
    id: connectedRequested ? "" : "demo-ramesh",
    displayName: userName.trim() || "Member",
    preferredLang: lang,
    isDemo: !connectedRequested,
  });

  const [groups, setGroups] = useState<ConnectGroup[]>([]);
  const [loadingGroups, setLoadingGroups] = useState(connectedRequested);
  const [listError, setListError] = useState("");
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [tab, setTab] = useState<GroupDetailTab>("overview");
  const [myMember, setMyMember] = useState<ConnectMember | null>(null);
  const [myReq, setMyReq] = useState<ConnectJoinRequest | null>(null);
  const [members, setMembers] = useState<ConnectMember[]>([]);
  const [joinRequests, setJoinRequests] = useState<ConnectJoinRequest[]>([]);
  const [blockedIds, setBlockedIds] = useState<string[]>([]);
  const [groupPlace, setGroupPlace] = useState<ConnectGroupPlace | null>(null);
  const [standings, setStandings] = useState<ConnectLeaderboardOptIn[]>([]);
  const [myLeaderboardOptIn, setMyLeaderboardOptIn] = useState(false);

  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newActivity, setNewActivity] = useState<Activity>("walk");
  const [newLocality, setNewLocality] = useState(defaultLocality || "Gandhi Nagar");
  const [newLang, setNewLang] = useState<Lang>(lang);
  const [nearbyOnly, setNearbyOnly] = useState(false);
  const [radiusKm, setRadiusKm] = useState(DEFAULT_NEARBY_RADIUS_KM);
  const [locNotice, setLocNotice] = useState("");
  const [tick, setTick] = useState(0);
  const [actionError, setActionError] = useState("");
  const detailTokenRef = useRef(0);

  // Initialize identity strictly per mode (demo tab ID vs real Supabase Anonymous Auth).
  useEffect(() => {
    if (!connectedRequested) {
      setConnPhase("demo");
      setActor((prev) => ({
        id: prev.id === "demo-ramesh" || !prev.id ? getOrCreateTabSessionId() : prev.id,
        displayName: userName.trim() || "Member",
        preferredLang: lang,
        isDemo: true,
      }));
      return;
    }

    if (!activeAsyncRepo || !supabaseClient) {
      setConnPhase("offline");
      setLoadingGroups(false);
      return;
    }

    let cancelled = false;
    setConnPhase("connecting");
    setLoadingGroups(true);
    setListError("");

    void ensureAnonymousSession(supabaseClient).then(async (auth) => {
      if (cancelled) return;
      if (!auth.ok) {
        setConnPhase(auth.error === "auth_required" ? "auth_required" : "offline");
        setLoadingGroups(false);
        return;
      }
      const nextActor: ConnectProfile = {
        id: auth.userId,
        displayName: userName.trim() || "Member",
        preferredLang: lang,
        isDemo: false,
      };
      setActor(nextActor);
      await syncCommunityProfile(supabaseClient, {
        userId: auth.userId,
        displayName: nextActor.displayName,
        preferredLang: lang,
      });
      if (cancelled) return;
      setConnPhase("connected");
      setTick((n) => n + 1);
    });

    return () => {
      cancelled = true;
    };
  }, [connectedRequested, activeAsyncRepo, supabaseClient, authAttempt, userName, lang]);

  // Load groups from the active async repository.
  async function refreshGroups() {
    if (!activeAsyncRepo) return;
    if (connectedRequested && connPhase !== "connected") return;
    setListError("");
    const res = await activeAsyncRepo.listGroups();
    setLoadingGroups(false);
    if (!res.ok) {
      setListError(res.error === "unauthorized" ? sm.noteAuthRequired : sm.noteOffline);
      if (connectedRequested && res.error === "network_error") setConnPhase("offline");
      return;
    }
    setGroups(res.data);
    onGroupsLoaded?.(res.data);
  }

  useEffect(() => {
    void refreshGroups();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeAsyncRepo, connPhase, tick]);

  // Demo-mode BroadcastChannel subscription to list updates.
  useEffect(() => {
    if (!activeLegacyRepo || connectedRequested) return;
    return activeLegacyRepo.subscribe(() => {
      setTick((n) => n + 1);
    });
  }, [activeLegacyRepo, connectedRequested]);

  // Load selected group details asynchronously with stale-response protection.
  async function refreshSelectedDetail(groupId: string) {
    if (!activeAsyncRepo || !actor.id) return;
    const token = ++detailTokenRef.current;
    const [memRes, reqRes, blockedRes] = await Promise.all([
      activeAsyncRepo.getMyMembership(groupId, actor),
      activeAsyncRepo.getMyJoinRequest(groupId, actor),
      activeAsyncRepo.getBlockedUserIds(actor),
    ]);
    if (token !== detailTokenRef.current) return;
    const member = memRes.ok ? memRes.data : null;
    setMyMember(member);
    setMyReq(reqRes.ok ? reqRes.data : null);
    setBlockedIds(blockedRes.ok ? blockedRes.data : []);

    if (member) {
      const [membersRes, placeRes, lbRes] = await Promise.all([
        activeAsyncRepo.listMembers(groupId, actor),
        activeAsyncRepo.getGroupPlace(groupId),
        activeAsyncRepo.listLeaderboard(groupId),
      ]);
      if (token !== detailTokenRef.current) return;
      setMembers(membersRes.ok ? membersRes.data : []);
      setGroupPlace(placeRes.ok ? placeRes.data : null);
      if (lbRes.ok) {
        setStandings(lbRes.data);
        setMyLeaderboardOptIn(lbRes.data.some((e) => e.userId === actor.id && e.optedIn));
      }
      if (member.role === "owner" || member.role === "admin") {
        const jrRes = await activeAsyncRepo.listJoinRequests(groupId, actor);
        if (token !== detailTokenRef.current) return;
        setJoinRequests(jrRes.ok ? jrRes.data : []);
      } else {
        setJoinRequests([]);
      }
    } else {
      setMembers([]);
      setJoinRequests([]);
      setGroupPlace(null);
      setStandings([]);
      setMyLeaderboardOptIn(false);
    }
  }

  useEffect(() => {
    if (!selectedGroupId) return;
    void refreshSelectedDetail(selectedGroupId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedGroupId, actor.id, tick, activeAsyncRepo]);

  useEffect(() => {
    if (voiceSignalKey > 0 && openGroupId) {
      setSelectedGroupId(openGroupId);
      setTab(openGroupTab);
    }
  }, [voiceSignalKey, openGroupId, openGroupTab]);

  useEffect(() => {
    if (defaultLocality.trim()) setNewLocality(defaultLocality);
  }, [defaultLocality]);

  function refresh() {
    setTick((n) => n + 1);
  }

  const badgeLabel =
    connPhase === "connected"
      ? sm.badgeConnected
      : connPhase === "connecting"
        ? sm.badgeConnecting
        : connPhase === "offline"
          ? sm.badgeOffline
          : connPhase === "auth_required"
            ? sm.badgeAuthRequired
            : cm.demoBadge;

  const badgeClass =
    connPhase === "connected"
      ? "rounded-full bg-[#e8f1e1] px-2.5 py-0.5 text-xs font-bold text-green"
      : connPhase === "offline" || connPhase === "auth_required"
        ? "rounded-full bg-[#fff1f0] px-2.5 py-0.5 text-xs font-bold text-[#9b2c25]"
        : "rounded-full bg-[#fff3cf] px-2.5 py-0.5 text-xs font-bold text-[#6e5200]";

  const statusNote =
    connPhase === "connected"
      ? sm.noteConnectedAnon
      : connPhase === "connecting"
        ? sm.noteConnecting
        : connPhase === "offline"
          ? sm.noteOffline
          : connPhase === "auth_required"
            ? sm.noteAuthRequired
            : cm.localDemoNote;

  // Explicit offline / auth-required / connecting gates (ZERO fallback to local mock data!).
  if (connectedRequested && (!activeAsyncRepo || connPhase === "offline" || connPhase === "auth_required" || connPhase === "connecting")) {
    return (
      <section className="design grid gap-3 rounded-2xl border border-line bg-white p-4" data-connect-status={connPhase}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold text-ink">{cm.sectionTitle}</h2>
          <span className={badgeClass}>{badgeLabel}</span>
        </div>
        <p className="text-sm text-muted" role="status">{statusNote}</p>
        {(connPhase === "offline" || connPhase === "auth_required") && supabaseClient && activeAsyncRepo && (
          <div>
            <button
              type="button"
              className="min-h-11 rounded-xl bg-green px-4 text-sm font-bold text-white"
              onClick={() => setAuthAttempt((n) => n + 1)}
            >
              {sm.retryBtn}
            </button>
          </div>
        )}
      </section>
    );
  }

  const selectedGroup = selectedGroupId ? groups.find((g) => g.id === selectedGroupId) ?? null : null;
  const mutedIds = activeLegacyRepo ? activeLegacyRepo.getMutedGroupIds() : [];

  if (selectedGroup && activeAsyncRepo) {
    const isMuted = mutedIds.includes(selectedGroup.id);

    return (
      <section className="design grid gap-3 rounded-2xl border border-line bg-[#fafcf7] p-3 sm:p-4" data-connect-detail data-connect-status={connPhase}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-sm font-semibold text-ink"
            onClick={() => {
              setActionError("");
              setSelectedGroupId(null);
            }}
          >
            <ArrowLeft size={18} aria-hidden />
            <span>{cm.backBtn}</span>
          </button>
          <span className={badgeClass}>{badgeLabel}</span>
        </div>

        <div className="grid gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-xl font-bold text-ink break-words">{selectedGroup.name}</h3>
            {isMuted && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#eef2eb] px-2 py-0.5 text-xs font-semibold text-muted">
                <VolumeX size={12} aria-hidden />
                {cm.mutedBadge}
              </span>
            )}
          </div>
          <p className="text-sm text-muted">
            {t.activity[selectedGroup.activity]} · {selectedGroup.locality} · {LANGUAGE_NAMES[selectedGroup.preferredLang]}
          </p>
        </div>

        {actionError && (
          <p role="alert" className="rounded-xl border border-[#c9564e] bg-[#fff5f5] p-3 text-sm font-semibold text-[#9b2c25]">
            {actionError}
          </p>
        )}

        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#eef2eb] p-1 sm:grid-cols-4" role="tablist" aria-label={selectedGroup.name}>
          {(
            [
              { id: "overview", label: cm.tabOverview },
              { id: "discussion", label: cm.tabDiscussion },
              { id: "members", label: cm.tabMembers },
              { id: "standings", label: b4.standingsTab },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={`min-h-11 rounded-lg px-2 text-sm font-bold transition ${
                tab === item.id ? "bg-white text-green shadow-sm" : "text-muted"
              }`}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === "overview" && (
          <div className="grid gap-3 rounded-2xl border border-line bg-white p-4">
            {selectedGroup.description && (
              <p className="text-base text-ink break-words">{selectedGroup.description}</p>
            )}
            {myMember && groupPlace && (groupPlace.meetingPoint || groupPlace.scheduleSummary) && (
              <div className="rounded-xl border border-line bg-[#f8fbf5] p-3 text-sm">
                <p className="font-bold text-green">{sm.privatePlaceHeading}</p>
                {groupPlace.meetingPoint && <p className="mt-1 text-ink">{groupPlace.meetingPoint}</p>}
                {groupPlace.scheduleSummary && <p className="text-muted">{groupPlace.scheduleSummary}</p>}
              </div>
            )}
            <p className="flex items-start gap-2 rounded-xl bg-[#fffaf0] p-3 text-xs text-[#6e5200]" role="note">
              <Info size={16} aria-hidden className="mt-0.5 shrink-0" />
              <span>{statusNote}</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {!myMember && (!myReq || myReq.status === "rejected") && (
                <button
                  type="button"
                  className="min-h-12 rounded-xl bg-green px-4 text-sm font-bold text-white"
                  onClick={() => {
                    setActionError("");
                    void activeAsyncRepo.requestJoin(selectedGroup.id, actor).then((res) => {
                      if (!res.ok) setActionError(sm.errorActionFailed);
                      else refresh();
                    });
                  }}
                >
                  {cm.requestJoinBtn}
                </button>
              )}
              {!myMember && myReq?.status === "pending" && (
                <span className="inline-flex min-h-11 items-center rounded-xl bg-[#fff3cf] px-3 text-sm font-bold text-[#6e5200]">
                  {cm.pendingBadge}
                </span>
              )}
              {myMember && (
                <>
                  <span className="inline-flex min-h-11 items-center rounded-xl bg-[#eef5ec] px-3 text-sm font-bold text-green">
                    {cm.joinApprovedMsg}
                  </span>
                  {activeLegacyRepo && (
                    <button
                      type="button"
                      className="min-h-11 rounded-xl border border-line bg-white px-3 text-sm font-semibold text-ink"
                      onClick={() => {
                        activeLegacyRepo.toggleMuteGroup(selectedGroup.id);
                        refresh();
                      }}
                    >
                      {isMuted ? cm.unmuteGroupBtn : cm.muteGroupBtn}
                    </button>
                  )}
                  {myMember.role !== "owner" && (
                    <button
                      type="button"
                      className="min-h-11 rounded-xl border border-[#c9564e] bg-white px-3 text-sm font-semibold text-[#9b2c25]"
                      onClick={() => {
                        setActionError("");
                        void activeAsyncRepo.leaveGroup(selectedGroup.id, actor).then((res) => {
                          if (!res.ok) setActionError(sm.errorActionFailed);
                          else refresh();
                        });
                      }}
                    >
                      {cm.leaveGroupBtn}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {tab === "discussion" &&
          (myMember ? (
            <GroupDiscussion
              key={`${selectedGroup.id}-${actor.id}`}
              groupId={selectedGroup.id}
              actor={actor}
              myRole={myMember.role}
              lang={lang}
              asyncRepository={activeAsyncRepo}
              legacyRepository={activeLegacyRepo}
              translator={translator}
              cm={cm}
              dictateSignal={dictateSignal}
              readLatestSignal={readLatestSignal}
              stopReadingSignal={stopReadingSignal}
            />
          ) : (
            <p className="rounded-2xl border border-line bg-white p-4 text-sm text-muted">
              {cm.privateNotice}
            </p>
          ))}

        {tab === "standings" && (
          <section className="grid gap-3 rounded-2xl border border-line bg-white p-4" aria-label={b4.standingsHeading}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="flex items-center gap-1.5 text-base font-bold text-ink">
                <Trophy size={18} aria-hidden className="text-green" />
                <span>{b4.standingsHeading}</span>
              </h4>
              <span className="rounded-full bg-[#fff3cf] px-2.5 py-0.5 text-xs font-bold text-[#6e5200]">
                {connectedRequested ? sm.badgeConnected : b4.standingsDemoBadge}
              </span>
            </div>
            <p className="text-xs text-muted">
              {connectedRequested ? sm.prototypeStreakNote : b4.standingsNote}
            </p>
            {connectedRequested && myMember && (
              <label className="flex min-h-11 items-center gap-2 text-sm font-semibold text-ink">
                <input
                  type="checkbox"
                  checked={myLeaderboardOptIn}
                  onChange={(e) => {
                    const next = e.target.checked;
                    void activeAsyncRepo
                      .setLeaderboardOptIn(selectedGroup.id, actor, {
                        optedIn: next,
                        streakDays: currentStreakDays,
                      })
                      .then((res) => {
                        if (!res.ok) setActionError(sm.errorActionFailed);
                        else {
                          setMyLeaderboardOptIn(next);
                          refresh();
                        }
                      });
                  }}
                />
                <span>{sm.optInSelfLabel}</span>
              </label>
            )}
            <ul className="grid gap-2">
              {rankOptedInMembers(
                connectedRequested
                  ? standings.map((e) => ({
                      userId: e.userId,
                      displayName: e.displayName,
                      streak: e.streakDays,
                      optedIn: e.optedIn,
                    }))
                  : DEMO_LEADERBOARD_ENTRIES,
              ).map((entry) => (
                <li
                  key={entry.userId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-3 py-2.5 text-sm"
                >
                  <span className="font-semibold text-ink">
                    {entry.place !== undefined ? `#${entry.place} ` : ""}
                    {entry.displayName}
                  </span>
                  <span className="font-bold text-green">
                    {entry.streak > 0 ? b4.standingsStreak(entry.streak) : b4.standingsGettingStarted}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {tab === "members" &&
          (myMember ? (
            <GroupMembers
              groupId={selectedGroup.id}
              actor={actor}
              myRole={myMember.role}
              members={members}
              joinRequests={joinRequests}
              blockedUserIds={blockedIds}
              lang={lang}
              asyncRepository={activeAsyncRepo}
              legacyRepository={activeLegacyRepo}
              cm={cm}
              onRefresh={refresh}
            />
          ) : (
            <p className="rounded-2xl border border-line bg-white p-4 text-sm text-muted">
              {cm.privateNotice}
            </p>
          ))}
      </section>
    );
  }

  return (
    <section className="design grid gap-3" aria-labelledby="connect-heading" data-connect-list data-connect-status={connPhase}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="connect-heading" className="text-xl font-bold text-ink">
            {cm.sectionTitle}
          </h2>
          <span className={badgeClass}>{badgeLabel}</span>
        </div>
        <button
          type="button"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-green px-3.5 text-sm font-bold text-white"
          onClick={() => setCreating((v) => !v)}
        >
          <Plus size={18} aria-hidden />
          <span>{cm.createGroupBtn}</span>
        </button>
      </div>

      <p className="flex items-start gap-2 rounded-xl border border-[#f0d88b] bg-[#fffaf0] p-3 text-xs text-[#6e5200]" role="note">
        <Info size={16} aria-hidden className="mt-0.5 shrink-0" />
        <span>{statusNote}</span>
      </p>

      {listError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#c9564e] bg-[#fff5f5] p-3 text-sm text-[#9b2c25]">
          <span>{listError}</span>
          <button
            type="button"
            className="min-h-10 rounded-lg border border-[#c9564e] bg-white px-3 text-xs font-bold text-[#9b2c25]"
            onClick={() => void refreshGroups()}
          >
            {sm.retryBtn}
          </button>
        </div>
      )}

      {!connectedRequested && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-white p-3 text-sm">
          <button
            type="button"
            aria-pressed={nearbyOnly}
            onClick={() => {
              setNearbyOnly((v) => !v);
              setLocNotice("");
            }}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line px-3 text-xs font-bold text-ink aria-pressed:border-green aria-pressed:bg-[#edf3e3] aria-pressed:text-green"
          >
            <MapPin size={14} aria-hidden />
            <span>{b4.nearbyBtn(radiusKm)}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              void requestApproxLocation()
                .then(() => setLocNotice(b4.approxLocUsing))
                .catch(() => setLocNotice(b4.approxLocUnavailable));
            }}
            className="min-h-10 rounded-xl border border-line px-3 text-xs font-semibold text-ink"
          >
            {b4.useApproxLocBtn}
          </button>
          {nearbyOnly && (
            <select
              aria-label={b4.nearbyRadiusAria}
              value={radiusKm}
              onChange={(e) => setRadiusKm(Number(e.target.value))}
              className="min-h-10 rounded-xl border border-line bg-white px-2 text-xs font-semibold text-ink"
            >
              <option value={5}>5 km</option>
              <option value={10}>10 km</option>
              <option value={25}>25 km</option>
            </select>
          )}
          {locNotice && <p role="status" className="w-full text-xs text-muted">{locNotice}</p>}
        </div>
      )}

      {creating && activeAsyncRepo && (
        <form
          className="grid gap-3 rounded-2xl border border-line bg-white p-4"
          onSubmit={(e) => {
            e.preventDefault();
            setActionError("");
            void activeAsyncRepo
              .createGroup(
                {
                  name: newName,
                  description: newDesc,
                  activity: newActivity,
                  locality: newLocality,
                  preferredLang: newLang,
                },
                actor,
              )
              .then((res) => {
                if (!res.ok) {
                  setActionError(sm.errorActionFailed);
                  return;
                }
                setCreating(false);
                setNewName("");
                setNewDesc("");
                refresh();
                setSelectedGroupId(res.data.id);
                setTab("discussion");
              });
          }}
        >
          <label className="grid gap-1 text-sm font-semibold text-ink">
            {cm.groupNameLabel}
            <input
              required
              minLength={2}
              maxLength={CONNECT_MAX_GROUP_NAME_CHARS}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="min-h-11 rounded-xl border border-line px-3 text-base text-ink"
            />
          </label>
          <label className="grid gap-1 text-sm font-semibold text-ink">
            {cm.groupDescLabel}
            <input
              maxLength={CONNECT_MAX_GROUP_DESC_CHARS}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              className="min-h-11 rounded-xl border border-line px-3 text-base text-ink"
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-sm font-semibold text-ink">
              {cm.activityLabel}
              <select
                value={newActivity}
                onChange={(e) => setNewActivity(e.target.value as Activity)}
                className="min-h-11 rounded-xl border border-line bg-white px-3 text-base text-ink"
              >
                {ACTIVITIES.map((a) => (
                  <option key={a} value={a}>
                    {t.activity[a]}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-semibold text-ink">
              {cm.preferredLangLabel}
              <select
                value={newLang}
                onChange={(e) => setNewLang(e.target.value as Lang)}
                className="min-h-11 rounded-xl border border-line bg-white px-3 text-base text-ink"
              >
                {SELECTOR_LANG_ORDER.map((code) => (
                  <option key={code} value={code}>
                    {LANGUAGE_NAMES[code]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="grid gap-1 text-sm font-semibold text-ink">
            {cm.localityLabel}
            <input
              required
              minLength={2}
              value={newLocality}
              onChange={(e) => setNewLocality(e.target.value)}
              className="min-h-11 rounded-xl border border-line px-3 text-base text-ink"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="min-h-12 rounded-xl bg-green px-5 text-sm font-bold text-white">
              {cm.saveBtn}
            </button>
            <button
              type="button"
              className="min-h-12 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink"
              onClick={() => setCreating(false)}
            >
              {cm.cancelBtn}
            </button>
          </div>
        </form>
      )}

      {loadingGroups ? (
        <p className="rounded-2xl border border-line bg-white p-5 text-center text-sm text-muted" role="status">
          {sm.loadingText}
        </p>
      ) : (
        <div className="grid gap-2.5">
          {(nearbyOnly && !connectedRequested
            ? filterWithinRadius(
                groups,
                DEMO_LOCALITY_COORDS[defaultLocality] ?? DEMO_LOCALITY_COORDS["Gandhi Nagar"],
                radiusKm,
              )
            : groups.map((g) => ({ ...g, km: undefined as number | undefined }))
          ).map((g) => (
            <article
              key={g.id}
              className="grid gap-2 rounded-2xl border border-line bg-white p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-ink break-words">{g.name}</h3>
                  <p className="text-sm text-muted">
                    {t.activity[g.activity]} · {g.locality}
                    {g.km !== undefined ? ` · ${b4.approxKmTag(g.km)}` : ""} · {LANGUAGE_NAMES[g.preferredLang]}
                  </p>
                </div>
                {g.isDemo && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#eef5ec] px-2.5 py-0.5 text-xs font-bold text-green">
                    <UsersRound size={12} aria-hidden />
                    {cm.demoBadge}
                  </span>
                )}
              </div>
              {g.description && <p className="text-sm text-ink break-words">{g.description}</p>}
              <div>
                <button
                  type="button"
                  className="min-h-11 rounded-xl border border-line bg-[#f8fbf5] px-4 text-sm font-bold text-green"
                  onClick={() => {
                    if (!activeAsyncRepo) return;
                    setActionError("");
                    setSelectedGroupId(g.id);
                    void activeAsyncRepo.getMyMembership(g.id, actor).then((res) => {
                      setTab(res.ok && res.data ? "discussion" : "overview");
                    });
                  }}
                >
                  {cm.openBtn}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
