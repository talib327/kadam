"use client";

import { useEffect, useState } from "react";
import { DEV_PREVIEW_DAYS, getGardenProgress, getGardenProgressFromDays } from "@/lib/garden/growth";
import type { PlantStageId } from "@/lib/garden/types";
import type { Log } from "@/lib/types";
import type { Messages } from "@/messages";
import { Icon } from "@/components/Icon";
import { GardenScene } from "./GardenScene";
import { PlantGrowth, plantViewBox } from "./PlantGrowth";
import { WateringAnimation } from "./WateringAnimation";

export type PlantFeedback =
  | { kind: "watered"; id: number }
  | { kind: "stage"; stage: PlantStageId; id: number }
  | null;

type Props = {
  logs: Log[];
  today: string;
  plantName?: string;
  t: Messages;
  hasLoggedToday: boolean;
  hasPriorActivity: boolean;
  feedback: PlantFeedback;
};

const WATER_ANIMATION_MS = 2200;
const CELEBRATE_ANIMATION_MS = 2600;
const IS_DEV = process.env.NODE_ENV !== "production";

export function VirtualPlant({
  logs,
  today,
  plantName,
  t,
  hasLoggedToday,
  hasPriorActivity,
  feedback,
}: Props) {
  const [showPreview, setShowPreview] = useState(false);
  useEffect(() => { setShowPreview(IS_DEV && new URLSearchParams(window.location.search).get("plantPreview") === "1"); }, []);
  const [previewDays, setPreviewDays] = useState<number | null>(null);
  const [wateringKey, setWateringKey] = useState(0);
  const [celebratingKey, setCelebratingKey] = useState(0);
  const [isWatering, setIsWatering] = useState(false);
  const [isCelebrating, setIsCelebrating] = useState(false);

  const g = t.garden;
  const progress =
    IS_DEV && previewDays !== null
      ? getGardenProgressFromDays(previewDays)
      : getGardenProgress(logs, today);

  const isTree =
    progress.stage.id === "young_tree" ||
    progress.stage.id === "fruit_tree" ||
    progress.stage.id === "mature_garden";

  // Trigger non-blocking watering & celebration animations when real feedback fires.
  useEffect(() => {
    if (!feedback) return;
    setWateringKey((k) => k + 1);
    setIsWatering(true);
    const waterTimer = window.setTimeout(() => setIsWatering(false), WATER_ANIMATION_MS);

    let celebrateTimer: number | undefined;
    if (feedback.kind === "stage") {
      setCelebratingKey((k) => k + 1);
      setIsCelebrating(true);
      celebrateTimer = window.setTimeout(() => setIsCelebrating(false), CELEBRATE_ANIMATION_MS);
    }

    return () => {
      window.clearTimeout(waterTimer);
      if (celebrateTimer) window.clearTimeout(celebrateTimer);
    };
  }, [feedback]);

  function replayWater() {
    setWateringKey((k) => k + 1);
    setIsWatering(true);
    window.setTimeout(() => setIsWatering(false), WATER_ANIMATION_MS);
  }

  function replayCelebrate() {
    setCelebratingKey((k) => k + 1);
    setIsCelebrating(true);
    window.setTimeout(() => setIsCelebrating(false), CELEBRATE_ANIMATION_MS);
  }

  const displayName = plantName?.trim() || g.defaultPlantName;
  const stageName = g.stages[progress.stage.id];

  let message: string;
  if (feedback?.kind === "stage") {
    message = g.stageReached(g.stages[feedback.stage]);
  } else if (feedback?.kind === "watered" || hasLoggedToday) {
    message = g.wateredToday;
  } else if (progress.totalActiveDays === 0) {
    message = g.seedWelcome;
  } else if (!progress.nextStage) {
    message = g.matureMessage;
  } else if (hasPriorActivity) {
    message = g.waitingForYou;
  } else {
    message = g.growingWell;
  }

  return (
    <section className="plant-card" aria-labelledby="plant-name-heading">
      <div className="plant-heading sr-only"><span className="plant-eyebrow">{stageName}</span><h2 id="plant-name-heading">{displayName}</h2></div>
      <div className="garden-frame">
        <GardenScene stage={progress.stage.id} watering={isWatering} celebrating={isCelebrating}>
          <PlantGrowth stage={progress.stage.id} />
        </GardenScene>
        <WateringAnimation key={wateringKey} active={isWatering} isTree={isTree} viewBox={plantViewBox(progress.stage.id)} />
      </div>

      <div className="plant-info sr-only">

        <p
          key={celebratingKey}
          className={feedback?.kind === "stage" || isCelebrating ? "feedback milestone plant-msg" : "plant-msg"}
          role="status"
          aria-live="polite"
        >
          {(feedback?.kind === "stage" || isCelebrating) && <Icon name="star" size={22} />}
          {feedback?.kind === "watered" && <Icon name="check" size={22} />}
          <span>{message}</span>
        </p>

        <p className="plant-days">{g.activeDaysCount(progress.totalActiveDays)}</p>
      </div>

      {showPreview && (
        <details className="dev-voice dev-garden">
          <summary>{g.devPreviewSummary}</summary>
          <p className="dev-voice-note">{g.devPreviewHint}</p>
          <div className="chip-row">
            <button
              type="button"
              className="chip"
              aria-pressed={previewDays === null}
              onClick={() => setPreviewDays(null)}
            >
              {t.today}
            </button>
            {DEV_PREVIEW_DAYS.map((d) => (
              <button
                key={d}
                type="button"
                className="chip"
                aria-pressed={previewDays === d}
                onClick={() => setPreviewDays(d)}
              >
                {d}
              </button>
            ))}
          </div>
          <div className="chip-row dev-garden-actions">
            <button type="button" className="chip" onClick={replayWater}>
              {g.devReplayWater}
            </button>
            <button type="button" className="chip" onClick={replayCelebrate}>
              {g.devReplayCelebrate}
            </button>
          </div>
        </details>
      )}
    </section>
  );
}
