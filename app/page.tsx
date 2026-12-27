"use client";

import { useEffect, useState } from "react";
import { BottomNav, type Screen } from "@/components/BottomNav";
import dynamic from "next/dynamic";

import { TimerBanner } from "@/components/Movement";
import { Settings } from "@/components/Settings";
import { Setup } from "@/components/Setup";
import { Speak } from "@/components/Speak";
import { Toolbar } from "@/components/Toolbar";
import { Today } from "@/components/Today";
import type { ExerciseItem } from "@/lib/exercise/types";
import { useKadam, useToday } from "@/lib/store";
import type { Activity } from "@/lib/types";
import { messages } from "@/messages";

const Journey = dynamic(() => import("@/components/design/Journey").then(m => m.Journey));
const CommunityHome = dynamic(() =>
  import("@/components/community/CommunityHome").then((m) => m.CommunityHome),
);
const ExerciseLibrary = dynamic(() =>
  import("@/components/exercise/ExerciseLibrary").then((m) => m.ExerciseLibrary),
);
const ExercisePlayer = dynamic(() =>
  import("@/components/exercise/ExercisePlayer").then((m) => m.ExercisePlayer),
);

export default function Page() {
  const state = useKadam();
  const today = useToday();
  const [tab, setTab] = useState<Screen>("today");
  const [destination, setDestination] = useState<"history" | "timer" | null>(null);
  const [previous, setPrevious] = useState<Screen>("today");
  function go(screen: Screen, target: "history" | "timer" | null = null) {
    setDestination(target);
    if (screen === "settings" && tab !== screen) setPrevious(tab);
    setTab(screen);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    if (destination !== "timer" || tab !== "today") return;
    const timer = document.getElementById("session-timer");
    timer?.focus({ preventScroll: true });
    timer?.scrollIntoView({ block: "start" });
    setDestination(null);
  }, [destination, tab]);

  const [groupFilter, setGroupFilter] = useState<{ activity: Activity | "all"; key: number }>({
    activity: "all",
    key: 0,
  });
  const [activeExercise, setActiveExercise] = useState<ExerciseItem | null>(null);
  const lang = state?.lang;

  useEffect(() => {
    if (lang) document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    document.documentElement.classList.toggle("larger", !!state?.largeText);
  }, [state?.largeText]);

  if (state === undefined || !today) return <main />;
  if (state === null) return <Setup today={today} />;

  const t = messages[state.lang];


  if (activeExercise) {
    return (
      <ExercisePlayer
        exercise={activeExercise}
        lang={state.lang}
        today={today}
        t={t}
        onExit={() => setActiveExercise(null)}
      />
    );
  }

  return (
    <div className="min-h-screen lg:pl-[234px]">
      <Toolbar
        key={tab}
        today={today}
        lang={state.lang}
        large={!!state.largeText}
        name={state.name}
        home={() => go("today")}
        settings={() => go("settings")}
      />
      <div className="page-wrap mx-auto max-w-[1320px] px-4 pt-6 pb-40 sm:px-8 lg:pb-24 xl:px-10">
        {state.timer && tab !== "today" && tab !== "settings" && (
          <TimerBanner timer={state.timer} lang={state.lang} open={() => go("today", "timer")}/>
        )}
        {tab === "settings" && <Settings key={state.lang} state={state} today={today} onClose={() => go(previous)} />}
        {(tab === "progress" || tab === "plant") && <Journey openHistory={destination === "history"} key={tab} view={tab} state={state} today={today} go={go}/>}
        {tab === "today" && <Today history={() => go("progress", "history")} state={state} today={today} go={go}/>}
        {tab === "exercise" && (
          <ExerciseLibrary home={() => go("today")} lang={state.lang} t={t} onSelect={(exercise) => setActiveExercise(exercise)} />
        )}
        {tab === "community" && (
          <CommunityHome
            home={() => go("today")}
            lang={state.lang}
            today={today}
            userName={state.name}
            t={t}
            initialActivityFilter={groupFilter.activity}
            filterKey={groupFilter.key}
          />
        )}
      </div>
      {tab !== "settings" && <Speak
          key={state.lang}
          lang={state.lang}
          today={today}
          logs={state.logs}
          home={() => go("today")}
          onNavigate={(nextTab, activity) => {
            if (nextTab === "community") {
              setGroupFilter((prev) => ({
                activity: activity ?? "all",
                key: prev.key + 1,
              }));
            }
            go(nextTab);
          }}
        />}
      <BottomNav active={tab} t={t} lang={state.lang} onChange={go} />
    </div>
  );
}
