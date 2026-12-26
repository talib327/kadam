/**
 * Tiny client-side coordinator so WelcomeSpeaker, Toolbar read-aloud,
 * Speak (mic + confirmation playback), and ExercisePlayer narration
 * never overlap or get captured by the microphone.
 */
type Entry = { owner: symbol; stop: () => void };

const entries = new Set<Entry>();

export function registerAudioStopper(owner: symbol, stop: () => void): () => void {
  const entry: Entry = { owner, stop };
  entries.add(entry);
  return () => {
    entries.delete(entry);
  };
}

export function stopAllAppAudio(exceptOwner?: symbol): void {
  for (const entry of entries) {
    if (exceptOwner && entry.owner === exceptOwner) continue;
    try {
      entry.stop();
    } catch {
      // Never let one stopper crash another audio control.
    }
  }
  if (typeof window !== "undefined") {
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // Ignore if speechSynthesis is unavailable.
    }
  }
}
