import type { ReactNode } from "react";
import { currentWeekDays, dailyStats, type Milestone } from "@/lib/dailyStreak";
import { weeklyRun } from "@/lib/movement";
import { rooted } from "@/messages/rooted";
import type { Lang, Log } from "@/lib/types";
import type { Messages } from "@/messages";
import { ChevronDown } from "lucide-react";
import { Footprint } from "./Footprint";
import { Icon } from "./Icon";

export type StreakFeedback =
  | { kind: "today"; id: number }
  | { kind: "restored"; days: number; id: number }
  | { kind: "milestone"; days: Milestone; id: number }
  | null;

type Props = {
  lang: Lang;
  logs: Log[];
  today: string;
  t: Messages;
  feedback: StreakFeedback;
  plant?: ReactNode;
};

export function DailyStreak({ lang, logs, today, t, feedback, plant }: Props) {
  const stats = dailyStats(logs, today);
  const run = weeklyRun(logs, today);
  const week = currentWeekDays(logs, today);
  const todayDone = week.some((d) => d.isToday && d.state === "done");

  let subtitle: string;
  if (stats.currentStreak === 0) subtitle = t.streakStart;
  else if (!todayDone) subtitle = t.streakPreserved;
  else subtitle = t.todayLogged;

  const isMilestone =
    feedback?.kind === "milestone" || (!feedback && todayDone && stats.milestone !== null);
  const activeMilestone =
    feedback?.kind === "milestone" ? feedback.days : todayDone ? stats.milestone : null;

  return (
    <section className="streak-card today-week" aria-labelledby="streak-heading">
      <div className="week-overview">
        <div className="streak-plant">{plant}</div>
        <h2 id="streak-heading" aria-live="polite">
          {rooted[lang].activeWeek(week.filter(day => day.state === "done").length)}
        </h2>
        <details>
          <summary>
            <span className="streak-count">
              {stats.currentStreak > 0 ? t.streakLabel(stats.currentStreak) : t.streakDays(0)}
            </span>
            <ChevronDown size={22} aria-hidden />
          </summary>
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

          <div className="rest-note">
            {run.current > 0 && (
              <strong>
                {rooted[lang].weekly} · {t.streakDays(run.current)}
              </strong>
            )}
            {!run.current && run.best > 0 && (
              <strong>
                {rooted[lang].best} · {t.streakDays(run.best)}
              </strong>
            )}
            <p>{run.needed ? rooted[lang].needed(run.needed) : rooted[lang].rest}</p>
          </div>
          <div className="streak-footer">
            <div className="path-legend" aria-hidden="true">
              <span className="legend-item">
                <Footprint size={21} />
                {t.legendDone}
              </span>
              <span className="legend-item">
                <span className="missed-mark legend-missed">—</span>
                {t.legendMissed}
              </span>
            </div>
          </div>
        </details>
      </div>
      <ol className="week-days">
        {week.map((day, i) => {
          const stateText = t.dayState[day.state];
          const label =
            day.isToday && day.state === "done"
              ? `${t.weekdaysFull[i]}, ${t.today}, ${stateText}`
              : `${t.weekdaysFull[i]}, ${stateText}`;
          const cls = [`day-${day.state}`, day.isToday ? "is-today" : ""].filter(Boolean).join(" ");

          return (
            <li key={day.date} className={cls} aria-current={day.isToday ? "date" : undefined}>
              <span className="sr-only">{label}</span>
              <span className="week-dot" aria-hidden="true">
                {day.state === "done" && <Footprint right={i % 2 === 1} />}
                {day.state === "missed" && <span className="rest-dash" />}
              </span>
              <span aria-hidden="true">{t.weekdays[i]}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
