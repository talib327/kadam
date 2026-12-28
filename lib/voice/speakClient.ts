import { confirmationKey, type NavigationAckRequest, type SpeakPayload } from "./confirmation";

const inFlight = new Map<string, Promise<Blob>>();
// In-memory session cache for fixed, non-personal navigation acknowledgement clips only.
const ackCache = new Map<string, Blob>();

async function requestWav(payload: SpeakPayload, signal?: AbortSignal): Promise<Blob> {
  const response = await fetch("/api/speak", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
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
}

/**
 * Fetches structured confirmation audio from POST /api/speak.
 * - Deduplicates identical in-flight requests.
 * - Never persists personalized confirmation audio in localStorage, Cache Storage or IndexedDB.
 * - Caller owns the returned Blob and any temporary object URL for the active session only.
 */
export function fetchConfirmationAudio(
  request: SpeakPayload,
  signal?: AbortSignal,
): Promise<Blob> {
  const key = confirmationKey(request);
  const existing = inFlight.get(key);
  if (existing) return existing;

  const task = requestWav(request, signal).finally(() => {
    inFlight.delete(key);
  });

  inFlight.set(key, task);
  return task;
}

/**
 * Fetches (and caches in memory for this session) a fixed navigation acknowledgement clip.
 * Never persists audio to disk/localStorage/Cache Storage and deduplicates concurrent requests.
 */
export function fetchNavigationAckAudio(
  request: NavigationAckRequest,
  signal?: AbortSignal,
): Promise<Blob> {
  const key = confirmationKey(request);
  const cached = ackCache.get(key);
  if (cached) return Promise.resolve(cached);

  const existing = inFlight.get(key);
  if (existing) return existing;

  const task = requestWav(request, signal)
    .then((blob) => {
      ackCache.set(key, blob);
      return blob;
    })
    .finally(() => {
      inFlight.delete(key);
    });

  inFlight.set(key, task);
  return task;
}

/** Test helper to confirm no stale in-flight promises linger. */
export function pendingSpeakCount(): number {
  return inFlight.size;
}

/** Test helper to reset the in-memory navigation ack cache between tests. */
export function clearNavigationAckCache(): void {
  ackCache.clear();
}
