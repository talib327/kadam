import { expect, it } from "vitest";
import { elapsed, finishTimer, minutesOn, removeLatest, weeklyRun } from "../../lib/movement";
import type { State } from "../../lib/types";

const timer = { activity: "walk" as const, date: "2026-12-25", started: 1000, elapsed: 0, paused: false };
const state: State = {
  timer,
  lang: "en",
  name: "Test",
  activities: ["walk"],
  goals: [],
  logs: [{ activity: "walk", date: timer.date }],
};

it("counts elapsed time, excludes pauses, and caps forgotten timers on the original date", () => {
  expect(elapsed({ ...timer, paused: true, elapsed: 1234 }, 90000)).toBe(1234);
  expect(finishTimer(state, 1100).logs?.[1].minutes).toBe(1);
  expect(finishTimer(state, 86400000).logs?.[1]).toMatchObject({ date: timer.date, minutes: 180 });
  expect(finishTimer({ ...state, timer: undefined }, 86400000)).toEqual({});
});
it("adds up repeated activities without inventing minutes for legacy entries", () => {
  const logs = finishTimer(state, 121000).logs!;
  expect(minutesOn(logs, timer.date)).toBe(2);
  expect(removeLatest(logs, "walk", timer.date)).toEqual(state.logs);
});

it("preserves the weekly run across rest days and resets only after an incomplete week closes", () => {
  const logs = [21, 22, 24, 25].map((d) => ({ activity: "walk" as const, date: "2026-12-" + d }));
  expect(weeklyRun(logs, "2026-12-31")).toEqual({ current: 4, best: 4, needed: 4 });
  expect(weeklyRun(logs, "2027-01-04")).toEqual({ current: 0, best: 4, needed: 0 });
  expect(weeklyRun(logs.slice(-1), "2026-12-28").current).toBe(1);
});
