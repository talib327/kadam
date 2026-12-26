import type { Lang } from "./types";

export type GreetingId = `${Lang}-${"morning" | "afternoon" | "evening"}`;

export function greetingId(lang: Lang, date = new Date()): GreetingId {
  const hour = date.getHours();
  return `${lang}-${hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"}`;
}
