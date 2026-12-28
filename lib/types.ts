export type { Lang } from "./i18n/languages";
import type { Lang } from "./i18n/languages";

export const ACTIVITIES = ["walk", "yoga", "badminton", "table_tennis", "cycling", "other"] as const;
export type Activity = (typeof ACTIVITIES)[number];

/** All dates are "YYYY-MM-DD" in Indian time. */
export type Log = {
  activity: Activity;
  date: string;
  minutes?: number;
  at?: number;
  /** Optional estimated foreground steps from device motion sensor (walking only). */
  steps?: number;
  /** Optional average steps per active minute; omitted when sensor coverage was incomplete. */
  pace?: number;
};
export type Goal = { weekStart: string; days: number };

export type TimerState = {
  activity: Activity;
  date: string;
  started: number;
  elapsed: number;
  paused: boolean;
  /** Optional epoch ms when the 3-2-1-Go countdown finishes (excluded from active elapsed time). */
  countdownEndsAt?: number;
  /** Optional user-selected target duration in minutes (never auto-credited). */
  targetMinutes?: number;
  /** Optional foreground walking step-counting state adapted from Akash's lib/steps.ts. */
  walk?: { steps: number; seen: number; missed?: boolean };
};

export type State = {
  lang: Lang;
  name: string;
  /** Optional user-chosen name for their virtual plant (Mera Paudha). */
  plantName?: string;
  largeText?: boolean;
  timer?: TimerState;
  voiceGreeting?: boolean;
  /** Optional daily Move Ring goal in minutes (defaults to 10 per PRD §7.2). */
  dailyGoalMinutes?: number;
  /** Optional Home Move Ring visibility (defaults to false to preserve existing Home layout). */
  showHomeMoveRing?: boolean;
  /** Optional consent-based group leaderboard opt-in (defaults to false). */
  leaderboardOptIn?: boolean;
  activities: Activity[];
  goals: Goal[];
  logs: Log[];
};
