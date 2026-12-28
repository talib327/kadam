import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isConnectedModeRequested, resolveConnectProvider } from "@/lib/community/connectProvider";
import { SupabaseConnectRepository } from "@/lib/community/supabaseConnectRepository";
import { SUPPORTED_LANGS } from "@/lib/i18n/languages";
import { CONNECT_STATUS_MESSAGES } from "@/messages/connectStatus";

describe("Batch 5 frontend integration — connectProvider mode resolution", () => {
  it("defaults cleanly to Local demo when connected mode is not requested", () => {
    expect(isConnectedModeRequested({})).toBe(false);
    expect(isConnectedModeRequested({ NEXT_PUBLIC_KADAM_CONNECT_MODE: "demo" })).toBe(false);

    const provider = resolveConnectProvider({
      env: {},
      getBrowserClient: () => null,
    });
    expect(provider.connectedRequested).toBe(false);
    expect(provider.mode).toBe("demo");
    expect(provider.repository?.isLocalDemo).toBe(true);
    expect(provider.client).toBeNull();
  });

  it("never falls back to mock storage when connected mode is requested without config", () => {
    const provider = resolveConnectProvider({
      env: { NEXT_PUBLIC_KADAM_CONNECT_MODE: "supabase" },
      getBrowserClient: () => null,
    });
    expect(provider.connectedRequested).toBe(true);
    expect(provider.configured).toBe(false);
    expect(provider.mode).toBe("offline");
    expect(provider.repository).toBeNull();
    expect(provider.client).toBeNull();
  });

  it("instantiates SupabaseConnectRepository when explicitly requested and configured", () => {
    const fakeClient = {} as SupabaseClient;
    const provider = resolveConnectProvider({
      env: {
        NEXT_PUBLIC_KADAM_CONNECT_MODE: "supabase",
        NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fake",
      },
      getBrowserClient: () => fakeClient,
    });
    expect(provider.connectedRequested).toBe(true);
    expect(provider.configured).toBe(true);
    expect(provider.mode).toBe("connected");
    expect(provider.repository).toBeInstanceOf(SupabaseConnectRepository);
    expect(provider.repository?.isLocalDemo).toBe(false);
    expect(provider.repository?.supportsCrossDeviceSync).toBe(true);
    expect(provider.client).toBe(fakeClient);
  });

  it("removes hardcoded defaultMockConnectRepository from app/page.tsx voice handlers", () => {
    const pageSrc = fs.readFileSync(path.resolve(process.cwd(), "app/page.tsx"), "utf8");
    expect(pageSrc).not.toContain("defaultMockConnectRepository");
    expect(pageSrc).toContain("resolveConnectProvider");
    expect(pageSrc).toContain("connectGroupsRef");
  });
});

describe("Batch 5 frontend integration — 11-language status messages", () => {
  it("defines every CONNECT_STATUS_MESSAGES key with non-empty text across all 11 languages", () => {
    const keys = Object.keys(CONNECT_STATUS_MESSAGES.en) as Array<keyof typeof CONNECT_STATUS_MESSAGES.en>;
    expect(SUPPORTED_LANGS).toHaveLength(11);
    for (const lang of SUPPORTED_LANGS) {
      for (const key of keys) {
        expect(CONNECT_STATUS_MESSAGES[lang][key]?.trim().length, `${lang}.${key}`).toBeGreaterThan(0);
      }
    }
  });
});
