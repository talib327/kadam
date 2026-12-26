/**
 * Reload- and lock-safe pausable timer (TAD §4 & §5.6).
 * Stores start time + paused time rather than relying only on setInterval ticks.
 */
export type PersistedGuideTimer = {
  guideId: string;
  startedAtMs: number;
  pausedAtMs: number | null;
  accumulatedPausedMs: number;
  lineIndex: number;
};

export const GUIDE_TIMER_STORAGE_KEY = "kadam.learn.timer.v1";
export const MAX_GUIDE_MINUTES = 180; // PRD §7.2: forgotten timer caps at 3 hours

export function startGuideTimer(guideId: string, nowMs = Date.now()): PersistedGuideTimer {
  return {
    guideId,
    startedAtMs: nowMs,
    pausedAtMs: null,
    accumulatedPausedMs: 0,
    lineIndex: 0,
  };
}

export function pauseGuideTimer(timer: PersistedGuideTimer, nowMs = Date.now()): PersistedGuideTimer {
  if (timer.pausedAtMs !== null) return timer;
  return { ...timer, pausedAtMs: nowMs };
}

export function resumeGuideTimer(timer: PersistedGuideTimer, nowMs = Date.now()): PersistedGuideTimer {
  if (timer.pausedAtMs === null) return timer;
  const pausedDelta = Math.max(0, nowMs - timer.pausedAtMs);
  return {
    ...timer,
    pausedAtMs: null,
    accumulatedPausedMs: timer.accumulatedPausedMs + pausedDelta,
  };
}

export function setGuideTimerLine(timer: PersistedGuideTimer, lineIndex: number): PersistedGuideTimer {
  return { ...timer, lineIndex: Math.max(0, lineIndex) };
}

export function getElapsedMs(timer: PersistedGuideTimer, nowMs = Date.now()): number {
  const effectiveNow = timer.pausedAtMs ?? nowMs;
  return Math.max(0, effectiveNow - timer.startedAtMs - timer.accumulatedPausedMs);
}

export function getElapsedSeconds(timer: PersistedGuideTimer, nowMs = Date.now()): number {
  return Math.floor(getElapsedMs(timer, nowMs) / 1000);
}

/** Converts elapsed ms to logged minutes: at least 1 min, at most 3 hours (PRD §7.2). */
export function getCappedMinutes(timer: PersistedGuideTimer, nowMs = Date.now()): number {
  const rawMinutes = Math.ceil(getElapsedMs(timer, nowMs) / 60000);
  return Math.min(MAX_GUIDE_MINUTES, Math.max(1, rawMinutes));
}

export function saveGuideTimer(timer: PersistedGuideTimer): void {
  if (typeof window === "undefined" || typeof window.localStorage === "undefined") return;
  try {
    window.localStorage.setItem(GUIDE_TIMER_STORAGE_KEY, JSON.stringify(timer));
  } catch {
    // Ignore storage quota/private mode errors so playback still works.
  }
}

export function loadGuideTimer(guideId: string): PersistedGuideTimer | null {
  if (typeof window === "undefined" || typeof window.localStorage === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(GUIDE_TIMER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedGuideTimer;
    if (
      parsed &&
      parsed.guideId === guideId &&
      typeof parsed.startedAtMs === "number" &&
      typeof parsed.accumulatedPausedMs === "number" &&
      typeof parsed.lineIndex === "number"
    ) {
      return parsed;
    }
  } catch {
    // Ignore malformed persisted timer.
  }
  return null;
}

export function clearGuideTimer(): void {
  if (typeof window === "undefined" || typeof window.localStorage === "undefined") return;
  try {
    window.localStorage.removeItem(GUIDE_TIMER_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors.
  }
}
