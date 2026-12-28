"use client";
import { getBundle, hasMessages, loadMessages } from "@/lib/i18n/loadMessages";
import { LanguageRetry } from "@/components/LanguageRetry";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { BottomNav, type Screen } from "@/components/BottomNav";
import dynamic from "next/dynamic";
import { Sheet, TimerBanner } from "@/components/Movement";
import { Setup } from "@/components/Setup";
import { Toolbar } from "@/components/Toolbar";
import { Today } from "@/components/Today";
import type { ExerciseLibraryHandle } from "@/components/exercise/ExerciseLibrary";
import type { ExercisePlayerHandle } from "@/components/exercise/ExercisePlayer";
import type { ConfirmationSnapshot } from "@/lib/exercise/voiceResolver";
import type { ExerciseItem } from "@/lib/exercise/types";
import type { GroupDetailTab } from "@/components/community/GroupConnectView";
import { resolveConnectProvider } from "@/lib/community/connectProvider";
import type { ConnectGroup } from "@/lib/community/connectTypes";
import { currentDailyStreak } from "@/lib/dailyStreak";
import type { VoiceContext } from "@/lib/voice/contract";
import { dismissSaveFailure, update, useSaveFailure, useKadam, useToday } from "@/lib/store";
import { elapsed, finishTimer, getDailyGoalMinutes, minutesOn, remainingTargetMs } from "@/lib/movement";
import { flushActiveSteps } from "@/lib/useSteps";
import { BATCH4_MESSAGES } from "@/messages/batch4";
import type { Activity, Lang } from "@/lib/types";
import { isSupportedLang } from "@/lib/i18n/languages";
import { popNavHistory, pushNavHistory } from "@/lib/voice/navigation";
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
  const [history, setHistory] = useState<Screen[]>([]);
  // Preserved for Phase 6B voice-guided exercise integration (never auto-starts playback).
  const [pendingExerciseActivity, setPendingExerciseActivity] = useState<Activity | null>(null);
  const [guideActive, setGuideActive] = useState(false);
  const [confirmPending, setConfirmPending] = useState(false);
  const [confirmSnapshot, setConfirmSnapshot] = useState<ConfirmationSnapshot | null>(null);
  const [connectVoice, setConnectVoice] = useState<{
    groupId: string | null;
    tab: GroupDetailTab;
    key: number;
    dictateKey: number;
    readLatestKey: number;
    stopReadingKey: number;
  }>({ groupId: null, tab: "overview", key: 0, dictateKey: 0, readLatestKey: 0, stopReadingKey: 0 });
  const libraryRef = useRef<ExerciseLibraryHandle | null>(null);
  const playerRef = useRef<ExercisePlayerHandle | null>(null);
  const connectGroupsRef = useRef<ConnectGroup[]>([]);
  const connectProvider = useMemo(() => resolveConnectProvider(), []);
  const voiceCancelRef = useRef<(() => void) | null>(null);
  const voiceTriggerRef = useRef<(() => void) | null>(null);
  function go(screen: Screen, target: "history" | "timer" | null = null) {
    setDestination(target);
    if (screen !== tab) {
      setHistory((prev) => pushNavHistory(prev, tab, screen));
    }
    setActiveExercise(null);
    setTab(screen);
    window.scrollTo(0, 0);
  }
  function goBack() {
    setDestination(null);
    if (activeExercise) {
      setActiveExercise(null);
      window.scrollTo(0, 0);
      return;
    }
    if (tab === "exercise" && libraryRef.current?.closeActiveVideoGuide()) {
      window.scrollTo(0, 0);
      return;
    }
    const { target, history: nextHistory } = popNavHistory(history, tab);
    setHistory(nextHistory);
    setTab(target);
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


  const voiceContext: VoiceContext = activeExercise
    ? "player"
    : tab === "exercise" && guideActive
      ? "guide"
      : tab === "exercise" && confirmPending
        ? "confirm"
        : tab === "exercise"
          ? "library"
          : "general";

  const contextKey = activeExercise ? `player:${activeExercise.id}` : `${tab}:${guideActive ? "guide" : "list"}`;

  const speakNode = (
    <Speak
      key={`speak:${state.lang}`}
      lang={state.lang}
      today={today}
      logs={state.logs}
      currentScreen={tab}
      voiceContext={voiceContext}
      contextKey={contextKey}
      confirmSnapshot={confirmSnapshot}
      cancelRef={voiceCancelRef}
      triggerRef={voiceTriggerRef}
      home={() => go("today")}
      onBack={goBack}
      onNavigate={(nextScreen, activity) => {
        if (nextScreen === "community") {
          setGroupFilter((prev) => ({
            activity: activity ?? "all",
            key: prev.key + 1,
          }));
        } else if (nextScreen === "exercise" && activity) {
          setPendingExerciseActivity(activity);
        }
        go(nextScreen);
      }}
      onExerciseDiscover={(opts) => {
        if (activeExercise) setActiveExercise(null);
        return (
          libraryRef.current?.applyVoiceDiscover(opts) ?? {
            ok: true,
          }
        );
      }}
      onExerciseSelect={(opts) =>
        libraryRef.current?.applyVoiceSelect(opts) ?? {
          ok: false,
          notice: getBundle(state.lang).rooted.voice.saathi.exNoActive,
          ack: "select_exercise_first",
        }
      }
      onExerciseConfirm={(decision, expected) =>
        libraryRef.current?.applyVoiceConfirm(decision, expected) ?? {
          ok: false,
          notice: getBundle(state.lang).rooted.voice.saathi.exConfirmExpired,
          ack: "select_exercise_first",
        }
      }
      onExerciseControl={(action) => {
        if (activeExercise && playerRef.current) {
          return playerRef.current.executeVoiceAction(action);
        }
        if (tab === "exercise" && libraryRef.current?.isGuideActive()) {
          return libraryRef.current.applyVoiceGuideAction(action);
        }
        if (action === "start" && tab === "exercise" && libraryRef.current?.hasPendingConfirm()) {
          return libraryRef.current.applyVoiceConfirm("yes", confirmSnapshot);
        }
        return {
          ok: false,
          notice: getBundle(state.lang).rooted.voice.saathi.exNoActive,
          ack: "select_exercise_first",
        };
      }}
      onCancelClearConfirm={() => libraryRef.current?.clearPending()}
      onCommunityAction={(action, activity) => {
        if (action === "stop_reading") {
          setConnectVoice((prev) => ({ ...prev, stopReadingKey: prev.stopReadingKey + 1 }));
          return;
        }
        if (action === "read_latest_message") {
          setConnectVoice((prev) => ({ ...prev, readLatestKey: prev.readLatestKey + 1 }));
          return;
        }
        if (action === "write_message") {
          setConnectVoice((prev) => ({ ...prev, dictateKey: prev.dictateKey + 1 }));
          return;
        }
        go("community");
        const availableGroups = connectGroupsRef.current;
        if (activity) {
          const matches = availableGroups.filter((g) => g.activity === activity);
          if (matches.length === 1) {
            setConnectVoice((prev) => ({
              ...prev,
              groupId: matches[0].id,
              tab: action === "open_discussion" ? "discussion" : "overview",
              key: prev.key + 1,
            }));
            return;
          }
          setGroupFilter((prev) => ({ activity, key: prev.key + 1 }));
          if (matches.length > 1) {
            return getBundle(state.lang).rooted.voice.saathi.clarify;
          }
        }
        if (action === "open_discussion") {
          if (availableGroups.length === 1) {
            setConnectVoice((prev) => ({ ...prev, groupId: availableGroups[0].id, tab: "discussion", key: prev.key + 1 }));
          }
        }
      }}
      onTimerAction={(action, activity, targetMinutes) => {
        const b4 = BATCH4_MESSAGES[state.lang];
        if (activeExercise && (action === "pause" || action === "resume" || action === "finish")) {
          return getBundle(state.lang).rooted.voice.saathi.clarify;
        }
        const now = Date.now();
        if (action === "start") {
          if (state.timer) return b4.voiceTimerAlreadyRunning;
          const chosen = activity ?? "walk";
          let started = false;
          const committed = update((s) => {
            if (s.timer) return {};
            started = true;
            return {
              timer: {
                activity: chosen,
                date: today,
                elapsed: 0,
                started: now,
                paused: false,
                countdownEndsAt: now + 3_000,
                ...(targetMinutes ? { targetMinutes } : {}),
              },
            };
          });
          if (!committed) return b4.voiceSaveFailed;
          if (!started) return b4.voiceTimerAlreadyRunning;
          go("today", "timer");
          return b4.voiceTimerStarted(t.activity[chosen], targetMinutes ?? undefined);
        }
        if (!state.timer) return b4.voiceTimerNone;
        const expectedStarted = state.timer.started;
        if (action === "pause") {
          flushActiveSteps();
          if (!state.timer.paused) {
            const committed = update((s) => {
              if (!s.timer || s.timer.started !== expectedStarted) return {};
              return { timer: { ...s.timer, started: now, elapsed: elapsed(s.timer, now), paused: true } };
            });
            if (!committed) return b4.voiceSaveFailed;
          }
          return b4.voiceTimerPaused;
        }
        if (action === "resume") {
          if (state.timer.paused) {
            const committed = update((s) => {
              if (!s.timer || s.timer.started !== expectedStarted) return {};
              return { timer: { ...s.timer, started: now, paused: false } };
            });
            if (!committed) return b4.voiceSaveFailed;
          }
          return b4.voiceTimerResumed;
        }
        // Finish: flush pending sensor steps identically to the manual Finish button.
        flushActiveSteps();
        let stale = false;
        let logged = false;
        const committed = update((s) => {
          if (!s.timer || s.timer.started !== expectedStarted) {
            stale = true;
            return {};
          }
          const result = finishTimer(s, now, expectedStarted);
          logged = Boolean(result.logs && result.logs.length > s.logs.length);
          return result;
        });
        if (!committed) return b4.voiceSaveFailed;
        if (stale) return b4.voiceTimerNone;
        return logged ? b4.voiceTimerSaved : b4.voiceTimerCancelled;
      }}
      onStatusQuery={(query) => {
        const b4 = BATCH4_MESSAGES[state.lang];
        const now = Date.now();
        if (query === "steps_current_walk") {
          const stepsCount = state.timer?.walk?.steps;
          return stepsCount !== undefined ? b4.voiceStepsCount(stepsCount) : b4.voiceStepsNone;
        }
        if (query === "time_remaining") {
          const rem = state.timer ? remainingTargetMs(state.timer, now) : null;
          return rem !== null ? b4.voiceTimeRem(Math.ceil(rem / 60_000)) : b4.voiceTimeRemNone;
        }
        if (query === "daily_goal_remaining") {
          const goal = getDailyGoalMinutes(state);
          const done = minutesOn(state.logs, today);
          const rem = Math.max(0, goal - done);
          return rem > 0 ? b4.dailyGoalRemaining(rem) : b4.dailyGoalReached;
        }
        if (query === "walking_results") {
          const lastWalk = [...state.logs].reverse().find((l) => l.activity === "walk");
          if (!lastWalk) return b4.voiceWalkNone;
          return b4.voiceWalkLast(lastWalk.minutes ?? 0, lastWalk.steps);
        }
        if (query === "recent_activity") {
          const last = state.logs.at(-1);
          return last ? b4.voiceRecentLast(t.activity[last.activity], last.minutes ?? 0) : b4.voiceRecentNone;
        }
        go("community");
        return b4.voiceOpeningStandings;
      }}
    />
  );

  if (activeExercise) {
    return (
      <>
        <ExercisePlayer
          apiRef={playerRef}
          key={`exercise-player:${state.lang}`}
          exercise={activeExercise}
          approvedSafetyText={activeExercise.approvedSafetyText}
          lang={state.lang}
          today={today}
          t={t}
          onExit={() => setActiveExercise(null)}
          onCancelPendingVoice={() => voiceCancelRef.current?.()}
          onRequestVoice={() => voiceTriggerRef.current?.()}
        />
        {speakNode}
      </>
    );
  }

  return (
    <>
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
          {tab === "settings" && <Settings key={`settings:${state.lang}`} state={state} today={today} onClose={goBack} />}
          {(tab === "progress" || tab === "plant") && <Journey openHistory={destination === "history"} key={tab} view={tab} state={state} today={today} go={go}/>}
          {tab === "today" && <Today history={() => go("progress", "history")} state={state} today={today} go={go}/>}
          {tab === "exercise" && (
            <ExerciseLibrary
              apiRef={libraryRef}
              home={() => go("today")}
              lang={state.lang}
              t={t}
              initialActivity={pendingExerciseActivity}
              onConsumeInitialActivity={() => setPendingExerciseActivity(null)}
              onGuideActiveChange={setGuideActive}
              onPendingConfirmChange={setConfirmPending}
              onConfirmSnapshotChange={setConfirmSnapshot}
              onSelect={(exercise) => setActiveExercise(exercise)}
            />
          )}
          {tab === "community" && (
            <CommunityHome
              home={() => go("today")}
              lang={state.lang}
              today={today}
              userName={state.name}
              t={t}
              asyncConnectRepository={connectProvider.repository}
              supabaseClient={connectProvider.client}
              connectedRequested={connectProvider.connectedRequested}
              currentStreakDays={currentDailyStreak(state.logs, today)}
              onConnectGroupsLoaded={(loaded) => {
                connectGroupsRef.current = loaded;
              }}
              initialActivityFilter={groupFilter.activity}
              filterKey={groupFilter.key}
              connectOpenGroupId={connectVoice.groupId}
              connectOpenTab={connectVoice.tab}
              connectVoiceSignalKey={connectVoice.key}
              connectDictateSignal={connectVoice.dictateKey}
              connectReadLatestSignal={connectVoice.readLatestKey}
              connectStopReadingSignal={connectVoice.stopReadingKey}
            />
          )}
        </div>
        <BottomNav active={tab} t={t} lang={state.lang} onChange={go} />
      </div>
      {speakNode}
    </>
  );
}
