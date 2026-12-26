"use client";

import { useEffect, useState } from "react";
import { BottomNav, type AppTab } from "@/components/BottomNav";
import dynamic from "next/dynamic";

import { Settings } from "@/components/Settings";
import { Setup } from "@/components/Setup";
import { Speak } from "@/components/Speak";
import { Toolbar } from "@/components/Toolbar";
import { Today } from "@/components/Today";
import type { ExerciseItem } from "@/lib/exercise/types";
import { useKadam, useToday } from "@/lib/store";
import type { Activity } from "@/lib/types";
import { messages } from "@/messages";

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
  const [inSettings, setInSettings] = useState(false);
  const [tab, setTab] = useState<AppTab>("today");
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

  if (inSettings) {
    return <Settings state={state} today={today} onClose={() => setInSettings(false)} />;
  }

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
    <div className="root-shell">
      <Toolbar
        key={tab}
        today={today}
        lang={state.lang}
        large={!!state.largeText}
        settings={() => setInSettings(true)}
      />
      {tab === "today" && <Today state={state} today={today} />}
      {tab === "exercise" && (
        <ExerciseLibrary lang={state.lang} t={t} onSelect={(exercise) => setActiveExercise(exercise)} />
      )}
      {tab === "community" && (
        <CommunityHome
          lang={state.lang}
          today={today}
          userName={state.name}
          t={t}
          initialActivityFilter={groupFilter.activity}
          filterKey={groupFilter.key}
        />
      )}
      <Speak
        key={state.lang}
        lang={state.lang}
        today={today}
        logs={state.logs}
        home={() => {
          setTab("today");
          window.scrollTo(0, 0);
        }}
        onNavigate={(nextTab, activity) => {
          if (nextTab === "community") {
            setGroupFilter((prev) => ({
              activity: activity ?? "all",
              key: prev.key + 1,
            }));
          }
          setTab(nextTab);
          window.scrollTo(0, 0);
        }}
      />
      <BottomNav active={tab} t={t} onChange={setTab} />
    </div>
  );
}
