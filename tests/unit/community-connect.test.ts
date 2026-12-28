import { describe, expect, it, vi } from "vitest";
import { SupabaseConnectRepositoryStub } from "@/lib/community/connectRepository";
import { MockConnectRepository } from "@/lib/community/mockConnectRepository";
import type { ConnectProfile } from "@/lib/community/connectTypes";
import {
  getSarvamDictateLocale,
  getSarvamSttLocale,
  getSarvamTranslateLocale,
  getSarvamTtsLocale,
} from "@/lib/i18n/capabilities";
import { SUPPORTED_LANGS } from "@/lib/i18n/languages";
import { CONNECT_MESSAGES } from "@/messages/connect";
import { POST as dictatePost } from "@/app/api/community/dictate/route";
import { POST as translatePost } from "@/app/api/community/translate/route";
import { POST as readAloudPost } from "@/app/api/community/read-aloud/route";

const owner: ConnectProfile = { id: "u-owner", displayName: "Meena", preferredLang: "hi", isDemo: true };
const member: ConnectProfile = { id: "u-member", displayName: "Ravi", preferredLang: "kn", isDemo: true };
const outsider: ConnectProfile = { id: "u-outsider", displayName: "Sita", preferredLang: "bn", isDemo: true };

describe("Kadam Connect — MockConnectRepository lifecycle & authorization", () => {
  it("enforces create, join request, approve/reject, private access, roles, and removal", () => {
    const repo = new MockConnectRepository({ storageKey: "test.connect.1", disableBroadcast: true });

    const created = repo.createGroup(
      { name: "Evening Walk", description: "Park gate", activity: "walk", locality: "Gandhi Nagar", preferredLang: "hi" },
      owner,
    );
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const gid = created.data.id;

    // Outsider cannot read messages or members.
    expect(repo.listMessages(gid, outsider)).toEqual({ ok: false, error: "forbidden" });
    expect(repo.listMembers(gid, outsider)).toEqual({ ok: false, error: "forbidden" });
    expect(repo.sendMessage(gid, "Hello", "bn", outsider)).toEqual({ ok: false, error: "forbidden" });

    // Member requests join; pending member still cannot read messages.
    const req = repo.requestJoin(gid, member);
    expect(req.ok).toBe(true);
    if (!req.ok) return;
    expect(repo.listMessages(gid, member)).toEqual({ ok: false, error: "forbidden" });

    // Non-admin cannot approve requests.
    expect(repo.reviewJoinRequest(req.data.id, "approved", outsider)).toEqual({ ok: false, error: "forbidden" });

    // Owner approves member -> member can read & send.
    const approved = repo.reviewJoinRequest(req.data.id, "approved", owner);
    expect(approved.ok).toBe(true);
    expect(repo.listMembers(gid, member).ok).toBe(true);

    // Non-owner cannot promote roles.
    expect(repo.setMemberRole(gid, member.id, "admin", member)).toEqual({ ok: false, error: "forbidden" });

    // Owner cannot be removed or leave directly.
    expect(repo.removeMember(gid, owner.id, member)).toEqual({ ok: false, error: "forbidden" });
    expect(repo.leaveGroup(gid, owner)).toEqual({ ok: false, error: "cannot_remove_owner" });

    // Send message with idempotent clientMsgId & retry failed message.
    const failed = repo.sendMessage(gid, "Namaste!", "hi", owner, { clientMsgId: "c1", simulateFailure: true });
    expect(failed.ok && failed.data.deliveryState).toBe("failed");
    const retried = repo.sendMessage(gid, "Namaste!", "hi", owner, { clientMsgId: "c1" });
    expect(retried.ok && retried.data.deliveryState).toBe("sent");
    const dup = repo.sendMessage(gid, "Namaste!", "hi", owner, { clientMsgId: "c1" });
    expect(dup.ok && retried.ok && dup.data.id === retried.data.id).toBe(true);
    const list = repo.listMessages(gid, member);
    expect(list.ok && list.data.messages.length).toBe(1);

    // Soft-delete immediately clears cached translations.
    if (!retried.ok) return;
    repo.saveTranslation(
      gid,
      retried.data.id,
      { messageId: retried.data.id, targetLang: "kn", translatedText: "ನಮಸ್ಕಾರ!", providerModel: "mock", isPivot: false, createdAt: new Date().toISOString() },
      member,
    );
    const deleted = repo.deleteMessage(gid, retried.data.id, owner);
    expect(deleted.ok && Boolean(deleted.data.deletedAt)).toBe(true);
    expect(deleted.ok && Object.keys(deleted.data.translations).length).toBe(0);

    // Reporting, blocking, muting.
    expect(repo.reportMessage(gid, retried.data.id, "Inappropriate", member).ok).toBe(true);
    expect(repo.toggleMuteGroup(gid)).toContain(gid);
    expect(repo.toggleBlockUser(owner.id)).toContain(owner.id);
    const afterBlock = repo.listMessages(gid, member);
    expect(afterBlock.ok && afterBlock.data.messages.length).toBe(0);

    // Removing member revokes access immediately.
    expect(repo.removeMember(gid, member.id, owner).ok).toBe(true);
    expect(repo.listMessages(gid, member)).toEqual({ ok: false, error: "forbidden" });
    expect(repo.sendMessage(gid, "Still here?", "kn", member)).toEqual({ ok: false, error: "forbidden" });
  });

  it("supports bounded pagination and strict chronological ordering", () => {
    const repo = new MockConnectRepository({ storageKey: "test.connect.page", disableBroadcast: true });
    const g = repo.createGroup({ name: "Yoga", activity: "yoga", locality: "Shanti Puram", preferredLang: "en" }, owner);
    expect(g.ok).toBe(true);
    if (!g.ok) return;
    for (let i = 1; i <= 5; i++) {
      repo.sendMessage(g.data.id, `Msg ${i}`, "en", owner, { clientMsgId: `m-${i}` });
    }
    const page = repo.listMessages(g.data.id, owner, { limit: 2 });
    expect(page.ok).toBe(true);
    if (!page.ok) return;
    expect(page.data.hasMore).toBe(true);
    expect(page.data.messages.map((m) => m.originalText)).toEqual(["Msg 4", "Msg 5"]);
  });

  it("emits realtime subscribe events on send/delete", () => {
    const repo = new MockConnectRepository({ storageKey: "test.connect.rt", disableBroadcast: true });
    const seen: string[] = [];
    const unsub = repo.subscribe((e) => seen.push(e.type));
    const g = repo.createGroup({ name: "Walk", activity: "walk", locality: "Area", preferredLang: "en" }, owner);
    if (!g.ok) return;
    const msg = repo.sendMessage(g.data.id, "Hi", "en", owner);
    if (msg.ok) repo.deleteMessage(g.data.id, msg.data.id, owner);
    unsub();
    expect(seen).toEqual(["snapshot_updated", "message_added", "message_deleted"]);
  });

  it("keeps SupabaseConnectRepositoryStub strictly fail-closed", () => {
    const stub = new SupabaseConnectRepositoryStub();
    expect(stub.supportsCrossDeviceSync).toBe(false);
    expect(stub.listGroups()).toEqual([]);
    expect(stub.listMessages("g1", owner)).toEqual({ ok: false, error: "backend_unavailable" });
    expect(stub.sendMessage("g1", "Hi", "en", owner)).toEqual({ ok: false, error: "backend_unavailable" });
  });
});

describe("Odia provider-specific locale mapping & all 11 Connect dictionaries", () => {
  it("distinguishes or-IN for Dictate from od-IN for REST STT/TTS/Translate", () => {
    expect(getSarvamDictateLocale("or")).toBe("or-IN");
    expect(getSarvamSttLocale("or")).toBe("od-IN");
    expect(getSarvamTtsLocale("or")).toBe("od-IN");
    expect(getSarvamTranslateLocale("or")).toBe("od-IN");
  });

  it("provides complete non-empty Connect strings for all 11 languages", () => {
    for (const lang of SUPPORTED_LANGS) {
      const m = CONNECT_MESSAGES[lang];
      expect(m.sectionTitle.trim().length).toBeGreaterThan(0);
      expect(m.tabOverview.trim().length).toBeGreaterThan(0);
      expect(m.tabDiscussion.trim().length).toBeGreaterThan(0);
      expect(m.tabMembers.trim().length).toBeGreaterThan(0);
      expect(m.newMessagesBtn(2).length).toBeGreaterThan(0);
      expect(m.voiceTypeBtn.trim().length).toBeGreaterThan(0);
      expect(m.readAloudBtn.trim().length).toBeGreaterThan(0);
    }
  });
});

describe("Community API routes fail closed (503) by default", () => {
  it("returns 503 for dictate, translate, and read-aloud without auth & flags", async () => {
    vi.stubEnv("SARVAM_API_DISABLED", "true");
    vi.stubEnv("SARVAM_DICTATE_ENABLED", "false");
    vi.stubEnv("SARVAM_COMMUNITY_TRANSLATE_ENABLED", "false");
    vi.stubEnv("SARVAM_READ_ALOUD_ENABLED", "false");
    try {
      const req = new Request("http://127.0.0.1/api/community/test", { method: "POST" });
      expect((await dictatePost(req)).status).toBe(503);
      expect((await translatePost(req)).status).toBe(503);
      expect((await readAloudPost(req)).status).toBe(503);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
