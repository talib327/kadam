import type { PlantStageId } from "@/lib/garden/types";
import { plantViewBox } from "./PlantGrowth";

type Props = { stage: PlantStageId; children: React.ReactNode; watering?: boolean; celebrating?: boolean };

/** A compact, undecorated stage for the plant artwork. */
export function GardenScene({ stage, children, watering = false, celebrating = false }: Props) {
  return (
    <div className={[
      "garden-scene",
      watering ? "is-watering" : "",
      celebrating ? "is-celebrating" : "",
    ].filter(Boolean).join(" ")} aria-hidden="true">
      <svg className="garden-svg" viewBox={plantViewBox(stage)} role="presentation">
        {children}
        {celebrating && (
          <g className="celebration-burst" fill="#88a878">
            <circle cx="135" cy="160" r="2" />
            <circle cx="225" cy="150" r="2" />
          </g>
        )}
      </svg>
    </div>
  );
}
