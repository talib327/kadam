export type PlantStageId =
  | "seed"
  | "sprout"
  | "seedling"
  | "young_plant"
  | "flowering"
  | "young_tree"
  | "fruit_tree"
  | "mature_garden";

export type PlantStageDefinition = {
  id: PlantStageId;
  minDays: number;
  maxDays: number | null;
  order: number;
};

export type GardenProgress = {
  totalActiveDays: number;
  stage: PlantStageDefinition;
  nextStage: PlantStageDefinition | null;
  daysToNextStage: number | null;
  /** Percentage progress (0..100) within the current growth stage. */
  progressInStage: number;
  reachedStages: PlantStageDefinition[];
};
