"use client";
import { getBundle } from "@/lib/i18n/loadMessages";
import { BookOpen, House, Mic, RotateCcw, Square, UsersRound, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { AppTab } from "./BottomNav";
import { Sheet } from "./Movement";
import { Icon } from "./Icon";
import { Icon as DesignIcon } from "./design/art";
import { designText } from "./design/ui";
import { registerAudioStopper, stopAllAppAudio } from "@/lib/audioCoordinator";
import { LANGUAGE_CAPABILITIES } from "@/lib/i18n/capabilities";
import { formatNumber } from "@/lib/i18n/formatting";
import { addDays } from "@/lib/streak";
import { update } from "@/lib/store";
import type { Activity, Lang, Log } from "@/lib/types";
import {
  computeProgressValue,
  deduplicateEntries,
  validateVoiceResponse,
  type ProgressQuery,
  type VoiceEntry,
} from "@/lib/voice/contract";
import { buildConfirmationText } from "@/lib/voice/confirmation";
import {
  DEFAULT_SILENCE_CONFIG,
  startSilenceDetector,
  type SilenceDetectorHandle,
  type SilenceStopReason,
} from "@/lib/voice/silenceDetector";
import { fetchConfirmationAudio } from "@/lib/voice/speakClient";



type Phase = "idle" | "busy" | "listening" | "confirm" | "progress" | "health" | "failed";
type FailureReason = "silence" | "unclear" | "mic_denied" | "rate_limited" | "unavailable" | "network";
type AudioState = "idle" | "loading" | "playing" | "ready" | "autoplay_blocked" | "unavailable";

type Props = {
  lang: Lang;
  today: string;
  logs: Log[];
  home: () => void;
  onNavigate: (tab: AppTab, activity?: Activity) => void;
};

export function Speak({ lang, today, logs, home, onNavigate }: Props) {
  const t = getBundle(lang).messages;
  const r = getBundle(lang).rooted;
  const v = r.voice;

  const [phase, setPhase] = useState<Phase>("idle");
  const [speechDetected, setSpeechDetected] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [entries, setEntries] = useState<VoiceEntry[]>([]);
  const [confirmationText, setConfirmationText] = useState("");
  const [audioState, setAudioState] = useState<AudioState>("idle");
  const [progressQuery, setProgressQuery] = useState<ProgressQuery | null>(null);
  const [readingProgress, setReadingProgress] = useState(false);
  const [readUnavailable, setReadUnavailable] = useState(false);
  const [failureReason, setFailureReason] = useState<FailureReason>("unclear");
  const [saving, setSaving] = useState(false);

  // Strict single-session guard so stale callbacks/responses never mutate a newer session.
  const sessionIdRef = useRef(0);
  const savingRef = useRef(false);
  const audioOwnerRef = useRef<symbol>(Symbol("speak-voice"));
  const activeStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const detectorRef = useRef<SilenceDetectorHandle | null>(null);
  const maxTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopReasonRef = useRef<SilenceStopReason>("manual");
  const stoppedRef = useRef(false);
  const voiceAbortRef = useRef<AbortController | null>(null);

  // Temporary in-memory confirmation audio (never persisted to localStorage/Cache/IndexedDB).
  const speakAbortRef = useRef<AbortController | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioBlobRef = useRef<Blob | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  function stopLocalSpeech() {
    if (typeof window !== "undefined") {
      window.speechSynthesis?.cancel();
    }
    setReadingProgress(false);
  }

  function cleanupAudioPlayback() {
    const audio = audioElRef.current;
    audioElRef.current = null;
    if (audio) {
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
    }
  }

  function cleanupAudioSession() {
    speakAbortRef.current?.abort();
    speakAbortRef.current = null;
    cleanupAudioPlayback();
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    audioBlobRef.current = null;
    setAudioState("idle");
  }

  function cleanupRecording() {
    if (maxTimerRef.current !== null) {
      clearTimeout(maxTimerRef.current);
      maxTimerRef.current = null;
    }
    detectorRef.current?.stop();
    detectorRef.current = null;

    const recorder = recorderRef.current;
    recorderRef.current = null;
    if (recorder && recorder.state !== "inactive" && !stoppedRef.current) {
      stoppedRef.current = true;
      try {
        recorder.stop();
      } catch {
        // Ignore already-stopped recorder errors.
      }
    }

    if (activeStreamRef.current) {
      activeStreamRef.current.getTracks().forEach((track) => track.stop());
      activeStreamRef.current = null;
    }
    setAudioLevel(0);
    setSpeechDetected(false);
  }

  function abortAll() {
    sessionIdRef.current += 1;
    if (saveCloseTimerRef.current !== null) {
      clearTimeout(saveCloseTimerRef.current);
      saveCloseTimerRef.current = null;
    }
    voiceAbortRef.current?.abort();
    voiceAbortRef.current = null;
    stopReasonRef.current = "cancel";
    cleanupRecording();
    cleanupAudioSession();
    stopLocalSpeech();
    savingRef.current = false;
    setSaving(false);
  }

  useEffect(() => {
    const unregister = registerAudioStopper(audioOwnerRef.current, () => {
      cleanupAudioPlayback();
      stopLocalSpeech();
    });
    return () => {
      unregister();
      abortAll();
    };
  }, []);

  function close() {
    abortAll();
    setPhase("idle");
    setEntries([]);
    setConfirmationText("");
    setProgressQuery(null);
    setReadUnavailable(false);
    setFailureReason("unclear");
  }

  function manualStop() {
    if (stoppedRef.current) return;
    stopReasonRef.current = "manual";
    stoppedRef.current = true;
    detectorRef.current?.stop();
    detectorRef.current = null;
    if (maxTimerRef.current !== null) {
      clearTimeout(maxTimerRef.current);
      maxTimerRef.current = null;
    }
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch {
        // Ignore stop errors.
      }
    }
  }

  async function playBlob(blob: Blob, sessionId: number) {
    stopAllAppAudio(audioOwnerRef.current);
    cleanupAudioPlayback();
    if (!audioUrlRef.current) {
      audioUrlRef.current = URL.createObjectURL(blob);
    }
    if (typeof Audio === "undefined") {
      if (sessionIdRef.current === sessionId) setAudioState("unavailable");
      return;
    }
    const audio = new Audio(audioUrlRef.current);
    audioElRef.current = audio;
    setAudioState("playing");
    audio.onended = () => {
      if (sessionIdRef.current !== sessionId || audioElRef.current !== audio) return;
      audioElRef.current = null;
      setAudioState("ready");
    };
    audio.onerror = () => {
      if (sessionIdRef.current !== sessionId || audioElRef.current !== audio) return;
      audioElRef.current = null;
      setAudioState("unavailable");
    };
    try {
      await audio.play();
    } catch (err) {
      if (sessionIdRef.current !== sessionId || audioElRef.current !== audio) return;
      audioElRef.current = null;
      if (err instanceof DOMException && err.name === "NotAllowedError") {
        setAudioState("autoplay_blocked");
      } else {
        setAudioState("unavailable");
      }
    }
  }

  async function loadAndPlayConfirmation(sessionId: number, confirmEntries: VoiceEntry[]) {
    cleanupAudioSession();
    const controller = new AbortController();
    speakAbortRef.current = controller;
    setAudioState("loading");
    try {
      const blob = await fetchConfirmationAudio(
        {
          type: "activity_confirmation",
          lang,
          entries: confirmEntries.map((e) => ({
            activity: e.activity,
            day: e.day,
            minutes: e.minutes,
          })),
        },
        controller.signal,
      );
      if (sessionIdRef.current !== sessionId || controller.signal.aborted) return;
      audioBlobRef.current = blob;
      await playBlob(blob, sessionId);
    } catch {
      if (sessionIdRef.current !== sessionId || controller.signal.aborted) return;
      setAudioState("unavailable");
    }
  }

  function handleReplayOrStop() {
    const sessionId = sessionIdRef.current;
    if (audioState === "playing") {
      cleanupAudioPlayback();
      setAudioState("ready");
      return;
    }
    if (audioBlobRef.current) {
      // Reuse in-memory Blob for same-session replay — ZERO extra API requests.
      void playBlob(audioBlobRef.current, sessionId);
      return;
    }
    if (entries.length) {
      void loadAndPlayConfirmation(sessionId, entries);
    }
  }

  function handleReadProgress(text: string) {
    setReadUnavailable(false);
    if (readingProgress) {
      stopLocalSpeech();
      return;
    }
    // Uses only on-device voices matching the active language locale (zero network/API cost).
    const targetLocale = LANGUAGE_CAPABILITIES[lang].browserReadAloudLocale;
    const voice = targetLocale
      ? window.speechSynthesis
          ?.getVoices()
          .find((item) => item.localService && item.lang.toLowerCase().startsWith(targetLocale.slice(0, 2)))
      : undefined;
    if (!voice) {
      setReadUnavailable(true);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.onend = () => setReadingProgress(false);
    utterance.onerror = (e) => {
      setReadingProgress(false);
      if (!["interrupted", "canceled"].includes(e.error)) setReadUnavailable(true);
    };
    setReadingProgress(true);
    window.speechSynthesis.speak(utterance);
  }

  async function record() {
    // Prevent duplicate microphone sessions while already active.
    if (phase !== "idle" && phase !== "failed" && phase !== "progress" && phase !== "health") return;
    // Stop any welcome greeting, read-aloud, or exercise narration so the mic does not capture it.
    stopAllAppAudio(audioOwnerRef.current);
    abortAll();
    const sessionId = sessionIdRef.current;
    const controller = new AbortController();
    voiceAbortRef.current = controller;
    stoppedRef.current = false;
    stopReasonRef.current = "manual";
    setEntries([]);
    setConfirmationText("");
    setProgressQuery(null);
    setReadUnavailable(false);
    setFailureReason("unclear");
    setPhase("busy");

    try {
      if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setFailureReason("unavailable");
        setPhase("failed");
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (sessionIdRef.current !== sessionId || controller.signal.aborted) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      activeStreamRef.current = stream;

      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      const chunks: Blob[] = [];

      const result = await new Promise<{ blob: Blob; reason: SilenceStopReason }>((resolve, reject) => {
        const triggerStop = (reason: SilenceStopReason) => {
          if (stoppedRef.current) return;
          stoppedRef.current = true;
          stopReasonRef.current = reason;
          detectorRef.current?.stop();
          detectorRef.current = null;
          if (maxTimerRef.current !== null) {
            clearTimeout(maxTimerRef.current);
            maxTimerRef.current = null;
          }
          if (recorder.state !== "inactive") {
            try {
              recorder.stop();
            } catch {
              // Ignore already stopped error.
            }
          }
        };

        maxTimerRef.current = setTimeout(() => {
          const hadSpeech = detectorRef.current?.supported ? detectorRef.current.hasSpeech() : true;
          triggerStop(hadSpeech ? "max_duration" : "initial_silence");
        }, DEFAULT_SILENCE_CONFIG.maxRecordingMs);

        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunks.push(e.data);
        };
        recorder.onerror = () => {
          reject(new Error("Recorder error"));
        };
        recorder.onstop = () => {
          const mimeType = recorder.mimeType || "audio/webm";
          resolve({ blob: new Blob(chunks, { type: mimeType }), reason: stopReasonRef.current });
        };

        try {
          recorder.start();
        } catch (err) {
          reject(err);
          return;
        }

        setPhase("listening");

        // Attach local silence detector (gracefully skips if Web Audio is unsupported).
        detectorRef.current = startSilenceDetector(stream, {
          onLevel: (level) => {
            if (sessionIdRef.current === sessionId) setAudioLevel(level);
          },
          onSpeechStart: () => {
            if (sessionIdRef.current === sessionId) setSpeechDetected(true);
          },
          onAutoStop: (reason) => {
            if (sessionIdRef.current !== sessionId) return;
            triggerStop(reason);
          },
        });
      });

      // Fully release microphone & AudioContext BEFORE uploading or playing confirmation audio.
      cleanupRecording();

      if (sessionIdRef.current !== sessionId || controller.signal.aborted || result.reason === "cancel") {
        return;
      }

      // Never upload silent recordings when silence detection caught initial silence.
      if (result.reason === "initial_silence") {
        setFailureReason("silence");
        setPhase("failed");
        return;
      }

      setPhase("busy");
      const body = new FormData();
      body.append("audio", result.blob, "voice");
      body.append("lang", lang);

      const res = await fetch("/api/voice", {
        method: "POST",
        body,
        // Slightly above server's sequential 5s + 5s timeout for network headroom.
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(13000)]),
      });

      if (sessionIdRef.current !== sessionId || controller.signal.aborted) return;

      if (!res.ok) {
        if (res.status === 429) setFailureReason("rate_limited");
        else if (res.status === 503) setFailureReason("unavailable");
        else setFailureReason("network");
        setPhase("failed");
        return;
      }

      const raw = await res.json();
      if (sessionIdRef.current !== sessionId || controller.signal.aborted) return;

      const heard = validateVoiceResponse(raw);

      if (heard.intent === "silence") {
        setFailureReason("silence");
        setPhase("failed");
        return;
      }

      if (heard.intent === "help") {
        setFailureReason("unclear");
        setPhase("failed");
        return;
      }

      if (heard.intent === "health") {
        setPhase("health");
        return;
      }

      if (heard.intent === "find_guide") {
        close();
        onNavigate("exercise");
        return;
      }

      if (heard.intent === "find_group") {
        close();
        onNavigate("community", heard.activity ?? undefined);
        return;
      }

      if (heard.intent === "progress" && heard.query) {
        setProgressQuery(heard.query);
        setPhase("progress");
        return;
      }

      if (heard.intent === "log" && heard.entries.length > 0) {
        const deduped = deduplicateEntries(heard.entries);
        setEntries(deduped);
        setConfirmationText(buildConfirmationText(lang, deduped));
        setPhase("confirm");
        void loadAndPlayConfirmation(sessionId, deduped);
        return;
      }

      setFailureReason("unclear");
      setPhase("failed");
    } catch (err) {
      cleanupRecording();
      if (sessionIdRef.current !== sessionId || controller.signal.aborted) return;
      if (err instanceof DOMException && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError")) {
        setFailureReason("mic_denied");
      } else {
        setFailureReason("network");
      }
      setPhase("failed");
    }
  }

  function save() {
    // Synchronous guard prevents duplicate saves from rapid double-taps.
    if (savingRef.current || !entries.length) return;
    savingRef.current = true;
    setSaving(true);
    const at = Date.now();
    const toSave = deduplicateEntries(entries);
    const saved = update((s) => ({
      logs: [
        ...s.logs,
        ...toSave.map((e, i) => ({
          activity: e.activity,
          minutes: e.minutes ?? 0,
          date: e.day === "today" ? today : addDays(today, -1),
          at: at + i,
        })),
      ],
    }));
    if (!saved) {
      savingRef.current = false;
      setSaving(false);
      return;
    }
    // Stop confirmation audio immediately on Yes.
    cleanupAudioSession();
    // Keep dialog open briefly with disabled button so a rapid double-tap
    // cannot fall through onto an Undo button underneath.
    saveCloseTimerRef.current = setTimeout(() => {
      saveCloseTimerRef.current = null;
      close();
      home();
    }, 180);
  }

  function failureMessage(): string {
    switch (failureReason) {
      case "silence":
        return v.silence;
      case "mic_denied":
        return v.micDenied;
      case "rate_limited":
        return v.rateLimited;
      case "unavailable":
        return v.serviceUnavailable;
      case "network":
        return v.networkError;
      default:
        return v.unableToHear;
    }
  }

  function navigateManually(tab: AppTab) {
    close();
    onNavigate(tab);
  }

  const progressText = progressQuery
    ? (() => {
        const value = computeProgressValue(logs, today, progressQuery);
        if (progressQuery === "active_days_this_week") return v.progressWeek(value);
        if (progressQuery === "current_streak") return v.progressStreak(value);
        return v.progressMinutesToday(value);
      })()
    : "";

  const dialogTitle =
    phase === "confirm"
      ? r.confirm
      : phase === "progress"
        ? v.progressTitle
        : phase === "health"
          ? t.safetyTitle
          : r.speak;

  return (
    <>
      <button type="button" aria-label={r.speak} className="design voice-trigger fixed right-4 bottom-19 z-20 inline-flex min-h-13 items-center gap-2 rounded-full bg-green px-4 text-sm font-bold text-white shadow-[0_5px_18px_#1d3e3140] hover:bg-[#173b2a] sm:right-6 lg:bottom-6" onClick={record}>
        <DesignIcon name="mic" size={19}/>
        <span>{designText(lang).voiceHelp}</span>
      </button>
      {phase !== "idle" && (
        <Sheet closeLabel={t.back} title={dialogTitle} close={close}>
          <div className="voice-body" aria-live="polite">
            {phase === "listening" && (
              <>
                <div className="wave" aria-hidden>
                  {[1, 2, 3, 4, 5, 6, 7].map((i) => (
                    <i
                      key={i}
                      style={{
                        animationDelay: i * -0.15 + "s",
                        transform: audioLevel > 0 ? `scaleY(${0.3 + audioLevel * 0.9})` : undefined,
                      }}
                    />
                  ))}
                </div>
                <div
                  className="voice-meter"
                  role="progressbar"
                  aria-label={r.listen}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(audioLevel * 100)}
                >
                  <div className="voice-meter-fill" style={{ width: `${Math.round(audioLevel * 100)}%` }} />
                </div>
                <p className="voice-state">
                  <Mic size={18} aria-hidden />
                  <span>{speechDetected ? v.speechDetected : r.listen}</span>
                </p>
                <button type="button" className="primary" onClick={manualStop}>
                  <Square aria-hidden />
                  {t.exercise.stop}
                </button>
              </>
            )}

            {phase === "busy" && <p>{r.wait}</p>}

            {phase === "confirm" && (
              <>
                {entries.map((e, i) => (
                  <p className="entry" key={`${e.activity}-${e.day}-${e.minutes ?? "none"}-${i}`}>
                    <Icon name={e.activity} size={28} />
                    <span>
                      {t.activity[e.activity]} · {e.day === "today" ? t.today : r.yesterday}
                      {e.minutes !== null ? ` · ${formatNumber(e.minutes, lang)} ${r.min}` : ""}
                    </span>
                  </p>
                ))}
                {confirmationText && <p className="voice-confirmation-text">{confirmationText}</p>}

                <div className="voice-audio-controls">
                  {audioState !== "unavailable" && (
                    <button
                      type="button"
                      className="quiet"
                      disabled={audioState === "loading"}
                      onClick={handleReplayOrStop}
                      aria-pressed={audioState === "playing"}
                    >
                      {audioState === "playing" ? <Square size={18} aria-hidden /> : <RotateCcw size={18} aria-hidden />}
                      <span>{audioState === "playing" ? v.stopAudio : v.replay}</span>
                    </button>
                  )}
                  {audioState === "playing" && (
                    <span className="voice-audio-status" role="status">
                      <Volume2 size={16} aria-hidden />
                      {v.playingConfirmation}
                    </span>
                  )}
                  {audioState === "autoplay_blocked" && (
                    <span className="voice-audio-status" role="status">
                      {v.tapToPlay}
                    </span>
                  )}
                  {audioState === "unavailable" && (
                    <span className="voice-audio-status" role="status">
                      {v.audioUnavailable}
                    </span>
                  )}
                </div>

                <button type="button" className="primary" disabled={saving} onClick={save}>
                  {r.yes}
                </button>
              </>
            )}

            {phase === "progress" && (
              <>
                <p className="voice-answer">{progressText}</p>
                <button
                  type="button"
                  className="quiet"
                  aria-pressed={readingProgress}
                  onClick={() => handleReadProgress(progressText)}
                >
                  {readingProgress ? <Square size={18} aria-hidden /> : <Volume2 size={18} aria-hidden />}
                  <span>{readingProgress ? v.stopReading : v.listenAnswer}</span>
                </button>
                {readUnavailable && (
                  <p className="voice-audio-status" role="status">
                    {r.unavailable}
                  </p>
                )}
              </>
            )}

            {phase === "health" && (
              <>
                <p className="demo-banner" role="note">
                  {t.safety}
                </p>
                <p className="voice-nav-hint">{v.manualNavHint}</p>
                <div className="voice-nav-grid">
                  <button type="button" className="quiet" onClick={() => navigateManually("today")}>
                    <House size={20} aria-hidden />
                    <span>{v.openToday}</span>
                  </button>
                  <button type="button" className="quiet" onClick={() => navigateManually("community")}>
                    <UsersRound size={20} aria-hidden />
                    <span>{v.openGroups}</span>
                  </button>
                  <button type="button" className="quiet" onClick={() => navigateManually("exercise")}>
                    <BookOpen size={20} aria-hidden />
                    <span>{v.openLearn}</span>
                  </button>
                </div>
              </>
            )}

            {phase === "failed" && (
              <>
                <p role="status">{failureMessage()}</p>
                <p className="voice-nav-hint">{v.manualNavHint}</p>
                <div className="voice-nav-grid">
                  <button type="button" className="quiet" onClick={() => navigateManually("today")}>
                    <House size={20} aria-hidden />
                    <span>{v.openToday}</span>
                  </button>
                  <button type="button" className="quiet" onClick={() => navigateManually("community")}>
                    <UsersRound size={20} aria-hidden />
                    <span>{v.openGroups}</span>
                  </button>
                  <button type="button" className="quiet" onClick={() => navigateManually("exercise")}>
                    <BookOpen size={20} aria-hidden />
                    <span>{v.openLearn}</span>
                  </button>
                </div>
              </>
            )}

            <button type="button" className="quiet" onClick={close}>
              {phase === "confirm"
                ? r.no
                : phase === "progress" || phase === "health"
                  ? v.close
                  : r.cancel}
            </button>
          </div>
        </Sheet>
      )}
    </>
  );
}
