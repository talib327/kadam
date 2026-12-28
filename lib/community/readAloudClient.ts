import type { Lang } from "@/lib/types";

export type ReadAloudResult =
  | { ok: true; blob: Blob }
  | { ok: false; reason: "unavailable" | "rate_limited" | "forbidden" };

/**
 * Requests authorized Bulbul read-aloud for a single group message.
 * Keeps /api/speak strictly deterministic (no arbitrary text allowed there).
 * Never stores generated audio persistently.
 */
export async function requestMessageReadAloud(params: {
  groupId: string;
  messageId: string;
  mode: "translated" | "original";
  lang: Lang;
  signal: AbortSignal;
}): Promise<ReadAloudResult> {
  try {
    const res = await fetch("/api/community/read-aloud", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        groupId: params.groupId,
        messageId: params.messageId,
        mode: params.mode,
        lang: params.lang,
      }),
      cache: "no-store",
      signal: params.signal,
    });
    if (res.status === 429) return { ok: false, reason: "rate_limited" };
    if (res.status === 401 || res.status === 403) return { ok: false, reason: "forbidden" };
    if (!res.ok) return { ok: false, reason: "unavailable" };
    const blob = await res.blob();
    if (!blob.size) return { ok: false, reason: "unavailable" };
    return { ok: true, blob };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}
