export type Lang = "hi" | "kn" | "en";

export const ACTIVITIES = ["walk", "yoga", "badminton", "table_tennis", "cycling", "other"] as const;
export type Activity = (typeof ACTIVITIES)[number];

/** All dates are "YYYY-MM-DD" in Indian time. */
export type Log = { activity: Activity; date: string };
export type Goal = { weekStart: string; days: number };

export type State = {
  lang: Lang;
  name: string;
  /** Optional user-chosen name for their virtual plant (Mera Paudha). */
  plantName?: string;
  voiceGreeting?: boolean;
  activities: Activity[];
  goals: Goal[];
  logs: Log[];
};
