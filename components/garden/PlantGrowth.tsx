import type { PlantStageId } from "@/lib/garden/types";
import artwork from "@/lib/garden/plantArtwork.json";

// Only the artwork changes. Stage thresholds and cumulative activity rules live in growth.ts.
const heights: Record<PlantStageId, number> = {
  seed: 85, sprout: 100, seedling: 120, young_plant: 140,
  flowering: 160, young_tree: 180, fruit_tree: 195, mature_garden: 212,
};

// Centre each growth stage in a square viewport for the circular artwork frame.
export function plantViewBox(stage: PlantStageId): string {
  const height = heights[stage];
  const side = Math.max(160, height + 44);
  return `${180 - side / 2} ${214 - height / 2 - side / 2} ${side} ${side}`;
}

/** Generated transparent artwork, aligned to the same ground at every growth stage. */
export function PlantGrowth({ stage }: { stage: PlantStageId }) {
  const art = artwork[stage];
  const [left, top, width, height] = art.bounds;
  const displayHeight = heights[stage];
  const displayWidth = displayHeight * width / height;

  return (
    <g data-plant-stage={stage}>
      <g className="living-tree painted-plant">
        <svg
          x={180 - displayWidth / 2}
          y={214 - displayHeight}
          width={displayWidth}
          height={displayHeight}
          viewBox={`${left} ${top} ${width} ${height}`}
          overflow="visible"
        >
          <image
            href={"file" in art ? art.file : `/plants/painted-v1/${stage}.webp`}
            width={art.width}
            height={art.height}
            preserveAspectRatio="xMidYMid meet"
          />
        </svg>
      </g>
    </g>
  );
}
