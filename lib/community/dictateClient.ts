import type { Lang } from "@/lib/types";

export type DictateDraftResult =
  | { ok: true; draftText: string; provider: "dictate" | "saaras_fallback" | "mock"; degraded?: boolean }
  | { ok: false; reason: "unavailable" | "rate_limited" | "invalid" | "network" };

/**
 * Calls POST /api/community/dictate to turn a short spoken clip into an EDITABLE draft.
 * Never auto-sends messages and never stores audio persistently.
 */
export async function requestDictateDraft(params: {
  audio: Blob;
  lang: Lang;
  groupId: string;
  signal: AbortSignal;
}): Promise<DictateDraftResult> {
  try {
    const form = new FormData();
    form.append("audio", params.audio, "draft.webm");
    form.append("lang", params.lang);
    form.append("groupId", params.groupId);
    const res = await fetch("/api/community/dictate", {
      method: "POST",
      body: form,
      signal: params.signal,
    });
    if (res.status === 429) return { ok: false, reason: "rate_limited" };
    if (res.status === 503) return { ok: false, reason: "unavailable" };
    if (!res.ok) return { ok: false, reason: "invalid" };
    const data = (await res.json()) as {
      text?: unknown;
      provider?: unknown;
      degraded?: unknown;
    };
    if (typeof data.text !== "string") return { ok: false, reason: "invalid" };
    const provider =
      data.provider === "dictate" || data.provider === "saaras_fallback" ? data.provider : "mock";
    return {
      ok: true,
      draftText: data.text.trim(),
      provider,
      degraded: Boolean(data.degraded),
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return { ok: false, reason: "network" };
    }
    return { ok: false, reason: "unavailable" };
  }
}
