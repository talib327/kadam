"use client";

import { forwardRef, useEffect, useImperativeHandle, useReducer, useRef, useState, type MutableRefObject } from "react";
import { getBundle } from "@/lib/i18n/loadMessages";
import { registerAudioStopper, stopAllAppAudio } from "@/lib/audioCoordinator";
import {
  ExerciseAudioPlayer,
  type AudioElementLike,
  type NarrationPlaybackStatus,
} from "@/lib/exercise/audioPlayer";
import {
  resolveNarrationAsset,
  resolveStartNarrationQueue,
  type NarrationAsset,
} from "@/lib/exercise/narration";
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
import type { AckKey } from "@/lib/voice/confirmation";
import type { ExerciseAction } from "@/lib/voice/contract";
import type { Messages } from "@/messages";
import { Heading } from "@/components/Heading";
import { Icon } from "@/components/Icon";
import { ExerciseComplete } from "./ExerciseComplete";
import { ExerciseControls } from "./ExerciseControls";
import { ExerciseIllustration } from "./ExerciseIllustration";
import { useWakeLock } from "./useWakeLock";

export type VoiceActionResult = {
  ok: boolean;
  notice?: string;
  ack?: AckKey;
  /** True when active narration is playing so a redundant Bulbul ack does not interrupt it. */
  silent?: boolean;
};

export type ExercisePlayerHandle = {
  executeVoiceAction: (action: ExerciseAction) => VoiceActionResult;
  getExerciseId: () => string;
};

type Props = {
  exercise: ExerciseItem;
  lang: Lang;
  today: string;
  t: Messages;
  onExit: () => void;
  /** Imperative bridge for Kadam Saathi (safe across next/dynamic boundaries). */
  apiRef?: MutableRefObject<ExercisePlayerHandle | null>;
  /** Cancels any pending Kadam Saathi voice request immediately on manual Stop. */
  onCancelPendingVoice?: () => void;
  /** Opens/focuses the single unified Kadam Saathi microphone when available. */
  onRequestVoice?: () => void;
  voiceService?: VoiceService;
  /** Optional audio factory for deterministic tests using synthetic local fixtures. */
  createAudio?: (src: string) => AudioElementLike;
  /** Optional approved safety intro text per language (only for approved exercises). */
  approvedSafetyText?: Partial<Record<Lang, string>>;
};

export const ExercisePlayer = forwardRef<ExercisePlayerHandle, Props>(function ExercisePlayer(
  {
    exercise,
    lang,
    today,
    t,
    onExit,
    onCancelPendingVoice,
    onRequestVoice,
    apiRef,
    voiceService = defaultVoiceService,
    createAudio,
    approvedSafetyText,
  },
  ref,
) {
  const [state, dispatch] = useReducer(sessionReducer, INITIAL_SESSION_STATE);
  const [voiceMessage, setVoiceMessage] = useState<string>("");
  const [narrationStatus, setNarrationStatus] = useState<NarrationPlaybackStatus>("idle");
  const [decision, setDecision] = useState<"pending" | "logged" | "demo" | "declined" | "duplicate">("pending");
  const ex = t.exercise;
  const s = getBundle(lang).rooted.voice.saathi;

  // INSTRUCTION is also used between steps, so it cannot identify first launch.
  const [stage, setStage] = useState<"preview" | "intro" | "ready">("preview");
  const canInstruct = stage === "ready";
  const queueRef = useRef<NarrationAsset[]>([]);
  const playerRef = useRef<ExerciseAudioPlayer | null>(null);
  const activeStepRef = useRef<number>(0);
  const visitedStepsRef = useRef<Set<number>>(new Set([0]));
  const lastVoiceCmdRef = useRef<{ action: ExerciseAction; at: number } | null>(null);
  const audioOwnerRef = useRef<symbol>(Symbol("exercise-player"));

  // Reuse existing Wake Lock hook: active only while session is actively running.
  useWakeLock(state.status === "ACTIVE");

  // Keep a single audio controller for this player instance.
  useEffect(() => {
    const player = new ExerciseAudioPlayer({
      createAudio,
      callbacks: {
        onStatus: (next) => {
          setNarrationStatus(next);
          if (queueRef.current.length && (next === "unavailable" || next === "autoplay_blocked")) {
            // Keep failed safety playback retryable without unlocking the first step.
            queueRef.current = [];
            setStage("preview");
          }
        },
        onEnded: () => {
          // Advance only through an explicit start queue (e.g. approved safety -> step 0).
          // Audio ending NEVER auto-advances exercise steps or logs activity.
          const next = queueRef.current.shift();
          if (next) {
            setStage("ready");
            void player.play(next.src, 0);
          }
        },
      },
    });
    playerRef.current = player;
    const unregister = registerAudioStopper(audioOwnerRef.current, () => {
      queueRef.current = [];
      player.stopAndReset();
    });
    return () => {
      unregister();
      queueRef.current = [];
      player.stopAndReset();
      playerRef.current = null;
      voiceService.stopSpeaking();
    };
  }, [createAudio, voiceService]);

  // Initialize session cleanly when mounted or when the exercise changes.
  // ZERO narration plays before the user explicitly taps Start / Begin / Listen.
  useEffect(() => {
    queueRef.current = [];
    playerRef.current?.stopAndReset();
    setStage("preview");
    dispatch({ type: "START", exercise });
    setDecision("pending");
    setVoiceMessage("");
    activeStepRef.current = 0;
    visitedStepsRef.current = new Set([0]);
    lastVoiceCmdRef.current = null;
  }, [exercise]);

  // Transition STARTING -> INSTRUCTION on step 0 immediately after initialization.
  useEffect(() => {
    if (state.status === "STARTING") {
      dispatch({ type: "SHOW_INSTRUCTION" });
    }
  }, [state.status]);

  // Stop previous-language audio immediately if the app language changes mid-session.
  useEffect(() => {
    queueRef.current = [];
    playerRef.current?.stopAndReset();
    setVoiceMessage("");
  }, [lang]);

  // Keep local audio playbackRate synchronized with the slower toggle (1.0x vs 0.8x).
  useEffect(() => {
    playerRef.current?.setSlow(state.slower);
  }, [state.slower]);

  // Single guarded timer: only ticks while ACTIVE, always cleaned up on state change/unmount.
  useEffect(() => {
    if (!canInstruct || state.status !== "ACTIVE") return;
    const id = window.setInterval(() => {
      dispatch({ type: "TICK" });
    }, 1000);
    return () => window.clearInterval(id);
  }, [state.status, canInstruct]);

  const currentExercise = state.exercise ?? exercise;
  const step = currentExercise.steps[state.stepIndex] ?? currentExercise.steps[0];
  const totalSteps = currentExercise.steps.length;
  const progressPct = Math.round(((state.stepIndex + 1) / totalSteps) * 100);

  function stopNarration() {
    queueRef.current = [];
    playerRef.current?.stopAndReset();
  }

  async function playStepNarration(stepIndex: number) {
    const targetStep = currentExercise.steps[stepIndex];
    if (!canInstruct || !targetStep || !playerRef.current) return;
    stopAllAppAudio(audioOwnerRef.current);
    queueRef.current = [];
    const asset = resolveNarrationAsset(currentExercise, targetStep.id, lang, {
      safetyText: approvedSafetyText,
    });
    if (!asset) {
      setNarrationStatus("unavailable");
      return;
    }
    await playerRef.current.play(asset.src, 0);
  }

  async function startSessionNarration() {
    if (!playerRef.current) return;
    stopAllAppAudio(audioOwnerRef.current);
    const queue = resolveStartNarrationQueue(currentExercise, lang, approvedSafetyText);
    if (currentExercise.reviewStatus === "approved" && !queue.length) {
      setNarrationStatus("unavailable");
      return;
    }
    setStage(queue[0]?.kind === "safety" ? "intro" : "ready");
    dispatch({ type: "BEGIN_STEP" });
    const [first, ...rest] = queue;
    queueRef.current = rest;
    if (!first) {
      setNarrationStatus("unavailable");
      return;
    }
    await playerRef.current.play(first.src, 0);
  }

  async function handleSpeak() {
    if (!canInstruct) return;
    if (state.status === "PAUSED") {
      await playerRef.current?.repeat(true);
      return;
    }
    await playStepNarration(state.stepIndex);
  }

  function handleMicClick() {
    if (onRequestVoice) {
      onRequestVoice();
      return;
    }
    setVoiceMessage(ex.mockVoiceNote);
  }

  function handleBeginStep() {
    if (stage === "preview") {
      void startSessionNarration();
    } else if (canInstruct) {
      dispatch({ type: "BEGIN_STEP" });
      void playStepNarration(state.stepIndex);
    }
  }

  function handlePauseToggle() {
    if (stage === "preview") return;
    if (state.status === "PAUSED") {
      dispatch({ type: "RESUME" });
      void playerRef.current?.resume();
    } else if (state.status === "STARTING" || state.status === "INSTRUCTION") {
      handleBeginStep();
    } else {
      playerRef.current?.pause();
      voiceService.stopSpeaking();
      dispatch({ type: "PAUSE" });
    }
  }

  function handleRepeat() {
    if (!canInstruct) return;
    const stayPaused = state.status === "PAUSED";
    dispatch({ type: "REPEAT" });
    void playerRef.current?.repeat(stayPaused);
  }

  function handleNext() {
    if (!canInstruct) return;
    stopNarration();
    const nextIdx = activeStepRef.current + 1;
    dispatch({ type: "NEXT" });
    if (nextIdx < totalSteps) {
      activeStepRef.current = nextIdx;
      visitedStepsRef.current.add(nextIdx);
      void playStepNarration(nextIdx);
    }
  }

  function handlePrev() {
    if (!canInstruct) return;
    stopNarration();
    const prevIdx = Math.max(0, activeStepRef.current - 1);
    dispatch({ type: "PREVIOUS" });
    activeStepRef.current = prevIdx;
    void playStepNarration(prevIdx);
  }

  function handleSlowerToggle() {
    dispatch({ type: "SLOWER" });
  }

  function handleStop() {
    // Immediately cancel pending voice requests and stop all audio/timers.
    onCancelPendingVoice?.();
    stopNarration();
    voiceService.stopSpeaking();
    dispatch({ type: "STOP" });
  }

  const playerApi: ExercisePlayerHandle = {
    getExerciseId: () => currentExercise.id,
    executeVoiceAction(action: ExerciseAction): VoiceActionResult {
      // Stop is always allowed immediately (no confirmation, no duplicate cooldown blocking).
      if (action === "stop") {
        if (state.status !== "EXITED") {
          handleStop();
        }
        return { ok: true, notice: s.exStopped, ack: "exercise_stopped" };
      }

      if (state.status === "COMPLETED" || state.status === "EXITED" || state.status === "IDLE") {
        return { ok: false, notice: s.exCmdUnavailable, ack: "select_exercise_first" };
      }

      // Guard repeated identical voice commands from causing duplicate transitions.
      const now = Date.now();
      if (
        action !== "pause" &&
        action !== "resume" &&
        action !== "slower" &&
        lastVoiceCmdRef.current &&
        lastVoiceCmdRef.current.action === action &&
        now - lastVoiceCmdRef.current.at < 450
      ) {
        return { ok: true, silent: true };
      }
      lastVoiceCmdRef.current = { action, at: now };

      switch (action) {
        case "start":
          if (stage === "preview") {
            void startSessionNarration();
            return { ok: true, silent: true };
          }
          return { ok: true, silent: true };

        case "pause":
          if (stage === "preview") {
            return { ok: false, notice: s.exCmdUnavailable };
          }
          if (state.status === "PAUSED") {
            // Idempotent: stay paused cleanly.
            return { ok: true, notice: s.exPaused, ack: "exercise_paused" };
          }
          playerRef.current?.pause();
          voiceService.stopSpeaking();
          dispatch({ type: "PAUSE" });
          return { ok: true, notice: s.exPaused, ack: "exercise_paused" };

        case "resume":
          if (stage === "preview") {
            // Never start an unconfirmed exercise from a Resume command.
            return { ok: false, notice: s.exCmdUnavailable };
          }
          if (state.status === "PAUSED") {
            dispatch({ type: "RESUME" });
            void playerRef.current?.resume();
            return { ok: true, notice: s.exResumed, ack: "exercise_resumed", silent: true };
          }
          // Already playing — do NOT restart playback.
          return { ok: true, silent: true };

        case "repeat":
          if (!canInstruct) return { ok: false, notice: s.exCmdUnavailable };
          handleRepeat();
          return { ok: true, notice: s.exRepeating, ack: "exercise_repeating", silent: true };

        case "next": {
          if (!canInstruct) return { ok: false, notice: s.exCmdUnavailable };
          const isLast = state.stepIndex >= totalSteps - 1;
          if (isLast && visitedStepsRef.current.size < totalSteps) {
            // Prevent skipped steps from prematurely triggering completion via voice.
            return { ok: false, notice: s.exStepSkipped };
          }
          handleNext();
          return { ok: true, silent: true };
        }

        case "previous":
          if (!canInstruct) return { ok: false, notice: s.exCmdUnavailable };
          if (state.stepIndex <= 0) {
            return { ok: false, notice: s.exStepFirst };
          }
          handlePrev();
          return { ok: true, silent: true };

        case "slower":
          // Idempotent: repeating "go slower" keeps slow mode ON instead of toggling off.
          dispatch({ type: "SET_SLOWER", value: true });
          return { ok: true, notice: s.exSlowerOn, silent: true };

        case "help":
          dispatch({ type: "HELP" });
          return { ok: true, notice: s.exHelpHint, ack: "showing_help" };
      }
    },
  };

  useImperativeHandle(ref, () => playerApi);

  useEffect(() => {
    if (!apiRef) return;
    apiRef.current = playerApi;
    return () => {
      apiRef.current = null;
    };
  });

  function handleSimulateCommand(phrase: string) {
    try {
      const result = voiceService.simulateCommand(phrase, lang);
      if (!result.intent) {
        setVoiceMessage(ex.mockCommandUnknown(phrase));
        return;
      }
      if (stage === "preview" && result.intent !== "STOP" && result.intent !== "HELP") return;
      setVoiceMessage(ex.mockCommandHeard(phrase, result.intent));
      switch (result.intent) {
        case "NEXT":
          handleNext();
          break;
        case "PREVIOUS":
          handlePrev();
          break;
        case "REPEAT":
          handleRepeat();
          break;
        case "PAUSE":
          playerRef.current?.pause();
          voiceService.stopSpeaking();
          dispatch({ type: "PAUSE" });
          break;
        case "RESUME":
          if (state.status === "PAUSED") {
            dispatch({ type: "RESUME" });
            void playerRef.current?.resume();
          } else {
            handleBeginStep();
          }
          break;
        case "SLOWER":
          handleSlowerToggle();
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
    stopNarration();
    const outcome: { reason: "logged" | "demo" | "declined" | "already_logged" | "duplicate" } = {
      reason: "demo",
    };
    const saved = update((s) => {
      const res = applyConfirmedExerciseLog(s.logs, currentExercise, today, true, state.completionLogged);
      outcome.reason = res.reason;
      return { logs: res.logs };
    });
    if (!saved) return;
    dispatch({ type: "MARK_LOGGED" });
    setDecision(outcome.reason === "already_logged" ? "duplicate" : outcome.reason);
  }

  function handleConfirmNo() {
    stopNarration();
    dispatch({ type: "MARK_LOGGED" });
    setDecision("declined");
  }

  function handleExit() {
    stopNarration();
    onExit();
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
        onDone={handleExit}
      />
    );
  }

  const narrationNotice =
    narrationStatus === "playing"
      ? ex.narrationPlaying
      : narrationStatus === "paused"
        ? ex.narrationPaused
        : narrationStatus === "autoplay_blocked"
          ? ex.narrationAutoplayBlocked
          : narrationStatus === "unavailable"
            ? ex.narrationUnavailable
            : "";

  return (
    <main className="screen player-screen pb-36 lg:pb-24">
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
        aria-label={ex.stepOf(state.stepIndex + 1, totalSteps)}
        aria-valuemin={1}
        aria-valuemax={totalSteps}
        aria-valuenow={state.stepIndex + 1}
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

        {(stage === "preview" || state.status === "STARTING" || state.status === "INSTRUCTION") && (
          <button
            type="button"
            className="primary begin-step-btn"
            onClick={handleBeginStep}
          >
            <Icon name="play" size={24} />
            {ex.beginStep}
          </button>
        )}

        {narrationNotice && (
          <p className="voice-feedback" role="status">
            {narrationNotice}
          </p>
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
        started={stage !== "preview"}
        canInstruct={canInstruct}
        canPrev={state.stepIndex > 0}
        slower={state.slower}
        onSpeak={() => void handleSpeak()}
        onMic={handleMicClick}
        onPrev={handlePrev}
        onRepeat={handleRepeat}
        onPauseToggle={handlePauseToggle}
        onNext={handleNext}
        onSlowerToggle={handleSlowerToggle}
        onHelp={() => dispatch({ type: "HELP" })}
        onSimulateCommand={handleSimulateCommand}
      />
    </main>
  );
});
