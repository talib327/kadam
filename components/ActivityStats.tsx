"use client";

import { dailyStats } from "@/lib/dailyStreak";
import { getGardenProgress } from "@/lib/garden/growth";
import type { Log } from "@/lib/types";
import type { Messages } from "@/messages";
import { GardenScene } from "./garden/GardenScene";
import { PlantGrowth } from "./garden/PlantGrowth";
import { PlantMilestones } from "./garden/PlantMilestones";
import { Heading } from "./Heading";
import { Icon } from "./Icon";

type Props = {
  logs: Log[];
  today: string;
  plantName?: string;
  t: Messages;
  onClose?: () => void;
  showBack?: boolean;
};

export function ActivityStats({ logs, today, plantName, t, onClose, showBack = true }: Props) {
  const stats = dailyStats(logs, today);
  const garden = getGardenProgress(logs, today);
  const g = t.garden;
  const displayName = plantName?.trim() || g.defaultPlantName;

  const items = [
    { label: t.statCurrentStreak, value: stats.currentStreak, milestone: stats.milestone },
    { label: t.statBestStreak, value: stats.longestStreak, milestone: null },
    { label: t.statTotalDays, value: stats.totalDays, milestone: null },
    { label: t.statMonthDays, value: stats.monthDays, milestone: null },
  ];

  return (
    <main className="screen has-nav">
      {showBack && onClose && (
        <button type="button" className="quiet" onClick={onClose}>
          {t.back}
        </button>
      )}
      <Heading>{t.statsTitle}</Heading>

      <section className="plant-summary-card" aria-labelledby="progress-plant-title">
        <div className="plant-summary-art">
          <GardenScene stage={garden.stage.id}>
            <PlantGrowth stage={garden.stage.id} />
          </GardenScene>
        </div>
        <div className="plant-summary-body">
          <p className="plant-summary-label">{g.stageLabel}</p>
          <h2 id="progress-plant-title">{displayName}</h2>
          <p className="stage-pill">{g.stages[garden.stage.id]}</p>
          {garden.nextStage && garden.daysToNextStage !== null ? (
            <p className="plant-summary-next">
              {g.nextStageIn(garden.daysToNextStage, g.stages[garden.nextStage.id])}
            </p>
          ) : (
            <p className="plant-summary-next">{g.matureMessage}</p>
          )}
        </div>
      </section>

      <dl className="stats-grid">
        {items.map((item) => (
          <div key={item.label} className="stat-card">
            <dt>{item.label}</dt>
            <dd className="stat-value">
              {item.milestone && (
                <span className="stat-star" aria-hidden="true">
                  <Icon name="star" size={24} />
                </span>
              )}
              {t.streakDays(item.value)}
            </dd>
          </div>
        ))}
      </dl>

      {stats.milestone && (
        <p className="feedback milestone" role="status">
          <Icon name="star" size={24} />
          <span>{t.milestoneMessage(stats.milestone)}</span>
        </p>
      )}

      <PlantMilestones totalActiveDays={garden.totalActiveDays} t={t} />

      <p className="note">{t.statsHint}</p>

      {showBack && onClose && (
        <button type="button" className="primary bottom" onClick={onClose}>
          {t.save}
        </button>
      )}
    </main>
  );
}
