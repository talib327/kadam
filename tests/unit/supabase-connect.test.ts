import { afterEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AsyncMockConnectAdapter } from "@/lib/community/asyncConnectAdapter";
import { MockConnectRepository } from "@/lib/community/mockConnectRepository";
import { consumeCommunityQuota, requireCommunityMember } from "@/lib/community/routeAuth";
import { SupabaseConnectRepository } from "@/lib/community/supabaseConnectRepository";
import {
  ensureAnonymousSession,
  resetAuthInFlightForTests,
  syncCommunityProfile,
} from "@/lib/supabase/auth";
import { getSupabasePublicConfig, getSupabaseServiceConfig, isSupabaseConfigured } from "@/lib/supabase/env";

const GROUP_ID = "11111111-1111-4111-8111-111111111111";
const MSG_ID = "22222222-2222-4222-8222-222222222222";
const USER_ID = "33333333-3333-4333-8333-333333333333";

function makeQueryChain(result: { data?: unknown; error?: unknown }) {
  const chain: Record<string, unknown> = {};
  for (const method of ["select", "insert", "upsert", "update", "delete", "eq", "in", "lt", "order", "limit"]) {
    chain[method] = vi.fn(() => chain);
  }
  chain.single = vi.fn(async () => result);
  chain.maybeSingle = vi.fn(async () => result);
  // Make chain awaitable directly for queries without .single()
  chain.then = (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);
  return chain;
}

describe("Batch 5 — Supabase environment configuration", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("stays disabled when unconfigured and accepts publishable or legacy anon keys", () => {
    expect(isSupabaseConfigured({})).toBe(false);
    expect(getSupabasePublicConfig({ NEXT_PUBLIC_SUPABASE_URL: "not-a-url", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "pub" })).toBeNull();
    expect(
      getSupabasePublicConfig({
        NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fake",
      }),
    ).toEqual({
      url: "https://example.supabase.co",
      publishableKey: "sb_publishable_fake",
    });
    expect(
      getSupabasePublicConfig({
        NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "legacy_anon_fake",
      }),
    ).toEqual({
      url: "https://example.supabase.co",
      publishableKey: "legacy_anon_fake",
    });
  });

  it("blocks server-only service key access in browser environments", () => {
    vi.stubGlobal("window", {});
    expect(() =>
      getSupabaseServiceConfig({
        NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
        SUPABASE_SECRET_KEY: "sb_secret_fake",
      }),
    ).toThrow(/browser/i);
  });
});

describe("Batch 5 — Anonymous Auth lifecycle & minimal profile sync", () => {
  afterEach(() => {
    resetAuthInFlightForTests();
  });

  it("restores existing user without calling signInAnonymously()", async () => {
    const signInAnonymously = vi.fn();
    const client = {
      auth: {
        getUser: vi.fn(async () => ({ data: { user: { id: USER_ID, is_anonymous: true } }, error: null })),
        signInAnonymously,
      },
    } as unknown as SupabaseClient;

    const res = await ensureAnonymousSession(client);
    expect(res).toEqual({ ok: true, userId: USER_ID, isAnonymous: true, created: false });
    expect(signInAnonymously).not.toHaveBeenCalled();
  });

  it("deduplicates concurrent sign-ins to prevent duplicate anonymous accounts", async () => {
    const signInAnonymously = vi.fn(
      () =>
        new Promise((resolve) =>
          setTimeout(() => resolve({ data: { user: { id: USER_ID, is_anonymous: true } }, error: null }), 15),
        ),
    );
    const client = {
      auth: {
        getUser: vi.fn(async () => ({ data: { user: null }, error: null })),
        signInAnonymously,
      },
    } as unknown as SupabaseClient;

    const [a, b] = await Promise.all([ensureAnonymousSession(client), ensureAnonymousSession(client)]);
    expect(a).toEqual({ ok: true, userId: USER_ID, isAnonymous: true, created: true });
    expect(b).toEqual({ ok: true, userId: USER_ID, isAnonymous: true, created: true });
    expect(signInAnonymously).toHaveBeenCalledTimes(1);
  });

  it("maps rate-limited and failed anonymous sign-ins cleanly", async () => {
    const rateLimited = {
      auth: {
        getUser: vi.fn(async () => ({ data: { user: null }, error: null })),
        signInAnonymously: vi.fn(async () => ({ data: { user: null }, error: { status: 429, message: "Rate limit" } })),
      },
    } as unknown as SupabaseClient;
    expect(await ensureAnonymousSession(rateLimited)).toEqual({ ok: false, error: "rate_limited" });

    const offline = {
      auth: {
        getUser: vi.fn(async () => {
          throw new Error("offline");
        }),
      },
    } as unknown as SupabaseClient;
    expect(await ensureAnonymousSession(offline)).toEqual({ ok: false, error: "network_error" });
  });

  it("syncs only display_name and preferred_lang (never diary logs or health data)", async () => {
    let capturedPayload: Record<string, unknown> | undefined;
    const client = {
      from: vi.fn(() => ({
        upsert: vi.fn(async (payload: Record<string, unknown>) => {
          capturedPayload = payload;
          return { error: null };
        }),
      })),
    } as unknown as SupabaseClient;

    const res = await syncCommunityProfile(client, { userId: USER_ID, displayName: "Mira", preferredLang: "hi" });
    expect(res).toEqual({ ok: true });
    expect(Object.keys(capturedPayload ?? {}).sort()).toEqual(["display_name", "id", "preferred_lang", "updated_at"]);
  });
});

describe("Batch 5 — AsyncMockConnectAdapter vs SupabaseConnectRepository", () => {
  const actor = { id: USER_ID, displayName: "Mira", preferredLang: "en" as const, isDemo: false };

  it("clearly distinguishes local demo mode from connected Supabase mode", async () => {
    const demo = new AsyncMockConnectAdapter(new MockConnectRepository({ storageKey: "test.b5.demo", disableBroadcast: true }));
    expect(demo.mode).toBe("demo");
    expect(demo.isLocalDemo).toBe(true);
    expect(demo.supportsCrossDeviceSync).toBe(false);
    expect((await demo.listGroups()).ok).toBe(true);

    const fakeClient = {} as SupabaseClient;
    const real = new SupabaseConnectRepository(fakeClient);
    expect(real.mode).toBe("connected");
    expect(real.isLocalDemo).toBe(false);
    expect(real.supportsCrossDeviceSync).toBe(true);
  });

  it("never falls back to demo storage on forbidden, unauthorized, or network errors", async () => {
    const forbiddenClient = {
      from: vi.fn(() => makeQueryChain({ error: { code: "42501", message: "row-level security policy" } })),
    } as unknown as SupabaseClient;
    const repo = new SupabaseConnectRepository(forbiddenClient);
    expect(await repo.sendMessage(GROUP_ID, "Hello", "en", actor)).toEqual({ ok: false, error: "forbidden" });

    const offlineClient = {
      from: vi.fn(() => {
        throw new Error("Failed to fetch");
      }),
    } as unknown as SupabaseClient;
    const offlineRepo = new SupabaseConnectRepository(offlineClient);
    expect(await offlineRepo.listGroups()).toEqual({ ok: false, error: "network_error" });
  });

  it("paginates messages chronologically, scrubs deleted text, and preserves idempotent clientMsgId", async () => {
    const msgRow1 = {
      id: "m1",
      client_msg_id: "c1",
      group_id: GROUP_ID,
      sender_id: USER_ID,
      original_text: "Namaste",
      source_lang: "en",
      deleted_at: null,
      created_at: "2026-12-28T05:00:00.000Z",
    };
    const msgRow2 = {
      id: "m2",
      client_msg_id: "c2",
      group_id: GROUP_ID,
      sender_id: USER_ID,
      original_text: "[deleted]",
      source_lang: "en",
      deleted_at: "2026-12-28T05:05:00.000Z",
      created_at: "2026-12-28T05:01:00.000Z",
    };

    const client = {
      from: vi.fn((table: string) => {
        if (table === "group_messages") {
          return makeQueryChain({ data: [msgRow2, msgRow1], error: null });
        }
        return makeQueryChain({ data: [], error: null });
      }),
      rpc: vi.fn(async () => ({ data: [{ user_id: USER_ID, display_name: "Mira" }], error: null })),
    } as unknown as SupabaseClient;

    const repo = new SupabaseConnectRepository(client);
    const res = await repo.listMessages(GROUP_ID, actor, { limit: 10 });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.hasMore).toBe(false);
      expect(res.data.messages.map((m) => m.id)).toEqual(["m1", "m2"]);
      expect(res.data.messages[0].originalText).toBe("Namaste");
      // Deleted message body must never be exposed in client model.
      expect(res.data.messages[1].originalText).toBe("");
      expect(res.data.messages[1].translations).toEqual({});
    }
  });

  it("handles opt-in leaderboard writes labeled as prototype self-reported", async () => {
    const client = {
      from: vi.fn(() =>
        makeQueryChain({
          data: {
            group_id: GROUP_ID,
            user_id: USER_ID,
            display_name: "Mira",
            streak_days: 7,
            opted_in: true,
            updated_at: "2026-12-28T05:00:00.000Z",
          },
          error: null,
        }),
      ),
    } as unknown as SupabaseClient;

    const repo = new SupabaseConnectRepository(client);
    const res = await repo.setLeaderboardOptIn(GROUP_ID, actor, { optedIn: true, streakDays: 7 });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.isPrototypeSelfReported).toBe(true);
      expect(res.data.streakDays).toBe(7);
      expect(res.data.optedIn).toBe(true);
    }
  });

  it("delivers Realtime inserts/deletes, notifies reconnect, and cleans up channels", () => {
    const handlers: Record<string, (payload: { new: Record<string, unknown> }) => void> = {};
    let statusCb: ((s: string) => void) | undefined;
    const removeChannel = vi.fn(async () => "ok");
    const channelObj = {
      on: vi.fn((_type: string, filter: { event: string; table: string }, cb: (p: { new: Record<string, unknown> }) => void) => {
        handlers[`${filter.table}:${filter.event}`] = cb;
        return channelObj;
      }),
      subscribe: vi.fn((cb: (s: string) => void) => {
        statusCb = cb;
        return channelObj;
      }),
    };
    const client = {
      channel: vi.fn(() => channelObj),
      removeChannel,
    } as unknown as SupabaseClient;

    const repo = new SupabaseConnectRepository(client);
    const events: string[] = [];
    const onReconnect = vi.fn();
    const unsub = repo.subscribeGroup(GROUP_ID, (ev) => events.push(ev.type), onReconnect);

    handlers["group_messages:INSERT"]?.({
      new: { id: MSG_ID, client_msg_id: "c1", group_id: GROUP_ID, sender_id: USER_ID, original_text: "Hi", source_lang: "en", created_at: "2026-12-28T05:00:00Z" },
    });
    handlers["group_messages:UPDATE"]?.({
      new: { id: MSG_ID, deleted_at: "2026-12-28T05:05:00Z" },
    });
    statusCb?.("SUBSCRIBED");
    expect(onReconnect).not.toHaveBeenCalled();
    statusCb?.("SUBSCRIBED");
    expect(onReconnect).toHaveBeenCalledTimes(1);

    expect(events).toEqual(["message_added", "message_deleted"]);
    unsub();
    expect(removeChannel).toHaveBeenCalledTimes(1);
  });
});

describe("Batch 5 — Community route auth & atomic quota guards", () => {
  const req = (headers?: Record<string, string>) =>
    new Request("http://127.0.0.1/api/community/translate", { method: "POST", headers });

  it("rejects cross-origin, invalid UUID, unconfigured client, unauthenticated, and non-members", async () => {
    expect((await requireCommunityMember(req({ "sec-fetch-site": "cross-site" }), GROUP_ID)).ok).toBe(false);
    expect((await requireCommunityMember(req(), "not-a-uuid")).ok).toBe(false);

    const unconfigured = await requireCommunityMember(req(), GROUP_ID, { getClient: async () => null });
    expect(!unconfigured.ok && unconfigured.response.status).toBe(503);

    const unauth = await requireCommunityMember(req(), GROUP_ID, {
      getClient: async () =>
        ({ auth: { getUser: async () => ({ data: { user: null }, error: null }) } }) as unknown as SupabaseClient,
    });
    expect(!unauth.ok && unauth.response.status).toBe(401);

    const outsider = await requireCommunityMember(req(), GROUP_ID, {
      getClient: async () =>
        ({
          auth: { getUser: async () => ({ data: { user: { id: USER_ID } }, error: null }) },
          rpc: async () => ({ data: false, error: null }),
        }) as unknown as SupabaseClient,
    });
    expect(!outsider.ok && outsider.response.status).toBe(403);

    const member = await requireCommunityMember(req(), GROUP_ID, {
      getClient: async () =>
        ({
          auth: { getUser: async () => ({ data: { user: { id: USER_ID } }, error: null }) },
          rpc: async () => ({ data: true, error: null }),
        }) as unknown as SupabaseClient,
    });
    expect(member.ok).toBe(true);
  });

  it("enforces atomic quota RPC and fails closed without service client", async () => {
    expect(await consumeCommunityQuota(USER_ID, "translate", 20, { getServiceClient: () => null })).toEqual({
      ok: false,
      status: 503,
    });
    expect(
      await consumeCommunityQuota(USER_ID, "translate", 20, {
        getServiceClient: () => ({ rpc: async () => ({ data: true, error: null }) }) as unknown as SupabaseClient,
      }),
    ).toEqual({ ok: true });
    expect(
      await consumeCommunityQuota(USER_ID, "translate", 20, {
        getServiceClient: () => ({ rpc: async () => ({ data: false, error: null }) }) as unknown as SupabaseClient,
      }),
    ).toEqual({ ok: false, status: 429 });
  });
});
