import { PLANT_STAGES } from "@/lib/garden/growth";
import type { Messages } from "@/messages";
import { Icon } from "@/components/Icon";

type Props = {
  totalActiveDays: number;
  t: Messages;
};

/** Displays all 8 cumulative plant growth milestones in the Progress section. */
export function PlantMilestones({ totalActiveDays, t }: Props) {
  const g = t.garden;

  return (
    <section className="milestones-card" aria-labelledby="plant-milestones-title">
      <h2 id="plant-milestones-title">{g.milestonesTitle}</h2>
      <ol className="milestone-list">
        {PLANT_STAGES.map((stage) => {
          const reached = totalActiveDays >= stage.minDays;
          const rangeLabel =
            stage.maxDays === null
              ? `${stage.minDays}+`
              : stage.minDays === stage.maxDays
                ? `${stage.minDays}`
                : `${stage.minDays}–${stage.maxDays}`;
          return (
            <li key={stage.id} className={reached ? "milestone-item reached" : "milestone-item"}>
              <span className="milestone-dot" aria-hidden="true">
                {reached ? <Icon name="check" size={18} /> : stage.order + 1}
              </span>
              <span className="milestone-text">
                <strong>{g.stages[stage.id]}</strong>
                <span className="milestone-days">{g.activeDaysCount(stage.minDays)} ({rangeLabel})</span>
              </span>
              <span className="milestone-status">
                {reached ? g.milestoneReached : g.milestoneUpcoming}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
