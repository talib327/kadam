import { useId } from "react";
import type { PlantStageId } from "@/lib/garden/types";
import { plantViewBox } from "./PlantGrowth";

function Leaf({ x, y, tilt }: { x: number; y: number; tilt: number }) {
  return <path className="leaf" transform={`translate(${x} ${y}) rotate(${tilt})`}
    d="M0 0 C-13 -6 -11 -27 0 -31 C11 -27 13 -6 0 0Z" />;
}

function Blossom({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {[0, 72, 144, 216, 288].map(a => (
        <circle key={a} cy="-4" r="3.6" fill="#ffb765" transform={`rotate(${a})`} />
      ))}
      <circle r="3" fill="#ffdf80" />
    </g>
  );
}

// Keep the same coordinates as the watering overlay while drawing on a 100-unit canvas.
export function TodayPlant({ stage }: { stage: PlantStageId }) {
  const id = useId();
  const [x, y, side] = plantViewBox(stage).split(" ").map(Number);
  const sapling = stage === "young_plant" || stage === "flowering";
  const full = stage === "fruit_tree" || stage === "mature_garden";
  const stem = stage === "sprout" || stage === "seedling";
  return (
    <g data-plant-stage={stage} className="today-plant"
      transform={`translate(${x} ${y}) scale(${side / 100})`}>
      <defs>
        <linearGradient id={id} x2="0.4" y2="1">
          <stop stopColor="#cee97e" />
          <stop offset="1" stopColor="#91be60" />
        </linearGradient>
      </defs>
      <ellipse cx="50" cy="89" rx="34" ry="8" fill="#efdeb2" />
      <ellipse cx="50" cy="86" rx="32" ry="7" fill="#dce9ac" />
      <g fill={`url(#${id})`}>
        <path d="M32 89Q23 90 24 83Q30 82 32 89Q32 82 39 81Q39 89 32 89M72 87Q64 87 65 80Q71 81 72 87Q73 81 79 82Q79 88 72 87" />
        {stage === "seed" ? (
          <ellipse cx="50" cy="82" rx="9" ry="5" fill="#d6a872" transform="rotate(-24 50 82)" />
        ) : stem ? (
          <>
            <path d={stage === "sprout" ? "M47 86L49 56H52L54 86Z" : "M47 86Q46 50 60 23Q51 57 53 86Z"} fill="#9dc45f" />
            {stage === "sprout" ? (
              <><Leaf x={50} y={59} tilt={-51} /><Leaf x={50} y={59} tilt={51} /></>
            ) : (
              <>
                <Leaf x={50} y={66} tilt={-73} /><Leaf x={51} y={54} tilt={57} />
                <Leaf x={53} y={42} tilt={-46} /><Leaf x={56} y={30} tilt={39} />
              </>
            )}
          </>
        ) : (
          <>
            <path fill="#d8a672" d="M43 86Q51 61 23 48Q36 49 47 59L48 22H52L54 50Q65 39 78 39Q51 51 57 86Z" />
            {sapling ? (
              <>
                <Leaf x={32} y={53} tilt={-66} /><Leaf x={49} y={44} tilt={-51} />
                <Leaf x={50} y={30} tilt={-7} /><Leaf x={52} y={38} tilt={46} />
                <Leaf x={69} y={43} tilt={73} /><Leaf x={53} y={60} tilt={72} />
                {stage === "flowering" && <Blossom x={49} y={38} />}
              </>
            ) : (
              <>
                {full && <ellipse cx="50" cy="36" rx="40" ry="28" />}
                <circle cx="50" cy="24" r={full ? 23 : 18} />
                <circle cx="25" cy="46" r={full ? 23 : 16} />
                <circle cx="76" cy="40" r={full ? 22 : 16} />
                {stage === "fruit_tree" && <g fill="#f8d078">
                  <circle cx="24" cy="45" r="4" /><circle cx="52" cy="23" r="4" /><circle cx="77" cy="42" r="4" />
                </g>}
                {stage === "mature_garden" && <>
                  <Blossom x={23} y={32} /><Blossom x={50} y={15} /><Blossom x={76} y={29} />
                  <Blossom x={20} y={53} /><Blossom x={47} y={42} /><Blossom x={76} y={49} />
                </>}
              </>
            )}
          </>
        )}
      </g>
    </g>
  );
}
