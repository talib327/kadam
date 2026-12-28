export type LeaderboardEntry = {
  userId: string;
  displayName: string;
  streak: number;
  optedIn: boolean;
  isMe?: boolean;
  isDemo?: boolean;
};

export type RankedMember = LeaderboardEntry & {
  /** Equal streaks share a place (e.g. 1, 2, 2, 4). Zero-streak members remain unranked! */
  place?: number;
};

/**
 * Consent-based, tie-aware group leaderboard adapted from Akash's lib/community.ts rank().
 * - Excludes members who have NOT opted in.
 * - Leaves zero-streak members unranked so nobody is ever shown "last".
 * - Never exposes private activity logs or health details.
 */
export function rankOptedInMembers(entries: readonly LeaderboardEntry[]): RankedMember[] {
  const consented = entries.filter((e) => e.optedIn);
  const sorted = [...consented].sort(
    (a, b) => b.streak - a.streak || a.displayName.localeCompare(b.displayName),
  );
  return sorted.map((entry) => ({
    ...entry,
    ...(entry.streak > 0
      ? { place: 1 + sorted.filter((other) => other.streak > entry.streak).length }
      : {}),
  }));
}

export const DEMO_LEADERBOARD_ENTRIES: readonly LeaderboardEntry[] = [
  { userId: "demo-ramesh", displayName: "Ramesh (Demo)", streak: 12, optedIn: true, isDemo: true },
  { userId: "demo-lakshmi", displayName: "Lakshmi (Demo)", streak: 9, optedIn: true, isDemo: true },
  { userId: "demo-anita", displayName: "Anita (Demo)", streak: 9, optedIn: true, isDemo: true },
  { userId: "demo-suresh", displayName: "Suresh (Demo)", streak: 0, optedIn: true, isDemo: true },
];
