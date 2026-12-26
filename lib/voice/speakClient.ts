import { confirmationKey, type SpeakRequest } from "./confirmation";

const inFlight = new Map<string, Promise<Blob>>();

/**
 * Fetches structured confirmation audio from POST /api/speak.
 * - Deduplicates identical in-flight requests.
 * - Never persists personalized confirmation audio in localStorage, Cache Storage or IndexedDB.
 * - Caller owns the returned Blob and any temporary object URL for the active session only.
 */
export function fetchConfirmationAudio(
  request: SpeakRequest,
  signal?: AbortSignal,
): Promise<Blob> {
  const key = confirmationKey(request);
  const existing = inFlight.get(key);
  if (existing) return existing;

  const task = (async () => {
    const response = await fetch("/api/speak", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      cache: "no-store",
      signal,
    });
    if (!response.ok) {
      throw new Error(`Speak unavailable (${response.status})`);
    }
    const contentType = response.headers.get("Content-Type") ?? "";
    if (!contentType.toLowerCase().startsWith("audio/wav")) {
      throw new Error("Invalid audio content type");
    }
    const blob = await response.blob();
    if (blob.size <= 44) {
      throw new Error("Empty audio clip");
    }
    return blob;
  })().finally(() => {
    inFlight.delete(key);
  });

  inFlight.set(key, task);
  return task;
}

/** Test helper to confirm no stale in-flight promises linger. */
export function pendingSpeakCount(): number {
  return inFlight.size;
}
