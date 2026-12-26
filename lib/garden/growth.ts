import { totalActiveDays } from "@/lib/dailyStreak";
import type { Log } from "@/lib/types";
import type { GardenProgress, PlantStageDefinition, PlantStageId } from "./types";

/**
 * Cumulative unique active days -> plant growth stages.
 * Missing a day pauses growth and never degrades or kills the plant.
 */
export const PLANT_STAGES: readonly PlantStageDefinition[] = [
  { id: "seed", minDays: 0, maxDays: 0, order: 0 },
  { id: "sprout", minDays: 1, maxDays: 2, order: 1 },
  { id: "seedling", minDays: 3, maxDays: 6, order: 2 },
  { id: "young_plant", minDays: 7, maxDays: 14, order: 3 },
  { id: "flowering", minDays: 15, maxDays: 29, order: 4 },
  { id: "young_tree", minDays: 30, maxDays: 59, order: 5 },
  { id: "fruit_tree", minDays: 60, maxDays: 99, order: 6 },
  { id: "mature_garden", minDays: 100, maxDays: null, order: 7 },
] as const;

export const DEV_PREVIEW_DAYS: readonly number[] = [0, 1, 3, 7, 15, 30, 60, 100] as const;

export function getStageForDays(days: number): PlantStageDefinition {
  const safeDays = Math.max(0, Math.floor(days));
  let matched = PLANT_STAGES[0];
  for (const stage of PLANT_STAGES) {
    if (safeDays >= stage.minDays) matched = stage;
  }
  return matched;
}

export function getGardenProgressFromDays(days: number): GardenProgress {
  const safeDays = Math.max(0, Math.floor(days));
  const stage = getStageForDays(safeDays);
  const nextIndex = stage.order + 1;
  const nextStage = nextIndex < PLANT_STAGES.length ? PLANT_STAGES[nextIndex] : null;
  const reachedStages = PLANT_STAGES.filter((s) => safeDays >= s.minDays);

  if (!nextStage) {
    return {
      totalActiveDays: safeDays,
      stage,
      nextStage: null,
      daysToNextStage: null,
      progressInStage: 100,
      reachedStages,
    };
  }

  const daysToNextStage = Math.max(0, nextStage.minDays - safeDays);
  const span = nextStage.minDays - stage.minDays;
  const completedInSpan = safeDays - stage.minDays;
  const progressInStage = span > 0 ? Math.min(100, Math.round((completedInSpan / span) * 100)) : 0;

  return {
    totalActiveDays: safeDays,
    stage,
    nextStage,
    daysToNextStage,
    progressInStage,
    reachedStages,
  };
}

/** Derives plant progress purely from valid IST activity logs up to today. */
export function getGardenProgress(logs: Log[], today: string): GardenProgress {
  return getGardenProgressFromDays(totalActiveDays(logs, today));
}

/** Returns the newly reached stage when cumulative active days cross a stage boundary. */
export function getNewlyReachedStage(prevDays: number, nextDays: number): PlantStageId | null {
  if (nextDays <= prevDays) return null;
  const prevStage = getStageForDays(prevDays);
  const nextStage = getStageForDays(nextDays);
  return nextStage.order > prevStage.order ? nextStage.id : null;
}
