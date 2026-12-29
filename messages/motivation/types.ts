export type MotivationCategory =
  | "goalAchieved"
  | "activityCompleted"
  | "firstTime"
  | "streak"
  | "returning"
  | "restDay"
  | "morning"
  | "noActivityToday";

export type MotivationMessages = Record<MotivationCategory, readonly [string, string, string, string]>;
