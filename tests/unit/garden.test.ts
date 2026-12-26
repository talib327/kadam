import { describe, expect, it } from "vitest";
import {
  DEV_PREVIEW_DAYS,
  getGardenProgress,
  getGardenProgressFromDays,
  getNewlyReachedStage,
  getStageForDays,
  PLANT_STAGES,
} from "@/lib/garden/growth";
import { addDays, addLog, removeLog } from "@/lib/streak";
import type { Log } from "@/lib/types";

const range = (start: string, count: number): Log[] =>
  Array.from({ length: count }, (_, i) => ({ activity: "walk", date: addDays(start, i) }));

describe("plant growth stages", () => {
  it("maps every day threshold accurately across all 8 stages", () => {
    expect(getStageForDays(0).id).toBe("seed");
    expect(getStageForDays(1).id).toBe("sprout");
    expect(getStageForDays(2).id).toBe("sprout");
    expect(getStageForDays(3).id).toBe("seedling");
    expect(getStageForDays(6).id).toBe("seedling");
    expect(getStageForDays(7).id).toBe("young_plant");
    expect(getStageForDays(14).id).toBe("young_plant");
    expect(getStageForDays(15).id).toBe("flowering");
    expect(getStageForDays(29).id).toBe("flowering");
    expect(getStageForDays(30).id).toBe("young_tree");
    expect(getStageForDays(59).id).toBe("young_tree");
    expect(getStageForDays(60).id).toBe("fruit_tree");
    expect(getStageForDays(99).id).toBe("fruit_tree");
    expect(getStageForDays(100).id).toBe("mature_garden");
    expect(getStageForDays(250).id).toBe("mature_garden");
    expect(PLANT_STAGES).toHaveLength(8);
    expect(DEV_PREVIEW_DAYS).toEqual([0, 1, 3, 7, 15, 30, 60, 100]);
  });

  it("computes daysToNextStage, progress percentage, and reachedStages", () => {
    const atSeed = getGardenProgressFromDays(0);
    expect(atSeed.nextStage?.id).toBe("sprout");
    expect(atSeed.daysToNextStage).toBe(1);
    expect(atSeed.reachedStages.map((s) => s.id)).toEqual(["seed"]);

    const atSeedling = getGardenProgressFromDays(5);
    expect(atSeedling.stage.id).toBe("seedling");
    expect(atSeedling.nextStage?.id).toBe("young_plant");
    expect(atSeedling.daysToNextStage).toBe(2);
    expect(atSeedling.progressInStage).toBe(50);
    expect(atSeedling.reachedStages.map((s) => s.id)).toEqual(["seed", "sprout", "seedling"]);

    const atMature = getGardenProgressFromDays(120);
    expect(atMature.stage.id).toBe("mature_garden");
    expect(atMature.nextStage).toBeNull();
    expect(atMature.daysToNextStage).toBeNull();
    expect(atMature.progressInStage).toBe(100);
    expect(atMature.reachedStages).toHaveLength(8);
  });

  it("detects newly crossed stages only when advancing upward", () => {
    expect(getNewlyReachedStage(0, 1)).toBe("sprout");
    expect(getNewlyReachedStage(1, 2)).toBeNull();
    expect(getNewlyReachedStage(2, 3)).toBe("seedling");
    expect(getNewlyReachedStage(14, 15)).toBe("flowering");
    expect(getNewlyReachedStage(99, 100)).toBe("mature_garden");
    expect(getNewlyReachedStage(3, 2)).toBeNull();
    expect(getNewlyReachedStage(5, 5)).toBeNull();
  });
});

describe("cumulative growth rules with activity logs", () => {
  const today = "2026-12-25";

  it("counts multiple activities on the same date as a single growth day", () => {
    let logs = addLog([], "walk", today, today);
    logs = addLog(logs, "yoga", today, today);
    logs = addLog(logs, "cycling", today, today);
    expect(getGardenProgress(logs, today).totalActiveDays).toBe(1);
    expect(getGardenProgress(logs, today).stage.id).toBe("sprout");
  });

  it("never degrades or kills the plant when days are missed", () => {
    const logs: Log[] = [
      ...range("2026-10-01", 10),
      ...range("2026-11-15", 5),
      // Missed all of December so far — plant stays at 15 days (flowering)!
    ];
    const progress = getGardenProgress(logs, today);
    expect(progress.totalActiveDays).toBe(15);
    expect(progress.stage.id).toBe("flowering");
  });

  it("handles yesterday logging and undo accurately", () => {
    const base = range("2026-12-22", 2); // Dec 22, Dec 23
    expect(getGardenProgress(base, today).stage.id).toBe("sprout");

    const withYesterday = addLog(base, "yoga", "2026-12-24", today);
    expect(getGardenProgress(withYesterday, today).totalActiveDays).toBe(3);
    expect(getGardenProgress(withYesterday, today).stage.id).toBe("seedling");

    const undone = removeLog(withYesterday, "yoga", "2026-12-24");
    expect(getGardenProgress(undone, today).totalActiveDays).toBe(2);
    expect(getGardenProgress(undone, today).stage.id).toBe("sprout");
  });

  it("ignores future dates", () => {
    const logs: Log[] = [
      { activity: "walk", date: "2026-12-25" },
      { activity: "walk", date: "2026-12-26" },
      { activity: "walk", date: "2027-01-10" },
    ];
    const progress = getGardenProgress(logs, today);
    expect(progress.totalActiveDays).toBe(1);
    expect(progress.stage.id).toBe("sprout");
  });
});
