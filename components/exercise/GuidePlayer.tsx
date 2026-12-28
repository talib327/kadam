"use client";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { registerAudioStopper, stopAllAppAudio } from "@/lib/audioCoordinator";
import { getBundle } from "@/lib/i18n/loadMessages";
import { formatTimer } from "@/lib/exercise/session";
import type { GuideMove } from "@/lib/exercise/guideTypes";
import {
  clearGuideTimer,
  getCappedMinutes,
  getElapsedSeconds,
  loadGuideTimer,
  pauseGuideTimer,
  resumeGuideTimer,
  saveGuideTimer,
  setGuideTimerLine,
  startGuideTimer,
  type PersistedGuideTimer,
} from "@/lib/exercise/timer";
import { update } from "@/lib/store";
import { todayInIndia } from "@/lib/streak";
import type { Lang } from "@/lib/types";
import type { ExerciseAction } from "@/lib/voice/contract";
import { PROVISIONAL_GUIDES } from "@/lib/exercise/guides";
import type { VoiceActionResult } from "./ExercisePlayer";
import { GuideFrame } from "./GuideFrame";
import { Heading } from "@/components/Heading";
import { Icon } from "@/components/Icon";
import { useWakeLock } from "./useWakeLock";

export type GuidePlayerHandle = {
  executeVoiceAction: (action: ExerciseAction) => VoiceActionResult;
};

type Props = {
  move: GuideMove;
  lang: Lang;
  onExit: () => void;
};

type PlayPhase = "preview" | "playing" | "paused" | "finished";

export const GuidePlayer = forwardRef<GuidePlayerHandle, Props>(function GuidePlayer(
  { move, lang, onExit },
  ref,
) {
  const lt = getBundle(lang).learn;
  const s = getBundle(lang).rooted.voice.saathi;
  const [phase, setPhase] = useState<PlayPhase>("preview");
  const [timer, setTimer] = useState<PersistedGuideTimer | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [audioUnavailable, setAudioUnavailable] = useState(false);
  const [drawingFailed, setDrawingFailed] = useState(false);
  const [loggedMinutes, setLoggedMinutes] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const pauseTimeoutRef = useRef<number | null>(null);
  const audioOwnerRef = useRef<symbol>(Symbol("guide-player"));

  const wakeLocked = useWakeLock(phase === "playing");

  // Restore paused or running guide timer on reload so phone lock never loses elapsed time.
  useEffect(() => {
    const saved = loadGuideTimer(move.id);
    if (saved) {
      setTimer(saved);
      setElapsed(getElapsedSeconds(saved));
      setPhase(saved.pausedAtMs !== null ? "paused" : "playing");
    } else {
      setTimer(null);
      setElapsed(0);
      setPhase("preview");
    }
    setDrawingFailed(false);
    setAudioUnavailable(false);
    setLoggedMinutes(null);
  }, [move.id]);

  // Display clock updates every second while playing; actual math uses timestamps.
  useEffect(() => {
    if (phase !== "playing" || !timer) return;
    setElapsed(getElapsedSeconds(timer));
    const id = window.setInterval(() => {
      setElapsed(getElapsedSeconds(timer));
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, timer]);

  function stopAudio() {
    if (pauseTimeoutRef.current !== null) {
      window.clearTimeout(pauseTimeoutRef.current);
      pauseTimeoutRef.current = null;
    }
    const audio = audioRef.current;
    audioRef.current = null;
    window.speechSynthesis?.cancel();
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
  }

  function playLineAudio(lineIndex: number) {
    stopAllAppAudio(audioOwnerRef.current);
    stopAudio();
    const line = move.lines[lineIndex];
    if (!line) return;
    setAudioUnavailable(false);

    if (move.reviewStatus === "demo") {
      // Only read the existing demo text. Reviewed releases use the supplied static files.
      const voice = window.speechSynthesis
        ?.getVoices()
        .find((v) => v.localService && v.lang.startsWith(lang));
      if (!voice) {
        setAudioUnavailable(true);
        return;
      }
      const utterance = new SpeechSynthesisUtterance(line.text[lang]);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
      return;
    }
    if (typeof Audio === "undefined") {
      setAudioUnavailable(true);
      return;
    }

    const audio = new Audio(line.audioFile[lang]);
    audioRef.current = audio;
    audio.onerror = () => {
      if (audioRef.current === audio) setAudioUnavailable(true);
    };
    audio.onended = () => {
      if (audioRef.current !== audio) return;
      pauseTimeoutRef.current = window.setTimeout(() => {
        if (lineIndex < move.lines.length - 1) {
          goToLine(lineIndex + 1, true);
        }
      }, line.pauseAfterMs);
    };
    void audio.play().catch(() => {
      if (audioRef.current === audio) setAudioUnavailable(true);
    });
  }

  useEffect(() => {
    const unregister = registerAudioStopper(audioOwnerRef.current, () => {
      stopAudio();
    });
    return () => {
      unregister();
      stopAudio();
    };
  }, []);

  function goToLine(nextIndex: number, autoPlay: boolean) {
    const clamped = Math.max(0, Math.min(move.lines.length - 1, nextIndex));
    setDrawingFailed(false);
    setTimer((prev) => {
      if (!prev) return prev;
      const updated = setGuideTimerLine(prev, clamped);
      saveGuideTimer(updated);
      return updated;
    });
    if (autoPlay) playLineAudio(clamped);
  }

  function handleStart() {
    const started = startGuideTimer(move.id);
    saveGuideTimer(started);
    setTimer(started);
    setElapsed(0);
    setPhase("playing");
    playLineAudio(0);
  }

  function handlePause() {
    stopAudio();
    if (!timer) return;
    const paused = pauseGuideTimer(timer);
    saveGuideTimer(paused);
    setTimer(paused);
    setElapsed(getElapsedSeconds(paused));
    setPhase("paused");
  }

  function handleResume() {
    if (!timer) return;
    const resumed = resumeGuideTimer(timer);
    saveGuideTimer(resumed);
    setTimer(resumed);
    setPhase("playing");
    playLineAudio(resumed.lineIndex);
  }

  function handleRepeat() {
    if (!timer) return;
    if (phase === "paused") {
      const resumed = resumeGuideTimer(timer);
      saveGuideTimer(resumed);
      setTimer(resumed);
      setPhase("playing");
      playLineAudio(resumed.lineIndex);
      return;
    }
    playLineAudio(timer.lineIndex);
  }

  function handleFinish() {
    stopAudio();
    if (timer && timer.lineIndex === move.lines.length - 1 && move.reviewStatus === "approved") {
      const minutes = getCappedMinutes(timer);
      const today = todayInIndia(new Date(timer.startedAtMs));
      const saved = update((s) => ({ logs: [...s.logs, { activity: "yoga", date: today, minutes, at: Date.now() }] }));
      if (!saved) return;
      setLoggedMinutes(minutes);
    } else {
      setLoggedMinutes(null);
    }
    clearGuideTimer();
    setPhase("finished");
  }

  function handleBack() {
    stopAudio();
    clearGuideTimer();
    onExit();
  }

  useImperativeHandle(ref, () => ({
    executeVoiceAction(action: ExerciseAction): VoiceActionResult {
      if (action === "stop") {
        handleBack();
        return { ok: true, notice: s.exStopped, ack: "exercise_stopped" };
      }
      if (phase === "finished") return { ok: false, notice: s.exCmdUnavailable };
      switch (action) {
        case "start":
          if (phase === "preview") {
            handleStart();
            return { ok: true, silent: true };
          }
          return { ok: true, silent: true };
        case "pause":
          if (phase === "preview") return { ok: false, notice: s.exCmdUnavailable };
          if (phase === "paused") return { ok: true, notice: s.exPaused, ack: "exercise_paused" };
          handlePause();
          return { ok: true, notice: s.exPaused, ack: "exercise_paused" };
        case "resume":
          if (phase === "preview") return { ok: false, notice: s.exCmdUnavailable };
          if (phase === "paused") {
            handleResume();
            return { ok: true, notice: s.exResumed, ack: "exercise_resumed", silent: true };
          }
          return { ok: true, silent: true };
        case "repeat":
          if (phase === "preview") return { ok: false, notice: s.exCmdUnavailable };
          handleRepeat();
          return { ok: true, notice: s.exRepeating, ack: "exercise_repeating", silent: true };
        case "next": {
          if (phase === "preview" || !timer) return { ok: false, notice: s.exCmdUnavailable };
          if (timer.lineIndex >= move.lines.length - 1) return { ok: false, notice: s.exCmdUnavailable };
          goToLine(timer.lineIndex + 1, phase === "playing");
          return { ok: true, silent: true };
        }
        case "previous": {
          if (phase === "preview" || !timer) return { ok: false, notice: s.exCmdUnavailable };
          if (timer.lineIndex <= 0) return { ok: false, notice: s.exStepFirst };
          goToLine(timer.lineIndex - 1, phase === "playing");
          return { ok: true, silent: true };
        }
        case "slower":
          return { ok: false, notice: s.exCmdUnavailable };
        case "help":
          return { ok: true, notice: s.exHelpHint, ack: "showing_help" };
      }
    },
  }));

  const lineIndex = timer?.lineIndex ?? 0;
  const currentLine = move.lines[lineIndex] ?? move.lines[0];
  const currentDrawing = move.drawings.find((d) => d.id === currentLine.drawingId) ?? move.drawings[0];

  if (phase === "finished") {
    return (
      <main className="screen player-screen">
        <Heading>{lt.doneTitle}</Heading>
        <div className="complete-card">
          <p className="complete-name">{move.title[lang]}</p>
          <p className="complete-time">
            {lt.elapsedLabel}: <strong>{formatTimer(elapsed)}</strong>
          </p>
          <p className={loggedMinutes ? "feedback success" : "demo-banner"} role="status">
            {loggedMinutes ? lt.finishApprovedNote(loggedMinutes) : lt.finishDemoNote}
          </p>
        </div>
        <button type="button" className="primary bottom" onClick={onExit}>
          {lt.backBtn}
        </button>
      </main>
    );
  }

  return (
    <main className="screen player-screen pb-36 lg:pb-24">
      <header className="player-top">
        <div className="player-title-group">
          {phase !== "preview" && (
            <p className="player-step-label">{lt.stepOf(lineIndex + 1, move.lines.length)}</p>
          )}
          <Heading>{move.title[lang]}</Heading>
        </div>
        <button type="button" className="quiet" onClick={handleBack}>
          {lt.backBtn}
        </button>
      </header>

      <section className="player-stage" aria-live="polite">
        <div className="stage-meta">
          {move.reviewStatus === "demo" && <span className="demo-badge">{lt.awaitingBadge}</span>}
          <span className="status-pill">
            {move.posture === "seated" ? lt.postureSeated : lt.postureStandingChair}
          </span>
          {wakeLocked && <span className="status-pill">{lt.wakeLockActive}</span>}
        </div>

        <div
          className="player-progress"
          role="progressbar"
          aria-label={move.title[lang]}
          aria-valuemin={0}
          aria-valuemax={move.lines.length}
          aria-valuenow={phase === "preview" ? 0 : lineIndex + 1}
        >
          <div
            className="player-progress-fill"
            style={{ width: (phase === "preview" ? 0 : ((lineIndex + 1) * 100) / move.lines.length) + "%" }}
          />
        </div>
        {move.reviewStatus === "demo" && (
          <div className="design guide-frame overflow-hidden rounded-2xl">
            <GuideFrame lang={lang} variant={Math.max(0, PROVISIONAL_GUIDES.indexOf(move))} step={lineIndex % 3}/>
          </div>
        )}
        {move.reviewStatus === "approved" && (
        <div className="exercise-illustration hero" style={{ padding: 14, textAlign: "center" }}>
          {!drawingFailed ? (
            <img
              src={currentDrawing.src}
              alt={currentDrawing.alt[lang]}
              onError={() => setDrawingFailed(true)}
              style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }}
            />
          ) : (
            <p className="note" style={{ margin: 0, maxWidth: 320 }}>
              {lt.drawingPending}
            </p>
          )}
        </div>
        )}

      </section>
      <section className="guide-content" aria-live="polite">
        {phase === "preview" ? (
          <>
            <p className="demo-banner" role="note">
              <strong>{lt.safetyTitle}:</strong> {move.lines[0].text[lang]}
            </p>
            <p className="player-instruction">{move.summary[lang]}</p>
            <button type="button" className="primary begin-step-btn" onClick={handleStart}>
              <Icon name="play" size={24} />
              {lt.startBtn}
            </button>
          </>
        ) : (
          <>
            <p
              className={currentLine.isSafetyLine ? "demo-banner" : "player-instruction"}
              role={currentLine.isSafetyLine ? "note" : undefined}
            >
              {currentLine.text[lang]}
            </p>

            <div className="timer-box">
              <span className="timer-label">{lt.elapsedLabel}</span>
              <output className="timer-value" aria-live="off">
                {formatTimer(elapsed)}
              </output>
            </div>

            {phase === "paused" && (
              <p className="paused-banner" role="status">
                {lt.pausedNotice}
              </p>
            )}

            {audioUnavailable && (
              <p className="voice-feedback" role="status">
                {lt.audioMissing}
              </p>
            )}

            <div className="control-grid">
              <button
                type="button"
                className="ctrl-btn primary-ctrl"
                onClick={phase === "paused" ? handleResume : handlePause}
              >
                <Icon name={phase === "paused" ? "play" : "pause"} size={28} />
                <span>{phase === "paused" ? lt.resumeBtn : lt.pauseBtn}</span>
              </button>

              <button type="button" className="ctrl-btn" onClick={handleRepeat}>
                <Icon name="repeat" size={26} />
                <span>{lt.repeatBtn}</span>
              </button>
            </div>

            {lineIndex < move.lines.length - 1 && (
              <button
                type="button"
                className="quiet"
                onClick={() => goToLine(lineIndex + 1, phase === "playing")}
              >
                <Icon name="next" size={24} />
                <span>{lt.nextBtn}</span>
              </button>
            )}

            <button
              type="button"
              className="primary"
              disabled={move.reviewStatus === "approved" && lineIndex !== move.lines.length - 1}
              onClick={handleFinish}
            >
              <Icon name="check" size={24} />
              {lt.finishBtn}
            </button>
          </>
        )}
      </section>
    </main>
  );
});
