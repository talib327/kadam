"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  AsyncMockConnectAdapter,
  type AsyncCommunityConnectRepository,
} from "./asyncConnectAdapter";
import { defaultMockConnectRepository } from "./mockConnectRepository";
import { SupabaseConnectRepository } from "./supabaseConnectRepository";

export type ResolvedConnectProvider =
  | {
      connectedRequested: true;
      configured: true;
      mode: "connected";
      repository: AsyncCommunityConnectRepository;
      client: SupabaseClient;
    }
  | {
      connectedRequested: true;
      configured: false;
      mode: "offline";
      repository: null;
      client: null;
    }
  | {
      connectedRequested: false;
      configured: boolean;
      mode: "demo";
      repository: AsyncCommunityConnectRepository;
      client: null;
    };

/**
 * Explicit opt-in gate for real connected community mode.
 * Connected mode stays OFF unless NEXT_PUBLIC_KADAM_CONNECT_MODE === "supabase".
 */
export function isConnectedModeRequested(
  env: Record<string, string | undefined> = {
    NEXT_PUBLIC_KADAM_CONNECT_MODE: process.env.NEXT_PUBLIC_KADAM_CONNECT_MODE,
  },
): boolean {
  return env.NEXT_PUBLIC_KADAM_CONNECT_MODE?.trim().toLowerCase() === "supabase";
}

/**
 * Resolves the active community repository.
 * - When connected mode is NOT requested: returns AsyncMockConnectAdapter (Local demo).
 * - When connected mode IS requested and configured: returns SupabaseConnectRepository.
 * - When connected mode IS requested but unconfigured/unavailable: returns mode "offline"
 *   with repository = null — NEVER silently falls back to local mock storage!
 */
export function resolveConnectProvider(options?: {
  env?: Record<string, string | undefined>;
  getBrowserClient?: () => SupabaseClient | null;
}): ResolvedConnectProvider {
  const connectedRequested = options?.env
    ? isConnectedModeRequested(options.env)
    : isConnectedModeRequested();

  const configured = options?.env
    ? isSupabaseConfigured(options.env)
    : isSupabaseConfigured();

  if (!connectedRequested) {
    return {
      connectedRequested: false,
      configured,
      mode: "demo",
      repository: new AsyncMockConnectAdapter(defaultMockConnectRepository),
      client: null,
    };
  }

  const client = options?.getBrowserClient
    ? options.getBrowserClient()
    : getSupabaseBrowserClient();

  if (!configured || !client) {
    return {
      connectedRequested: true,
      configured: false,
      mode: "offline",
      repository: null,
      client: null,
    };
  }

  return {
    connectedRequested: true,
    configured: true,
    mode: "connected",
    repository: new SupabaseConnectRepository(client),
    client,
  };
}
