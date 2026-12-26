import type { ReactNode } from "react";
import { currentWeekDays, dailyStats, type Milestone } from "@/lib/dailyStreak";
import type { Log } from "@/lib/types";
import type { Messages } from "@/messages";
import { Icon } from "./Icon";

export type StreakFeedback =
  | { kind: "today"; id: number }
  | { kind: "restored"; days: number; id: number }
  | { kind: "milestone"; days: Milestone; id: number }
  | null;

type Props = {
  logs: Log[];
  today: string;
  t: Messages;
  feedback: StreakFeedback;
  onOpenStats: () => void;
  plant?: ReactNode;
};

export function DailyStreak({ logs, today, t, feedback, onOpenStats, plant }: Props) {
  const stats = dailyStats(logs, today);
  const week = currentWeekDays(logs, today);
  const todayDone = week.some((d) => d.isToday && d.state === "done");

  let subtitle: string;
  if (stats.currentStreak === 0) subtitle = t.streakStart;
  else if (!todayDone) subtitle = t.streakPreserved;
  else subtitle = t.todayLogged;

  const isMilestone = feedback?.kind === "milestone" || (!feedback && todayDone && stats.milestone !== null);
  const activeMilestone = feedback?.kind === "milestone" ? feedback.days : todayDone ? stats.milestone : null;

  return (
    <section className="week streak-card" aria-labelledby="streak-heading">
      <div className="streak-header">
        <div>
          <h2 id="streak-heading">{t.currentStreakTitle}</h2>
          <p className="streak-count" role="status" aria-live="polite">
            {stats.currentStreak > 0 ? t.streakLabel(stats.currentStreak) : t.streakDays(0)}
          </p>
        </div>
        <div className="streak-header-aside">
          {activeMilestone && (
            <span className="milestone-badge" aria-hidden="true">
              <Icon name="star" size={28} />
              {activeMilestone}
            </span>
          )}
          {plant && <div className="streak-plant">{plant}</div>}
        </div>
      </div>

      {feedback?.kind === "milestone" ? (
        <p key={feedback.id} className="feedback milestone" role="status" aria-live="polite">
          <Icon name="star" size={24} />
          <span>{t.milestoneMessage(feedback.days)}</span>
        </p>
      ) : feedback?.kind === "restored" ? (
        <p key={feedback.id} className="feedback success" role="status" aria-live="polite">
          <Icon name="check" size={24} />
          <span>{t.yesterdayRestored(feedback.days)}</span>
        </p>
      ) : feedback?.kind === "today" ? (
        <p key={feedback.id} className="feedback success" role="status" aria-live="polite">
          <Icon name="check" size={24} />
          <span>{t.todayLogged}</span>
        </p>
      ) : isMilestone && activeMilestone ? (
        <p className="feedback milestone" role="status">
          <Icon name="star" size={24} />
          <span>{t.milestoneMessage(activeMilestone)}</span>
        </p>
      ) : (
        <p className="streak-message">{subtitle}</p>
      )}

      <p className="path-label">{t.weekPathTitle}</p>
      <ol className="path">
        {week.map((day, i) => {
          const stateText = t.dayState[day.state];
          const label =
            day.isToday && day.state === "done"
              ? `${t.weekdaysFull[i]}, ${t.today}, ${stateText}`
              : `${t.weekdaysFull[i]}, ${stateText}`;
          const cls = [
            `day-${day.state}`,
            day.isToday ? "is-today" : "",
          ]
            .filter(Boolean)
            .join(" ");

          return (
            <li key={day.date} className={cls} aria-current={day.isToday ? "date" : undefined}>
              <span className="sr-only">{label}</span>
              <span className="step" aria-hidden="true">
                {day.state === "done" && <Icon name="footprint" size={34} />}
                {day.state === "missed" && <span className="missed-mark">—</span>}
              </span>
              <span aria-hidden="true">{t.weekdays[i]}</span>
            </li>
          );
        })}
      </ol>

      <div className="streak-footer">
        <div className="path-legend" aria-hidden="true">
          <span className="legend-item">
            <Icon name="footprint" size={18} />
            {t.legendDone}
          </span>
          <span className="legend-item">
            <span className="missed-mark legend-missed">—</span>
            {t.legendMissed}
          </span>
        </div>
        <button type="button" className="quiet stats-btn" onClick={onOpenStats}>
          <Icon name="stats" size={22} />
          {t.statsOpen}
        </button>
      </div>
    </section>
  );
}
