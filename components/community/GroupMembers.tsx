"use client";

import type { CommunityConnectRepository } from "@/lib/community/connectRepository";
import type { AsyncCommunityConnectRepository } from "@/lib/community/asyncConnectAdapter";
import type {
  ConnectJoinRequest,
  ConnectMember,
  ConnectProfile,
} from "@/lib/community/connectTypes";
import type { ConnectMessages } from "@/messages/connect";
import { CONNECT_STATUS_MESSAGES } from "@/messages/connectStatus";
import type { Lang } from "@/lib/types";
import { useState } from "react";

type Props = {
  groupId: string;
  actor: ConnectProfile;
  myRole: ConnectMember["role"];
  members: ConnectMember[];
  joinRequests: ConnectJoinRequest[];
  blockedUserIds: string[];
  lang: Lang;
  asyncRepository: AsyncCommunityConnectRepository;
  legacyRepository?: CommunityConnectRepository;
  cm: ConnectMessages;
  onRefresh: () => void;
};

export function GroupMembers({
  groupId,
  actor,
  myRole,
  members,
  joinRequests,
  blockedUserIds,
  lang,
  asyncRepository,
  cm,
  onRefresh,
}: Props) {
  const sm = CONNECT_STATUS_MESSAGES[lang];
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const isAdmin = myRole === "owner" || myRole === "admin";
  const isOwner = myRole === "owner";

  function roleLabel(role: ConnectMember["role"]) {
    if (role === "owner") return cm.roleOwner;
    if (role === "admin") return cm.roleAdmin;
    return cm.roleMember;
  }

  async function runAction(id: string, fn: () => Promise<{ ok: boolean; error?: string }>) {
    setBusyId(id);
    setErrorMsg("");
    const res = await fn();
    setBusyId(null);
    if (!res.ok) {
      setErrorMsg(res.error === "forbidden" ? sm.errorForbidden : sm.errorActionFailed);
      return;
    }
    onRefresh();
  }

  return (
    <div className="grid gap-4">
      {errorMsg && (
        <p role="alert" className="rounded-xl border border-[#c9564e] bg-[#fff5f5] p-3 text-sm font-semibold text-[#9b2c25]">
          {errorMsg}
        </p>
      )}
      {isAdmin && (
        <section className="rounded-2xl border border-line bg-white p-4" aria-label={cm.requestsTitle}>
          <h3 className="mb-2 text-base font-bold text-ink">{cm.requestsTitle}</h3>
          {joinRequests.length === 0 ? (
            <p className="text-sm text-muted">{cm.noRequests}</p>
          ) : (
            <ul className="grid gap-2">
              {joinRequests.map((req) => (
                <li
                  key={req.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3"
                >
                  <span className="font-semibold text-ink">{req.displayName}</span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      className="min-h-11 rounded-xl bg-green px-3 text-sm font-bold text-white disabled:opacity-50"
                      onClick={() => {
                        void runAction(req.id, () =>
                          asyncRepository.reviewJoinRequest(req.id, "approved", actor),
                        );
                      }}
                    >
                      {cm.approveBtn}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold text-ink disabled:opacity-50"
                      onClick={() => {
                        void runAction(req.id, () =>
                          asyncRepository.reviewJoinRequest(req.id, "rejected", actor),
                        );
                      }}
                    >
                      {cm.rejectBtn}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="rounded-2xl border border-line bg-white p-4" aria-label={cm.membersTitle}>
        <h3 className="mb-2 text-base font-bold text-ink">{cm.membersTitle}</h3>
        <ul className="grid gap-2">
          {members.map((m) => {
            const isSelf = m.userId === actor.id;
            const isBlocked = blockedUserIds.includes(m.userId);
            return (
              <li
                key={m.userId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-ink break-words">{m.displayName}</p>
                  <span className="inline-block rounded-full bg-[#eef5ec] px-2 py-0.5 text-xs font-bold text-green">
                    {roleLabel(m.role)}
                  </span>
                </div>
                {!isSelf && (
                  <div className="flex flex-wrap gap-2">
                    {isOwner && m.role !== "owner" && (
                      <button
                        type="button"
                        disabled={busyId === m.userId}
                        className="min-h-11 rounded-xl border border-line px-3 text-xs font-semibold text-ink disabled:opacity-50"
                        onClick={() => {
                          void runAction(m.userId, () =>
                            asyncRepository.setMemberRole(
                              groupId,
                              m.userId,
                              m.role === "admin" ? "member" : "admin",
                              actor,
                            ),
                          );
                        }}
                      >
                        {m.role === "admin" ? cm.removeAdminBtn : cm.makeAdminBtn}
                      </button>
                    )}
                    {isAdmin && m.role !== "owner" && (
                      <button
                        type="button"
                        disabled={busyId === m.userId}
                        className="min-h-11 rounded-xl border border-line px-3 text-xs font-semibold text-ink disabled:opacity-50"
                        onClick={() => {
                          void runAction(m.userId, () =>
                            asyncRepository.removeMember(groupId, m.userId, actor),
                          );
                        }}
                      >
                        {cm.removeMemberBtn}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyId === m.userId}
                      className="min-h-11 rounded-xl border border-line px-3 text-xs font-semibold text-ink disabled:opacity-50"
                      onClick={() => {
                        void runAction(m.userId, () =>
                          asyncRepository.toggleBlockUser(m.userId, actor),
                        );
                      }}
                    >
                      {isBlocked ? cm.unblockBtn : cm.blockBtn}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
