import { expect, it } from "vitest";
import { currentDailyStreak, activeDateSet } from "../../lib/dailyStreak";
import { todayInIndia } from "../../lib/streak";
import { weeklyRun } from "../../lib/movement";

const walk = (date: string) => ({ activity: "walk" as const, date });

it("changes the diary year exactly at Indian midnight", () => {
  expect(todayInIndia(new Date("2026-12-31T18:29:59.999Z"))).toBe("2026-12-31");
  expect(todayInIndia(new Date("2026-12-31T18:30:00Z"))).toBe("2027-01-01");
});

it("counts leap day once even with repeated logs", () => {
  const logs = ["2024-02-28", "2024-02-29", "2024-02-29", "2024-03-01"].map(walk);
  expect(currentDailyStreak(logs, "2024-03-02")).toBe(3);
});

it("ignores a non-leap February 29 in the active day count", () => {
  expect(activeDateSet([walk("2025-02-29")], "2026-03-01").size).toBe(0);
});

it("keeps weekly progress available with an invalid stored month", () => {
  const logs = [walk("2025-13-01"), walk("2026-03-01")];
  expect(weeklyRun(logs, "2026-03-01").current).toBe(1);
});
