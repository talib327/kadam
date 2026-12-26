import type { GreetingId } from "./welcome";

const clips = new Map<GreetingId, Promise<Blob>>();

async function load(id: GreetingId) {
  const url = "/api/welcome?id=" + id;
  let cache: Cache | undefined;
  try {
    cache = await caches.open("kadam-welcome-v1");
    const hit = await cache.match(url);
    if (hit?.ok && hit.headers.get("Content-Type") === "audio/wav") return await hit.blob();
  } catch {
    // Storage may be disabled. The in-memory cache still works.
  }
  const response = await fetch(url, { method: "POST" });
  if (!response.ok || response.headers.get("Content-Type") !== "audio/wav") {
    throw new Error("Greeting unavailable");
  }
  const blob = await response.blob();
  if (cache) await cache.put(url, new Response(blob)).catch(() => {});
  return blob;
}

export function welcomeAudio(id: GreetingId) {
  let clip = clips.get(id);
  if (!clip) {
    clip = load(id).catch((error) => {
      clips.delete(id);
      throw error;
    });
    clips.set(id, clip);
  }
  return clip;
}
