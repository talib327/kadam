import { copy, Action, SectionTitle, panel } from "./design/ui";
import { Icon as Glyph } from "./design/art";
import { formatDate, formatNumber } from "@/lib/i18n/formatting";
import { currentWeekDays, dailyStats, type Milestone } from "@/lib/dailyStreak";
import { weeklyRun } from "@/lib/movement";
import { rooted } from "@/messages/rooted";
import type { Lang, Log } from "@/lib/types";
import type { Messages } from "@/messages";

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
  onProgress: () => void;
};

export function DailyStreak({ lang, logs, today, t, feedback, onProgress }: Props) {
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

  const tr = copy(lang);
  const count = week.filter(d => d.state === "done").length;
  const goal = tr("Weekly goal","साप्ताहिक लक्ष्य","ವಾರದ ಗುರಿ","সাপ্তাহিক লক্ষ্য");
  return (
    <section className="streak-card today-week mt-5 sm:mt-6">
      <SectionTitle title={tr("Today at a glance","आज की एक झलक","ಇಂದಿನ ಒಂದು ನೋಟ","আজ এক নজরে")}>
        <Action onClick={onProgress}>{tr("View progress","प्रगति देखें","ಪ್ರಗತಿ ನೋಡಿ","অগ্রগতি দেখুন")}</Action>
      </SectionTitle>
      <div className="grid gap-4 md:grid-cols-[.85fr_1.15fr]">
        <article className={panel+" p-5 sm:p-6"}>
          <div className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-[13px] bg-[#e8f1e1] text-green"><Glyph name="target"/></span>
            <h3 className="font-bold">{goal}</h3>
          </div>
          <p className="mt-3 font-display text-4xl font-semibold">{formatNumber(count,lang)}
            <span className="ml-2 font-sans text-base font-semibold text-muted">/ {formatNumber(4,lang)} {rooted[lang].days}</span>
          </p>
          <progress aria-label={goal} className="mt-3 block h-2 w-full overflow-hidden rounded-full bg-[#e8efe4] [&::-moz-progress-bar]:bg-[#537e51] [&::-webkit-progress-bar]:bg-[#e8efe4] [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-[#537e51]" max={4} value={Math.min(4,count)}/>
          <p className="mt-2 text-sm text-muted">{rooted[lang].rest}</p>
        </article>
        <article className={panel+" p-4 sm:p-5"}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-xl font-semibold">{tr("This week","इस सप्ताह","ಈ ವಾರ","এই সপ্তাহ")}</h3>
            <details className="week-detail">
              <summary className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#faecd9] px-2.5 py-1.5 text-xs font-bold text-[#774527]">
                <Glyph name="flame" size={16}/>
                <span className="streak-count">{stats.currentStreak > 0 ? t.streakLabel(stats.currentStreak) : t.streakDays(0)}</span>
              </summary>
              <div className="mt-3 grid gap-2 text-sm text-muted">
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
              </div>
            </details>
          </div>
          <ol className="week-days grid grid-cols-7 gap-1">
            {week.map((day, i) => {
              const stateText = t.dayState[day.state];
              const label =
                day.isToday && day.state === "done"
                  ? `${t.weekdaysFull[i]}, ${t.today}, ${stateText}`
                  : `${t.weekdaysFull[i]}, ${stateText}`;
              const cls = [`day-${day.state}`, day.isToday ? "is-today" : ""].filter(Boolean).join(" ");

              return (
                <li key={day.date} className={cls+" grid min-w-0 grid-rows-[1fr_auto] justify-items-center gap-1 text-center"} aria-current={day.isToday ? "date" : undefined}>
                  <span className="sr-only">{label}</span>
                  <span className="max-w-full text-xs font-bold break-words text-muted" aria-hidden>{lang === "en" ? formatDate(day.date, lang, { weekday: "short" }) : t.weekdays[i]}</span>
                  <span aria-hidden className={`week-dot grid size-8 max-w-full place-items-center rounded-full border text-xs font-bold sm:size-9 ${day.state === "done" ? "border-green bg-green text-white" : day.isToday ? "border-green text-green" : "border-line bg-paper text-muted"}`}>
                    {day.state === "done" ? <Glyph name="check" size={16}/> : formatDate(day.date,lang,{day:"numeric"})}
                  </span>
                </li>
              );
            })}
          </ol>
          <p className="mt-3 text-sm font-semibold text-green" aria-live="polite">{rooted[lang].activeWeek(count)}</p>
        </article>
      </div>
    </section>
  );
}
