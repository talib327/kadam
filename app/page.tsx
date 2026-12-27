"use client";
import { getBundle, hasMessages, loadMessages } from "@/lib/i18n/loadMessages";
import { LanguageRetry } from "@/components/LanguageRetry";
import { useEffect, useLayoutEffect, useState } from "react";
import { BottomNav, type Screen } from "@/components/BottomNav";
import dynamic from "next/dynamic";
import { Sheet, TimerBanner } from "@/components/Movement";
import { Setup } from "@/components/Setup";
import { Toolbar } from "@/components/Toolbar";
import { Today } from "@/components/Today";
import type { ExerciseItem } from "@/lib/exercise/types";
import { dismissSaveFailure, useSaveFailure, useKadam, useToday } from "@/lib/store";
import type { Activity, Lang } from "@/lib/types";
import { isSupportedLang } from "@/lib/i18n/languages";
import { recovery } from "@/messages/recovery";


const Settings = dynamic(() => import("@/components/Settings").then(m => m.Settings));
const Speak = dynamic(() => import("@/components/Speak").then(m => m.Speak));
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
  const failed = useSaveFailure();
  return <>
    <Diary />
    {failed && (
      <Sheet close={dismissSaveFailure} closeLabel={getBundle(failed).rooted.voice.close} title={recovery[failed][2]}>
        <button className="primary" onClick={dismissSaveFailure}>{getBundle(failed).messages.back}</button>
      </Sheet>
    )}
  </>;
}

function Diary() {
  const snapshot = useKadam();
  const state = typeof snapshot === "string" ? null : snapshot;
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
  // A stored profile (including a change from another tab) can request a cold bundle.
  const [failed, setFailed] = useState<Lang | null>(null);
  const [attempt, retry] = useState(0);
  const waiting = lang && !hasMessages(lang);
  useLayoutEffect(() => {
    if (!lang) return;
    if (!waiting) {
      document.documentElement.lang = lang;
      return;
    }
    let current = true;
    setFailed(null);
    loadMessages(lang).then(
      () => { if (current) retry(n => n + 1); },
      () => { if (current) setFailed(lang); },
    );
    return () => { current = false; };
  }, [lang, waiting, attempt]);

  useEffect(() => {
    document.documentElement.classList.toggle("larger", !!state?.largeText);
  }, [state?.largeText]);

  if (state === undefined || !today) return <main />;
  if (typeof snapshot === "string") {
    const browserLang = navigator.language.split("-")[0];
    const language = isSupportedLang(browserLang) ? browserLang : "en";
    const copy = recovery[language];
    return <main lang={language} className="design mx-auto max-w-lg p-6">
      <p role="alert">{snapshot === "blocked" ? copy[0] : copy[1]}</p>
      <button className="primary mt-4" onClick={() => location.reload()}>{copy[3]}</button>
    </main>;
  }
  if (state === null) return <Setup today={today} />;

  if (waiting) {
    return <main className="design p-6" aria-busy={!failed}>
      {failed === state.lang && <LanguageRetry lang={failed} retry={() => retry(n => n + 1)} />}
    </main>;
  }
  const t = getBundle(state.lang).messages;


  if (activeExercise) {
    return (
      <ExercisePlayer
        key={state.lang}
        exercise={activeExercise}
        approvedSafetyText={activeExercise.approvedSafetyText}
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
