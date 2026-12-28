import { POSTER_MAX_BYTES } from "./posterTypes";
import type { RawPosterExtraction } from "./posterTypes";

export type PosterExtractApiResult =
  | { ok: true; extraction: RawPosterExtraction }
  | { ok: false; reason: "unavailable" | "invalid" | "too_large" | "network" };

/**
 * Calls POST /api/community/poster-extract ONLY when explicitly requested by user tap.
 * Never persists uploaded bytes or extracted details.
 */
export async function requestPosterExtraction(params: {
  file: File;
  lang: string;
  signal: AbortSignal;
}): Promise<PosterExtractApiResult> {
  if (params.file.size > POSTER_MAX_BYTES) {
    return { ok: false, reason: "too_large" };
  }
  try {
    const form = new FormData();
    form.append("file", params.file);
    form.append("lang", params.lang);
    const res = await fetch("/api/community/poster-extract", {
      method: "POST",
      body: form,
      signal: params.signal,
    });
    if (res.status === 413) return { ok: false, reason: "too_large" };
    if (res.status === 503) return { ok: false, reason: "unavailable" };
    if (!res.ok) return { ok: false, reason: "invalid" };
    const data = (await res.json()) as { extraction?: RawPosterExtraction };
    if (!data?.extraction || typeof data.extraction !== "object") {
      return { ok: false, reason: "invalid" };
    }
    return { ok: true, extraction: data.extraction };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return { ok: false, reason: "network" };
    }
    return { ok: false, reason: "unavailable" };
  }
}
