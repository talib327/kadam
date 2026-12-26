"use client";

import { useRef, useState } from "react";
import { activeDateSet, sortActivitiesWalkFirst, totalActiveDays } from "@/lib/dailyStreak";
import { getNewlyReachedStage } from "@/lib/garden/growth";
import { update } from "@/lib/store";
import { addDays, addLog, removeLog } from "@/lib/streak";
import type { Activity, Log, State } from "@/lib/types";
import { messages, type Messages } from "@/messages";
import { ActivityStats } from "./ActivityStats";
import { DailyStreak } from "./DailyStreak";
import { VirtualPlant, type PlantFeedback } from "./garden/VirtualPlant";
import { WelcomeSpeaker } from "./WelcomeSpeaker";
import { Heading } from "./Heading";
import { Icon } from "./Icon";

/** Undo appears under the finger that just tapped, so a double tap must not trigger it. */
const DOUBLE_TAP_MS = 800;

type Props = { state: State; today: string; onSettings: () => void };

export function Today({ state, today, onSettings }: Props) {
  const [showYesterday, setShowYesterday] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [feedback, setFeedback] = useState<PlantFeedback>(null);
  const feedbackId = useRef(0);
  const t = messages[state.lang];

  const active = activeDateSet(state.logs, today);
  const hasLoggedToday = active.has(today);
  const hasPriorActivity = active.size > (hasLoggedToday ? 1 : 0);

  function handleLogged(prevLogs: Log[], nextLogs: Log[], date: string) {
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

  if (showStats) {
    return (
      <ActivityStats
        logs={state.logs}
        today={today}
        plantName={state.plantName}
        t={t}
        onClose={() => setShowStats(false)}
      />
    );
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
        <button type="button" className="primary bottom" onClick={() => setShowYesterday(false)}>
          {t.save}
        </button>
      </main>
    );
  }

  return (
    <main className="screen has-nav home-screen">
      <header className="top">
        <div className="welcome-heading">
          <h1>{t.greeting(state.name)}</h1>
          <WelcomeSpeaker lang={state.lang} enabled={state.voiceGreeting === true} />
        </div>
        <button type="button" className="quiet" onClick={onSettings}>
          <Icon name="settings" size={28} />
          {t.settings}
        </button>
      </header>

      <DailyStreak
        logs={state.logs}
        today={today}
        t={t}
        feedback={null}
        onOpenStats={() => setShowStats(true)}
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

      <h2 className="home-activity-title">{t.todayTitle}</h2>
      <ActivityButtons
        state={state}
        date={today}
        today={today}
        t={t}
        onLogged={handleLogged}
        onRemoved={handleRemoved}
      />
      <button type="button" className="link" onClick={() => setShowYesterday(true)}>
        {t.forgot}
      </button>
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
  const orderedActivities = sortActivitiesWalkFirst(state.activities);

  function log(activity: Activity) {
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
    let nextLogs: Log[] = [];
    update((s) => {
      nextLogs = removeLog(s.logs, activity, date);
      return { logs: nextLogs };
    });
    onRemoved(nextLogs, date);
  }

  return (
    <div className="grid">
      {orderedActivities.map((a) => {
        const done = state.logs.some((l) => l.activity === a && l.date === date);
        const name = t.activity[a];
        // One button in both states, so keyboard focus stays put.
        return (
          <button
            key={a}
            type="button"
            className={done ? "activity done" : "activity"}
            aria-label={done ? `${name}, ${t.done}. ${t.undo}` : name}
            onClick={() => (done ? undo(a) : log(a))}
          >
            <Icon name={a} size={done ? 36 : 64} />
            <span>{name}</span>
            {done && (
              <>
                <span className="done-mark">
                  <Icon name="check" size={28} />
                  {t.done}
                </span>
                <span className="undo">{t.undo}</span>
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}
