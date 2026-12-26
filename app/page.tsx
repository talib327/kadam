"use client";

import { useEffect, useState } from "react";
import { ActivityStats } from "@/components/ActivityStats";
import { BottomNav, type AppTab } from "@/components/BottomNav";
import { CommunityHome } from "@/components/community/CommunityHome";
import { ExerciseLibrary } from "@/components/exercise/ExerciseLibrary";
import { ExercisePlayer } from "@/components/exercise/ExercisePlayer";
import { Settings } from "@/components/Settings";
import { Setup } from "@/components/Setup";
import { Today } from "@/components/Today";
import type { ExerciseItem } from "@/lib/exercise/types";
import { useKadam, useToday } from "@/lib/store";
import { messages } from "@/messages";

export default function Page() {
  const state = useKadam();
  const today = useToday();
  const [inSettings, setInSettings] = useState(false);
  const [tab, setTab] = useState<AppTab>("today");
  const [activeExercise, setActiveExercise] = useState<ExerciseItem | null>(null);
  const lang = state?.lang;

  useEffect(() => {
    if (lang) document.documentElement.lang = lang;
  }, [lang]);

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
    <>
      {tab === "today" && (
        <Today state={state} today={today} onSettings={() => setInSettings(true)} />
      )}
      {tab === "exercise" && (
        <ExerciseLibrary
          lang={state.lang}
          t={t}
          onSelect={(exercise) => setActiveExercise(exercise)}
        />
      )}
      {tab === "community" && (
        <CommunityHome lang={state.lang} today={today} userName={state.name} t={t} />
      )}
      {tab === "progress" && (
        <ActivityStats
          logs={state.logs}
          today={today}
          plantName={state.plantName}
          t={t}
          showBack={false}
        />
      )}
      <BottomNav active={tab} t={t} onChange={setTab} />
    </>
  );
}
