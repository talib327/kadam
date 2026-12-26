"use client";

import { useEffect, useReducer, useState } from "react";
import {
  applyConfirmedExerciseLog,
  formatTimer,
  INITIAL_SESSION_STATE,
  sessionReducer,
} from "@/lib/exercise/session";
import type { ExerciseItem } from "@/lib/exercise/types";
import { defaultVoiceService, type VoiceService } from "@/lib/exercise/voice";
import { update } from "@/lib/store";
import type { Lang } from "@/lib/types";
import type { Messages } from "@/messages";
import { Heading } from "@/components/Heading";
import { Icon } from "@/components/Icon";
import { ExerciseComplete } from "./ExerciseComplete";
import { ExerciseControls } from "./ExerciseControls";
import { ExerciseIllustration } from "./ExerciseIllustration";

type Props = {
  exercise: ExerciseItem;
  lang: Lang;
  today: string;
  t: Messages;
  onExit: () => void;
  voiceService?: VoiceService;
};

export function ExercisePlayer({
  exercise,
  lang,
  today,
  t,
  onExit,
  voiceService = defaultVoiceService,
}: Props) {
  const [state, dispatch] = useReducer(sessionReducer, INITIAL_SESSION_STATE);
  const [voiceMessage, setVoiceMessage] = useState<string>("");
  const [decision, setDecision] = useState<"pending" | "logged" | "demo" | "declined" | "duplicate">("pending");
  const ex = t.exercise;

  // Start the session cleanly when mounted or when the exercise changes.
  useEffect(() => {
    dispatch({ type: "START", exercise });
    setDecision("pending");
    setVoiceMessage("");
    return () => {
      voiceService.stopSpeaking();
    };
  }, [exercise, voiceService]);

  // Transition STARTING -> INSTRUCTION on step 0 immediately after initialization.
  useEffect(() => {
    if (state.status === "STARTING") {
      dispatch({ type: "SHOW_INSTRUCTION" });
    }
  }, [state.status]);

  // Single guarded timer: only ticks while ACTIVE, always cleaned up on state change/unmount.
  useEffect(() => {
    if (state.status !== "ACTIVE") return;
    const id = window.setInterval(() => {
      dispatch({ type: "TICK" });
    }, 1000);
    return () => window.clearInterval(id);
  }, [state.status]);

  const currentExercise = state.exercise ?? exercise;
  const step = currentExercise.steps[state.stepIndex] ?? currentExercise.steps[0];
  const totalSteps = currentExercise.steps.length;
  const progressPct = Math.round(((state.stepIndex + 1) / totalSteps) * 100);

  async function speakCurrent(overrideSlow?: boolean) {
    const isSlow = overrideSlow ?? state.slower;
    try {
      await voiceService.speak(step.instruction[lang], {
        lang,
        rate: isSlow ? "slow" : "normal",
      });
      setVoiceMessage(ex.mockSpoken(isSlow));
    } catch {
      setVoiceMessage(ex.mockVoiceError);
    }
  }

  function handleMicClick() {
    setVoiceMessage(ex.mockVoiceNote);
  }

  function handlePauseToggle() {
    if (state.status === "PAUSED") {
      dispatch({ type: "RESUME" });
    } else if (state.status === "STARTING" || state.status === "INSTRUCTION") {
      dispatch({ type: "BEGIN_STEP" });
    } else {
      voiceService.stopSpeaking();
      dispatch({ type: "PAUSE" });
    }
  }

  function handleRepeat() {
    dispatch({ type: "REPEAT" });
    void speakCurrent();
  }

  function handleStop() {
    voiceService.stopSpeaking();
    dispatch({ type: "STOP" });
  }

  function handleSimulateCommand(phrase: string) {
    try {
      const result = voiceService.simulateCommand(phrase, lang);
      if (!result.intent) {
        setVoiceMessage(ex.mockCommandUnknown(phrase));
        return;
      }
      setVoiceMessage(ex.mockCommandHeard(phrase, result.intent));
      switch (result.intent) {
        case "NEXT":
          dispatch({ type: "NEXT" });
          break;
        case "PREVIOUS":
          dispatch({ type: "PREVIOUS" });
          break;
        case "REPEAT":
          dispatch({ type: "REPEAT" });
          void speakCurrent();
          break;
        case "PAUSE":
          voiceService.stopSpeaking();
          dispatch({ type: "PAUSE" });
          break;
        case "RESUME":
          if (state.status === "PAUSED") dispatch({ type: "RESUME" });
          else dispatch({ type: "BEGIN_STEP" });
          break;
        case "SLOWER":
          dispatch({ type: "SLOWER" });
          void speakCurrent(!state.slower);
          break;
        case "STOP":
          handleStop();
          break;
        case "HELP":
          dispatch({ type: "HELP" });
          break;
      }
    } catch {
      setVoiceMessage(ex.mockVoiceError);
    }
  }

  function handleConfirmYes() {
    if (state.completionLogged) return;
    const outcome: { reason: "logged" | "demo" | "declined" | "already_logged" | "duplicate" } = {
      reason: "demo",
    };
    update((s) => {
      const res = applyConfirmedExerciseLog(s.logs, currentExercise, today, true, state.completionLogged);
      outcome.reason = res.reason;
      return { logs: res.logs };
    });
    dispatch({ type: "MARK_LOGGED" });
    setDecision(outcome.reason === "already_logged" ? "duplicate" : outcome.reason);
  }

  function handleConfirmNo() {
    dispatch({ type: "MARK_LOGGED" });
    setDecision("declined");
  }

  if (state.status === "COMPLETED" || state.status === "EXITED") {
    return (
      <ExerciseComplete
        exercise={currentExercise}
        elapsedSeconds={state.elapsedSeconds}
        status={state.status}
        lang={lang}
        t={t}
        decision={decision}
        onConfirmYes={handleConfirmYes}
        onConfirmNo={handleConfirmNo}
        onDone={onExit}
      />
    );
  }

  return (
    <main className="screen player-screen">
      <header className="player-top">
        <div className="player-title-group">
          <p className="player-step-label">{ex.stepOf(state.stepIndex + 1, totalSteps)}</p>
          <Heading>{currentExercise.title[lang]}</Heading>
        </div>
        <button type="button" className="quiet stop-btn" onClick={handleStop}>
          <Icon name="stop" size={20} />
          <span>{ex.stop}</span>
        </button>
      </header>

      <div
        className="player-progress"
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={totalSteps}
        aria-valuenow={state.stepIndex + 1}
        aria-label={ex.stepOf(state.stepIndex + 1, totalSteps)}
      >
        <div className="player-progress-fill" style={{ width: `${progressPct}%` }} />
      </div>

      <section className="player-stage" aria-live="polite">
        <div className="stage-meta">
          <span className="status-pill">{ex.status[state.status]}</span>
          {currentExercise.reviewStatus === "demo" && (
            <span className="demo-badge">{ex.demoBadge}</span>
          )}
          {state.slower && <span className="status-pill slow">{ex.slowMode}</span>}
        </div>

        <ExerciseIllustration kind={step.illustration} size="hero" />

        <p className="player-instruction">{step.instruction[lang]}</p>

        {state.status === "PAUSED" ? (
          <div className="paused-banner" role="status">
            <strong>{ex.pausedTitle}</strong>
            <span>{ex.pausedHint}</span>
          </div>
        ) : state.remainingSeconds !== null ? (
          <div className="timer-box">
            <span className="timer-label">{ex.timerLabel}</span>
            <output className="timer-value" aria-live="off">
              {formatTimer(state.remainingSeconds)}
            </output>
            {state.remainingSeconds === 0 && state.status === "ACTIVE" && (
              <span className="timer-done">{ex.timerDone}</span>
            )}
          </div>
        ) : null}

        {(state.status === "STARTING" || state.status === "INSTRUCTION") && (
          <button
            type="button"
            className="primary begin-step-btn"
            onClick={() => dispatch({ type: "BEGIN_STEP" })}
          >
            <Icon name="play" size={24} />
            {ex.beginStep}
          </button>
        )}

        {state.helpVisible && (
          <div className="note help-box" role="status">
            <p>{ex.helpText}</p>
            <button type="button" className="quiet" onClick={() => dispatch({ type: "DISMISS_HELP" })}>
              {ex.closeHelp}
            </button>
          </div>
        )}

        {voiceMessage && (
          <p className="voice-feedback" role="status">
            {voiceMessage}
          </p>
        )}
      </section>

      <ExerciseControls
        lang={lang}
        t={t}
        status={state.status}
        canPrev={state.stepIndex > 0}
        onSpeak={() => void speakCurrent()}
        onMic={handleMicClick}
        onPrev={() => dispatch({ type: "PREVIOUS" })}
        onRepeat={handleRepeat}
        onPauseToggle={handlePauseToggle}
        onNext={() => dispatch({ type: "NEXT" })}
        onHelp={() => dispatch({ type: "HELP" })}
        onSimulateCommand={handleSimulateCommand}
      />
    </main>
  );
}
