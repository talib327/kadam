"use client";

import { useEffect, useState } from "react";
import { getGardenProgress } from "@/lib/garden/growth";
import type { PlantStageId } from "@/lib/garden/types";
import type { Log } from "@/lib/types";
import type { Messages } from "@/messages";
import { Icon } from "@/components/Icon";
import { PlantArt, Icon as Glyph } from "../design/art";
import { link, copy } from "../design/ui";
import type { Lang } from "@/lib/types";
import { plantViewBox } from "./PlantGrowth";
import { WateringAnimation } from "./WateringAnimation";

export type PlantFeedback =
  | { kind: "watered"; id: number }
  | { kind: "stage"; stage: PlantStageId; id: number }
  | null;

type Props = {
  visit: () => void;
  lang: Lang;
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

export function VirtualPlant({
  logs, visit, lang,
  today,
  plantName,
  t,
  hasLoggedToday,
  hasPriorActivity,
  feedback,
}: Props) {
  const [wateringKey, setWateringKey] = useState(0);
  const [celebratingKey, setCelebratingKey] = useState(0);
  const [isWatering, setIsWatering] = useState(false);
  const [isCelebrating, setIsCelebrating] = useState(false);

  const g = t.garden;
  const progress = getGardenProgress(logs, today);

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
    <section data-plant-stage={progress.stage.id} className="plant-card relative isolate min-h-[182px] overflow-hidden rounded-[23px] border border-black/5 bg-[#edf3e3] p-5 sm:p-6" aria-labelledby="plant-name-heading">
      <div className="max-w-[67%]">
        <p className="plant-eyebrow mb-1 text-xs font-bold tracking-[.1em] text-muted uppercase">{stageName}</p>
        <h2 className="font-display text-2xl leading-tight font-semibold" id="plant-name-heading">{displayName}</h2>
        <p className="mt-1 text-sm text-muted">{copy(lang)("A little greener with every day you move.","आपकी हर गतिविधि से थोड़ा और हरा।","ನೀವು ಚಲಿಸುವ ಪ್ರತಿ ದಿನವೂ ಇನ್ನಷ್ಟು ಹಸಿರು.","প্রতিদিন নড়াচড়ায় আরও একটু সবুজ।")}</p>
        <button className={link+" after:absolute after:inset-0"} onClick={visit}>{copy(lang)("Visit my plant","मेरा पौधा देखें","ನನ್ನ ಗಿಡ ನೋಡಿ","আমার গাছ দেখুন")}<Glyph name="arrow" size={16}/></button>
      </div>
      <div className="garden-frame pointer-events-none absolute inset-y-0 -right-4 -z-10 w-[47%]">
        <div className={"garden-scene h-full "+(isWatering ? "is-watering " : "")+(isCelebrating ? "is-celebrating" : "")}><PlantArt stage={progress.stage.order}/></div>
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
    </section>
  );
}
