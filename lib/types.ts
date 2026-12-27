export type { Lang } from "./i18n/languages";
import type { Lang } from "./i18n/languages";

export const ACTIVITIES = ["walk", "yoga", "badminton", "table_tennis", "cycling", "other"] as const;
export type Activity = (typeof ACTIVITIES)[number];

/** All dates are "YYYY-MM-DD" in Indian time. */
export type Log = { activity: Activity; date: string; minutes?: number; at?: number };
export type Goal = { weekStart: string; days: number };

export type State = {
  lang: Lang;
  name: string;
  /** Optional user-chosen name for their virtual plant (Mera Paudha). */
  plantName?: string;
  largeText?: boolean;
  timer?: { activity: Activity; date: string; started: number; elapsed: number; paused: boolean };
  voiceGreeting?: boolean;
  activities: Activity[];
  goals: Goal[];
  logs: Log[];
};
