"use client";

import { useRef, useState } from "react";
import { activeDateSet, sortActivitiesWalkFirst, totalActiveDays } from "@/lib/dailyStreak";
import { getNewlyReachedStage } from "@/lib/garden/growth";
import { update } from "@/lib/store";
import { addDays, addLog } from "@/lib/streak";
import type { Activity, Log, State } from "@/lib/types";
import { messages, type Messages } from "@/messages";
import { Play } from "lucide-react";
import { Movement, Diary } from "./Movement";
import { minutesOn, removeLatest } from "@/lib/movement";
import { rooted } from "@/messages/rooted";
import { DailyStreak } from "./DailyStreak";
import { VirtualPlant, type PlantFeedback } from "./garden/VirtualPlant";
import { WelcomeSpeaker } from "./WelcomeSpeaker";
import { Heading } from "./Heading";
import { Icon } from "./Icon";

/** Undo appears under the finger that just tapped, so a double tap must not trigger it. */
const DOUBLE_TAP_MS = 800;

type Props = { state: State; today: string };

export function Today({ state, today }: Props) {
  const [showYesterday, setShowYesterday] = useState(false);
  const [lastWeek, setLastWeek] = useState(false);
  const [feedback, setFeedback] = useState<PlantFeedback>(null);
  const feedbackId = useRef(0);
  const t = messages[state.lang];

  const active = activeDateSet(state.logs, today);
  const hasLoggedToday = active.has(today);
  const hasPriorActivity = active.size > (hasLoggedToday ? 1 : 0);

  function handleLogged(prevLogs: Log[], nextLogs: Log[], date: string) {
    if (date !== today && new Date(today).getUTCDay() === 1) setLastWeek(true);
    const prevActive = activeDateSet(prevLogs, today);
    const nextActive = activeDateSet(nextLogs, today);
    // Additional activities on the same date never trigger repeated growth rewards.
    if (prevActive.has(date) || !nextActive.has(date)) return;

    const prevTotal = totalActiveDays(prevLogs, today);
    const nextTotal = totalActiveDays(nextLogs, today);
    const newStage = getNewlyReachedStage(prevTotal, nextTotal);
    const id = ++feedbackId.current;

    if (newStage) {
      setFeedback({ kind: "stage", stage: newStage, id });
    } else if (date === today || date === addDays(today, -1)) {
      setFeedback({ kind: "watered", id });
    }
  }

  function handleRemoved(nextLogs: Log[], date: string) {
    if (date === today && !activeDateSet(nextLogs, today).has(today)) {
      setFeedback(null);
    }
  }

  if (showYesterday) {
    return (
      <main className="screen has-nav">
        <button type="button" className="quiet" onClick={() => setShowYesterday(false)}>
          {t.back}
        </button>
        <Heading>{t.yesterdayTitle}</Heading>
        <ActivityButtons
          state={state}
          date={addDays(today, -1)}
          today={today}
          t={t}
          onLogged={handleLogged}
          onRemoved={handleRemoved}
        />
        {lastWeek && <p role="status">{rooted[state.lang].last}</p>}
        <button type="button" className="primary bottom" onClick={() => setShowYesterday(false)}>
          {t.save}
        </button>
      </main>
    );
  }

  return (
    <main className="screen has-nav home-screen">
      <header className="today-intro">
        <div>
          <Heading>{t.greeting(state.name)}</Heading>
          <time dateTime={today}>
            {new Date(today + "T00:00:00Z").toLocaleDateString(state.lang + "-IN", {
              weekday: "short", day: "numeric", month: "short", timeZone: "UTC",
            })}
          </time>
        </div>
        <WelcomeSpeaker lang={state.lang} enabled={state.voiceGreeting === true} />
      </header>

      <DailyStreak
        lang={state.lang}
        logs={state.logs}
        today={today}
        t={t}
        feedback={null}
        plant={
          <VirtualPlant
            logs={state.logs}
            today={today}
            plantName={state.plantName}
            t={t}
            hasLoggedToday={hasLoggedToday}
            hasPriorActivity={hasPriorActivity}
            feedback={feedback}
          />
        }
      />

      <section className="today-log" id="activity-list" tabIndex={-1}>
        {state.timer && <Movement state={state} today={today} />}
        <h2>{rooted[state.lang].activities}</h2>
        <ActivityButtons
          state={state}
          date={today}
          today={today}
          t={t}
          onLogged={handleLogged}
          onRemoved={handleRemoved}
        />
        <Diary state={state} today={today} yesterday={() => setShowYesterday(true)} />
      </section>
    </main>
  );
}

type ButtonsProps = {
  state: State;
  date: string;
  today: string;
  t: Messages;
  onLogged: (prevLogs: Log[], nextLogs: Log[], date: string) => void;
  onRemoved: (nextLogs: Log[], date: string) => void;
};

function ActivityButtons({ state, date, today, t, onLogged, onRemoved }: ButtonsProps) {
  const loggedAt = useRef<Partial<Record<Activity, number>>>({});
  const selected =
    date === today
      ? state.activities
      : Array.from(
          new Set([
            ...state.activities,
            ...state.logs.filter((l) => l.date === date).map((l) => l.activity),
          ]),
        );
  const orderedActivities = sortActivitiesWalkFirst(selected);

  function log(activity: Activity) {
    if (Date.now() - (loggedAt.current[activity] ?? 0) < DOUBLE_TAP_MS) return;
    loggedAt.current[activity] = Date.now();
    let prevLogs: Log[] = [];
    let nextLogs: Log[] = [];
    update((s) => {
      prevLogs = s.logs;
      nextLogs = addLog(s.logs, activity, date, today);
      return { logs: nextLogs };
    });
    onLogged(prevLogs, nextLogs, date);
  }

  function undo(activity: Activity) {
    if (Date.now() - (loggedAt.current[activity] ?? 0) < DOUBLE_TAP_MS) return;
    loggedAt.current[activity] = Date.now();
    let nextLogs: Log[] = [];
    update((s) => {
      nextLogs = removeLatest(s.logs, activity, date);
      return { logs: nextLogs };
    });
    onRemoved(nextLogs, date);
  }

  return (
    <div className={date === today ? "today-list" : "grid"}>
      {orderedActivities.map((a) => {
        const done = state.logs.some((l) => l.activity === a && l.date === date);
        const name = t.activity[a];
        // One button in both states, so keyboard focus stays put.
        return (
          <div key={a} className="activity-row">
            <button
              type="button"
              className={done ? "activity done" : "activity"}
              aria-label={done ? `${name}, ${t.done}. ${t.undo}` : name}
              aria-description={!done && date === today ? rooted[state.lang].log : undefined}
              onClick={() => (done ? undo(a) : log(a))}
            >
              {date !== today && <Icon name={a} size={done ? 36 : 64} />}
              <span id={"label-" + a}>{name}</span>
              {!!minutesOn(state.logs, date, a) && (
                <small>
                  {minutesOn(state.logs, date, a)} {rooted[state.lang].min}
                </small>
              )}
              {!done && date === today && <span className="quick-log">{rooted[state.lang].log}</span>}
              {done && (
                <>
                  <span className={date === today ? "logged-label" : "done-mark"}>
                    <Icon name="check" size={28} />
                    {t.done}
                  </span>
                  <span className={date === today ? "quick-log" : "undo"}>{t.undo}</span>
                </>
              )}
            </button>
            {date === today && (
              <button
                className="start-time"
                disabled={!!state.timer}
                title={rooted[state.lang].timer + " · " + name}
                aria-describedby={"label-" + a}
                onClick={() => {
                  update((s) =>
                    s.timer
                      ? {}
                      : { timer: { activity: a, date, elapsed: 0, started: Date.now(), paused: false } },
                  );
                  document.getElementById("activity-list")?.scrollIntoView({ block: "start" });
                }}
              >
                <span><Play aria-hidden size={20} fill="currentColor" />{rooted[state.lang].start}</span>
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
