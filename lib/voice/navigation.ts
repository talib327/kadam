import type { Screen } from "@/components/BottomNav";

export const MAX_NAV_HISTORY = 10;

/**
 * Small, bounded internal navigation history stack for Kadam Saathi.
 * - Ignores duplicate consecutive destinations so repeated Back commands never ping-pong.
 * - Never leaves Kadam (falls back to "today" when history is empty).
 */
export function pushNavHistory(
  history: readonly Screen[],
  current: Screen,
  next: Screen,
): Screen[] {
  if (current === next) return [...history];
  const last = history.at(-1);
  if (last === current) return [...history];
  const updated = [...history, current];
  return updated.length > MAX_NAV_HISTORY ? updated.slice(updated.length - MAX_NAV_HISTORY) : updated;
}

export function popNavHistory(
  history: readonly Screen[],
  current: Screen,
): { target: Screen; history: Screen[] } {
  const nextHistory = [...history];
  while (nextHistory.length > 0) {
    const candidate = nextHistory.pop()!;
    if (candidate !== current) {
      return { target: candidate, history: nextHistory };
    }
  }
  return { target: "today", history: [] };
}
