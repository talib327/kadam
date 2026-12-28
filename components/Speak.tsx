"use client";
import { getBundle } from "@/lib/i18n/loadMessages";
import { BookOpen, ChevronLeft, Globe, HelpCircle, House, Mic, RotateCcw, Sprout, Square, UsersRound, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Screen } from "./BottomNav";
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
  type CommunityAction,
  type ConfirmDecision,
  type ExerciseAction,
  type NavTarget,
  type ProgressQuery,
  type StatusQuery,
  type TimerAction,
  type VoiceContext,
  type VoiceEntry,
} from "@/lib/voice/contract";
import { buildConfirmationText, type AckKey } from "@/lib/voice/confirmation";
import {
  clearConversation,
  createActivityConfirmSnapshot,
  createConversationState,
  doesActivityConfirmMatch,
  isConversationActive,
  updateConversation,
  type ActivityConfirmSnapshot,
  type ConversationState,
} from "@/lib/voice/conversation";
import { existingPipelineAdapter, type ConversationProvider } from "@/lib/voice/conversationAdapter";
import type { ConfirmationSnapshot } from "@/lib/exercise/voiceResolver";
import type { ExerciseCategory } from "@/lib/exercise/types";
import type { VoiceActionResult } from "./exercise/ExercisePlayer";
import {
  DEFAULT_SILENCE_CONFIG,
  startSilenceDetector,
  type SilenceDetectorHandle,
  type SilenceStopReason,
} from "@/lib/voice/silenceDetector";
import { fetchConfirmationAudio, fetchNavigationAckAudio } from "@/lib/voice/speakClient";

type Phase = "idle" | "busy" | "listening" | "confirm" | "progress" | "health" | "help" | "clarify" | "failed";
type FailureReason = "silence" | "unclear" | "mic_denied" | "rate_limited" | "unavailable" | "network";
type AudioState = "idle" | "loading" | "playing" | "ready" | "autoplay_blocked" | "unavailable";

const DUPLICATE_NAV_MS = 1000;

type Props = {
  lang: Lang;
  today: string;
  logs: Log[];
  currentScreen: Screen;
  voiceContext?: VoiceContext;
  contextKey?: string;
  confirmSnapshot?: ConfirmationSnapshot | null;
  provider?: ConversationProvider;
  cancelRef?: React.MutableRefObject<(() => void) | null>;
  triggerRef?: React.MutableRefObject<(() => void) | null>;
  home: () => void;
  onBack: () => void;
  onNavigate: (screen: Screen, activity?: Activity) => void;
  onExerciseDiscover?: (opts: { category?: ExerciseCategory | null; activity?: Activity | null; query?: string | null }) => VoiceActionResult;
  onExerciseSelect?: (opts: { category?: ExerciseCategory | null; activity?: Activity | null; position?: number | null; query?: string | null }) => VoiceActionResult;
  onExerciseConfirm?: (decision: ConfirmDecision, expected?: ConfirmationSnapshot | null) => VoiceActionResult;
  onExerciseControl?: (action: ExerciseAction) => VoiceActionResult;
  onCommunityAction?: (action: CommunityAction, activity?: Activity | null) => string | void;
  onTimerAction?: (action: TimerAction, activity?: Activity | null, targetMinutes?: number | null) => string | void;
  onStatusQuery?: (query: StatusQuery) => string | void;
  onCancelClearConfirm?: () => void;
};

export function Speak({
  lang,
  today,
  logs,
  currentScreen,
  voiceContext = "general",
  contextKey,
  confirmSnapshot = null,
  provider = existingPipelineAdapter,
  cancelRef,
  triggerRef,
  home,
  onBack,
  onNavigate,
  onExerciseDiscover,
  onExerciseSelect,
  onExerciseConfirm,
  onExerciseControl,
  onCommunityAction,
  onTimerAction,
  onStatusQuery,
  onCancelClearConfirm,
}: Props) {
  const t = getBundle(lang).messages;
  const r = getBundle(lang).rooted;
  const v = r.voice;
  const s = v.saathi;

  const [phase, setPhase] = useState<Phase>("idle");
  const [statusNotice, setStatusNotice] = useState("");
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

  // Strict single-session guard + short-lived in-memory conversation state (never persisted).
  const sessionIdRef = useRef(0);
  const contextKeyRef = useRef(contextKey ?? currentScreen);
  contextKeyRef.current = contextKey ?? currentScreen;
  const confirmSnapshotRef = useRef<ConfirmationSnapshot | null>(confirmSnapshot);
  confirmSnapshotRef.current = confirmSnapshot;
  const activityConfirmRef = useRef<ActivityConfirmSnapshot | null>(null);
  const activityNonceRef = useRef(0);
  const [listeningConfirm, setListeningConfirm] = useState(false);
  const convRef = useRef<ConversationState>(createConversationState(0));
  const [convActive, setConvActive] = useState(false);
  const convTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ackTokenRef = useRef(0);
  const lastNavRef = useRef<{ key: string; at: number } | null>(null);
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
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

  // Temporary in-memory audio (never persisted to localStorage/Cache/IndexedDB).
  const speakAbortRef = useRef<AbortController | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioBlobRef = useRef<Blob | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const ackUrlRef = useRef<string | null>(null);
  const ackAudioRef = useRef<HTMLAudioElement | null>(null);
  const ackAbortRef = useRef<AbortController | null>(null);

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

  function stopAckPlayback() {
    ackTokenRef.current += 1;
    ackAbortRef.current?.abort();
    ackAbortRef.current = null;
    const audio = ackAudioRef.current;
    ackAudioRef.current = null;
    if (audio) {
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
    }
    if (ackUrlRef.current) {
      URL.revokeObjectURL(ackUrlRef.current);
      ackUrlRef.current = null;
    }
  }

  function announceStatus(message: string) {
    if (statusTimerRef.current !== null) {
      clearTimeout(statusTimerRef.current);
      statusTimerRef.current = null;
    }
    setStatusNotice(message);
    statusTimerRef.current = setTimeout(() => {
      statusTimerRef.current = null;
      setStatusNotice("");
    }, 3200);
  }

  async function playNavigationAck(ack: AckKey) {
    // Never delay or block navigation on Bulbul TTS. Ignore stale acks via token.
    stopAckPlayback();
    const token = ackTokenRef.current;
    const controller = new AbortController();
    ackAbortRef.current = controller;
    try {
      const blob = await fetchNavigationAckAudio({ type: "navigation_ack", lang, ack }, controller.signal);
      if (ackTokenRef.current !== token || controller.signal.aborted || typeof Audio === "undefined") return;
      stopAllAppAudio(audioOwnerRef.current);
      const url = URL.createObjectURL(blob);
      ackUrlRef.current = url;
      const audio = new Audio(url);
      ackAudioRef.current = audio;
      audio.onended = () => {
        if (ackTokenRef.current === token) stopAckPlayback();
      };
      audio.onerror = () => {
        if (ackTokenRef.current === token) stopAckPlayback();
      };
      await audio.play();
    } catch {
      // Optional TTS gracefully degrades to visual feedback only.
      if (ackTokenRef.current === token) stopAckPlayback();
    }
  }

  function cleanupAudioSession() {
    speakAbortRef.current?.abort();
    speakAbortRef.current = null;
    cleanupAudioPlayback();
    stopAckPlayback();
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
    if (statusTimerRef.current !== null) {
      clearTimeout(statusTimerRef.current);
      statusTimerRef.current = null;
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
      stopAckPlayback();
      stopLocalSpeech();
    });
    return () => {
      unregister();
      abortAll();
    };
  }, []);

  useEffect(() => {
    if (cancelRef) cancelRef.current = close;
    if (triggerRef) triggerRef.current = () => { void record(); };
    return () => {
      if (cancelRef) cancelRef.current = null;
      if (triggerRef) triggerRef.current = null;
    };
  });

  function endConversation(announce = true) {
    if (convTimerRef.current !== null) {
      clearTimeout(convTimerRef.current);
      convTimerRef.current = null;
    }
    convRef.current = clearConversation(convRef.current.sessionId + 1);
    setConvActive(false);
    onCancelClearConfirm?.();
    if (announce) {
      announceStatus(s.convEnded);
      void playNavigationAck("conversation_ended");
    }
  }

  function setConversation(next: ConversationState) {
    if (convTimerRef.current !== null) {
      clearTimeout(convTimerRef.current);
      convTimerRef.current = null;
    }
    convRef.current = next;
    const active = isConversationActive(next);
    setConvActive(active);
    if (active) {
      convTimerRef.current = setTimeout(() => {
        convTimerRef.current = null;
        convRef.current = clearConversation(convRef.current.sessionId + 1);
        setConvActive(false);
      }, Math.max(0, next.expiresAt - Date.now()));
    }
  }

  function close() {
    abortAll();
    activityConfirmRef.current = null;
    setListeningConfirm(false);
    setPhase("idle");
    setEntries([]);
    setConfirmationText("");
    setProgressQuery(null);
    setReadUnavailable(false);
    setFailureReason("unclear");
  }

  function openActivityConfirm(sessionId: number, confirmEntries: VoiceEntry[]) {
    const nonce = ++activityNonceRef.current;
    activityConfirmRef.current = createActivityConfirmSnapshot(confirmEntries, sessionId, nonce);
    setListeningConfirm(false);
    setEntries(confirmEntries);
    setConfirmationText(buildConfirmationText(lang, confirmEntries));
    setPhase("confirm");
    void loadAndPlayConfirmation(sessionId, confirmEntries);
  }

  async function recordActivityConfirm() {
    const expectedSnapshot = activityConfirmRef.current;
    if (!expectedSnapshot || listeningConfirm || savingRef.current) return;
    if (!doesActivityConfirmMatch(expectedSnapshot, expectedSnapshot)) {
      announceStatus(s.exConfirmExpired);
      close();
      return;
    }
    stopAllAppAudio(audioOwnerRef.current);
    cleanupAudioSession();
    const controller = new AbortController();
    voiceAbortRef.current = controller;
    stoppedRef.current = false;
    stopReasonRef.current = "manual";
    setListeningConfirm(true);
    try {
      if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setListeningConfirm(false);
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (controller.signal.aborted || !doesActivityConfirmMatch(activityConfirmRef.current, expectedSnapshot)) {
        stream.getTracks().forEach((t) => t.stop());
        setListeningConfirm(false);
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
            try { recorder.stop(); } catch { /* ignore */ }
          }
        };
        maxTimerRef.current = setTimeout(() => triggerStop("max_duration"), 8_000);
        recorder.ondataavailable = (e) => { if (e.data?.size > 0) chunks.push(e.data); };
        recorder.onerror = () => reject(new Error("Recorder error"));
        recorder.onstop = () => resolve({ blob: new Blob(chunks, { type: recorder.mimeType || "audio/webm" }), reason: stopReasonRef.current });
        try { recorder.start(); } catch (err) { reject(err); return; }
        detectorRef.current = startSilenceDetector(stream, {
          onLevel: (level) => setAudioLevel(level),
          onSpeechStart: () => setSpeechDetected(true),
          onAutoStop: (reason) => triggerStop(reason),
        });
      });
      cleanupRecording();
      if (controller.signal.aborted || result.reason === "cancel" || result.reason === "initial_silence") {
        setListeningConfirm(false);
        return;
      }
      const res = await provider.submitTurn({
        audio: result.blob,
        lang,
        context: "confirm",
        pendingQuestion: "confirm_activity",
        signal: controller.signal,
      });
      if (controller.signal.aborted || !res.ok) {
        setListeningConfirm(false);
        return;
      }
      const heard = validateVoiceResponse(await res.json());
      setListeningConfirm(false);
      // Strict snapshot verification: stale/expired/replaced spoken Yes can NEVER save another activity!
      if (!doesActivityConfirmMatch(activityConfirmRef.current, expectedSnapshot)) {
        announceStatus(s.exConfirmExpired);
        return;
      }
      if (heard.intent === "health") {
        activityConfirmRef.current = null;
        setPhase("health");
        return;
      }
      if (heard.intent === "cancel") {
        activityConfirmRef.current = null;
        close();
        return;
      }
      if (heard.intent === "activity_confirm" && heard.decision === "yes") {
        save();
        return;
      }
      if (heard.intent === "activity_confirm" && heard.decision === "no") {
        activityConfirmRef.current = null;
        close();
        return;
      }
      announceStatus(s.clarify);
    } catch {
      cleanupRecording();
      setListeningConfirm(false);
    }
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

  function targetToScreen(target: NavTarget): { screen: Screen; ack: AckKey; label: string } {
    switch (target) {
      case "home":
        return { screen: "today", ack: "opening_home", label: v.openToday };
      case "exercise":
        return { screen: "exercise", ack: "opening_exercise", label: v.openLearn };
      case "learn":
        return { screen: "exercise", ack: "opening_learn", label: v.openLearn };
      case "groups":
        return { screen: "community", ack: "opening_groups", label: v.openGroups };
      case "plant":
        return { screen: "plant", ack: "opening_plant", label: s.openPlant };
      case "language_settings":
        return { screen: "settings", ack: "opening_settings", label: s.openLanguage };
    }
  }

  function performVoiceNavigation(target: NavTarget, activity?: Activity) {
    const { screen, ack, label } = targetToScreen(target);
    const dedupKey = `${screen}:${activity ?? ""}`;
    const now = Date.now();
    if (lastNavRef.current && lastNavRef.current.key === dedupKey && now - lastNavRef.current.at < DUPLICATE_NAV_MS) {
      close();
      return;
    }
    lastNavRef.current = { key: dedupKey, at: now };
    close();
    announceStatus(s.opening(label));
    if (screen !== currentScreen || activity) {
      onNavigate(screen, activity);
    }
    void playNavigationAck(ack);
  }

  async function record() {
    // Prevent duplicate microphone sessions while already active.
    if (phase === "busy" || phase === "listening" || phase === "confirm") return;
    // Stop any welcome greeting, read-aloud, or exercise narration so the mic does not capture it.
    stopAllAppAudio(audioOwnerRef.current);
    abortAll();
    const sessionId = sessionIdRef.current;
    const startContextKey = contextKeyRef.current;
    const startConfirmSnapshot = confirmSnapshotRef.current;
    const activeConv = isConversationActive(convRef.current) ? convRef.current : createConversationState(convRef.current.sessionId);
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
      const res = await provider.submitTurn({
        audio: result.blob,
        lang,
        context: voiceContext,
        pendingQuestion: activeConv.pendingQuestion,
        signal: controller.signal,
      });

      if (sessionIdRef.current !== sessionId || controller.signal.aborted || contextKeyRef.current !== startContextKey) return;

      if (!res.ok) {
        if (res.status === 429) setFailureReason("rate_limited");
        else if (res.status === 503) setFailureReason("unavailable");
        else setFailureReason("network");
        setPhase("failed");
        return;
      }

      const raw = await res.json();
      if (sessionIdRef.current !== sessionId || controller.signal.aborted || contextKeyRef.current !== startContextKey) return;

      const heard = validateVoiceResponse(raw);

      if (heard.intent === "silence") {
        setFailureReason("silence");
        setPhase("failed");
        return;
      }

      if (heard.intent === "help") {
        setPhase("help");
        void playNavigationAck("showing_help");
        return;
      }

      if (heard.intent === "clarify") {
        setPhase("clarify");
        void playNavigationAck("clarify");
        return;
      }

      if (heard.intent === "cancel") {
        // Strictly terminate the voice interaction, clear conversation & pending confirmation.
        // Never navigate, never consume history, never save an activity, never end an active exercise.
        endConversation(false);
        close();
        return;
      }

      // Multi-turn follow-up: user answered "For how many minutes?" for a pending activity log.
      if (
        heard.intent === "provide_duration" &&
        heard.minutes &&
        activeConv.pendingQuestion === "activity_duration" &&
        activeConv.pendingActivity &&
        activeConv.pendingDay
      ) {
        const entry: VoiceEntry = {
          activity: activeConv.pendingActivity,
          day: activeConv.pendingDay,
          minutes: heard.minutes,
          note: "",
        };
        setConversation(clearConversation(activeConv.sessionId + 1));
        openActivityConfirm(sessionId, [entry]);
        return;
      }

      if (heard.intent === "exercise_discover") {
        setConversation(
          updateConversation(activeConv, {
            activeTask: "exercise_discover",
            pendingQuestion: "which_exercise",
          }),
        );
        close();
        if (currentScreen !== "exercise") onNavigate("exercise", heard.activity ?? undefined);
        const result = onExerciseDiscover?.({
          category: heard.category ?? null,
          activity: heard.activity ?? null,
          query: heard.exerciseQuery ?? null,
        });
        if (result?.notice) announceStatus(result.notice);
        if (result?.ack && !result.silent) void playNavigationAck(result.ack);
        return;
      }

      if (heard.intent === "exercise_select") {
        close();
        const result = onExerciseSelect?.({
          category: heard.category ?? null,
          activity: heard.activity ?? null,
          position: heard.position ?? null,
          query: heard.exerciseQuery ?? null,
        });
        if (!result) {
          announceStatus(s.exNoActive);
          void playNavigationAck("select_exercise_first");
        } else {
          if (result.ok && result.ack === "confirm_start") {
            setConversation(
              updateConversation(activeConv, {
                activeTask: "exercise_discover",
                pendingQuestion: "confirm_exercise",
              }),
            );
          }
          if (result.notice) announceStatus(result.notice);
          if (result.ack && !result.silent) void playNavigationAck(result.ack);
        }
        return;
      }

      if (heard.intent === "exercise_confirm" && heard.decision) {
        close();
        // Enforce exact snapshot captured when recording started so delayed "Yes" cannot confirm another exercise.
        const result = onExerciseConfirm?.(heard.decision, startConfirmSnapshot);
        setConversation(clearConversation(activeConv.sessionId + 1));
        if (!result) {
          announceStatus(s.exConfirmExpired);
        } else {
          if (result.notice) announceStatus(result.notice);
          if (result.ack && !result.silent) void playNavigationAck(result.ack);
        }
        return;
      }

      if (heard.intent === "exercise_control" && heard.action) {
        close();
        if (heard.action === "start" && voiceContext === "confirm") {
          const result = onExerciseConfirm?.("yes", startConfirmSnapshot);
          setConversation(clearConversation(activeConv.sessionId + 1));
          if (!result) {
            announceStatus(s.exConfirmExpired);
          } else {
            if (result.notice) announceStatus(result.notice);
            if (result.ack && !result.silent) void playNavigationAck(result.ack);
          }
          return;
        }
        const result = onExerciseControl?.(heard.action);
        if (!result) {
          announceStatus(s.exNoActive);
          void playNavigationAck("select_exercise_first");
        } else {
          if (result.notice) announceStatus(result.notice);
          if (result.ack && !result.silent) void playNavigationAck(result.ack);
        }
        return;
      }

      if (heard.intent === "community_action" && heard.communityAction) {
        close();
        if (heard.communityAction === "stop_reading") {
          stopAllAppAudio(audioOwnerRef.current);
        }
        const notice = onCommunityAction?.(heard.communityAction, heard.activity ?? null);
        if (typeof notice === "string" && notice) announceStatus(notice);
        return;
      }

      if (heard.intent === "timer_control" && heard.timerAction) {
        close();
        const notice = onTimerAction?.(heard.timerAction, heard.activity ?? null, heard.minutes ?? null);
        if (typeof notice === "string" && notice) announceStatus(notice);
        return;
      }

      if (heard.intent === "status_query" && heard.statusQuery) {
        close();
        const notice = onStatusQuery?.(heard.statusQuery);
        if (typeof notice === "string" && notice) announceStatus(notice);
        return;
      }

      if (heard.intent === "back") {
        // Navigate back through bounded internal history inside Kadam.
        setConversation(clearConversation(activeConv.sessionId + 1));
        close();
        announceStatus(s.completed);
        onBack();
        void playNavigationAck("going_back");
        return;
      }

      if (heard.intent === "navigate" && heard.target) {
        if (heard.target === "exercise" && !heard.activity) {
          setConversation(
            updateConversation(activeConv, {
              activeTask: "exercise_discover",
              pendingQuestion: "which_exercise",
            }),
          );
          performVoiceNavigation("exercise");
          announceStatus(s.convAskExercise);
          void playNavigationAck("ask_which_exercise");
          return;
        }
        performVoiceNavigation(heard.target, heard.activity ?? undefined);
        return;
      }

      if (heard.intent === "health") {
        // Health safety always overrides active multi-turn conversation state.
        setConversation(clearConversation(activeConv.sessionId + 1));
        setPhase("health");
        return;
      }

      if (heard.intent === "find_guide") {
        performVoiceNavigation("learn", heard.activity ?? undefined);
        return;
      }

      if (heard.intent === "find_group") {
        if (!heard.activity) {
          setConversation(
            updateConversation(activeConv, {
              activeTask: "group_find",
              pendingQuestion: "which_group_activity",
            }),
          );
          performVoiceNavigation("groups");
          announceStatus(s.convAskGroup);
          void playNavigationAck("ask_which_group_activity");
          return;
        }
        setConversation(clearConversation(activeConv.sessionId + 1));
        performVoiceNavigation("groups", heard.activity);
        return;
      }

      if (heard.intent === "progress" && heard.query) {
        setProgressQuery(heard.query);
        setPhase("progress");
        return;
      }

      if (heard.intent === "log" && heard.entries.length > 0) {
        const deduped = deduplicateEntries(heard.entries);
        // Single activity logged today without duration: ask follow-up instead of inventing minutes.
        // Yesterday logs without minutes keep Phase 1/2 direct confirmation ("never invent durations").
        if (
          deduped.length === 1 &&
          deduped[0].day === "today" &&
          deduped[0].minutes === null &&
          !activeConv.pendingQuestion
        ) {
          setConversation(
            updateConversation(activeConv, {
              activeTask: "activity_log",
              pendingQuestion: "activity_duration",
              pendingActivity: deduped[0].activity,
              pendingDay: deduped[0].day,
            }),
          );
          close();
          announceStatus(`${s.convAskDuration} · ${s.convWaiting}`);
          void playNavigationAck("ask_activity_duration");
          return;
        }
        setConversation(clearConversation(activeConv.sessionId + 1));
        openActivityConfirm(sessionId, deduped);
        return;
      }

      setPhase("clarify");
      void playNavigationAck("clarify");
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
    // Synchronous guard prevents duplicate saves from rapid double-taps or repeated spoken Yes.
    if (savingRef.current || !entries.length) return;
    activityConfirmRef.current = null;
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

  function navigateManually(screen: Screen) {
    close();
    onNavigate(screen);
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
          : phase === "help"
            ? s.helpTitle
            : s.name;

  const quickNavGrid = (
    <>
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
        <button type="button" className="quiet" onClick={() => navigateManually("plant")}>
          <Sprout size={20} aria-hidden />
          <span>{s.openPlant}</span>
        </button>
        <button type="button" className="quiet" onClick={() => navigateManually("settings")}>
          <Globe size={20} aria-hidden />
          <span>{s.openLanguage}</span>
        </button>
        <button type="button" className="quiet" onClick={() => { close(); onBack(); }}>
          <ChevronLeft size={20} aria-hidden />
          <span>{s.goBack}</span>
        </button>
      </div>
    </>
  );

  return (
    <>
      {statusNotice && (
        <p role="status" aria-live="polite" className="design fixed right-4 bottom-35 z-20 rounded-xl border border-line bg-white px-3 py-2 text-sm font-bold text-green shadow-md sm:right-6 lg:bottom-22">
          {statusNotice}
        </p>
      )}
      {convActive && phase === "idle" && (
        <button
          type="button"
          className="design fixed right-38 bottom-19 z-20 inline-flex min-h-11 items-center rounded-full border border-line bg-white px-3 text-xs font-bold text-green shadow-sm sm:right-42 lg:bottom-7"
          onClick={() => endConversation(true)}
        >
          {s.convEndBtn}
        </button>
      )}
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

            {phase === "busy" && <p>{s.understanding}</p>}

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

                <button
                  type="button"
                  className="quiet"
                  aria-label={listeningConfirm ? r.listen : `${r.speak} (${s.name})`}
                  disabled={saving || listeningConfirm}
                  onClick={() => { void recordActivityConfirm(); }}
                >
                  <Mic size={18} aria-hidden />
                  <span>{listeningConfirm ? r.listen : r.speak}</span>
                </button>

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
                {quickNavGrid}
              </>
            )}

            {phase === "help" && (
              <>
                <p className="voice-nav-hint">
                  <HelpCircle size={18} aria-hidden className="mr-1 inline align-text-bottom" />
                  {voiceContext === "player" || voiceContext === "guide" ? s.exHelpHint : s.helpIntro}
                </p>
                <ul className="grid gap-1.5 rounded-xl bg-[#f4f7ef] p-3 text-sm text-ink">
                  <li>“{s.cmdHome}”</li>
                  <li>“{s.cmdExercise}”</li>
                  <li>“{s.cmdGroups}”</li>
                  <li>“{s.cmdPlant}”</li>
                  <li>“{s.cmdLearn}”</li>
                  <li>“{s.cmdLanguage}”</li>
                  <li>“{s.cmdBack}”</li>
                  <li>“{s.cmdLog}”</li>
                </ul>
                {quickNavGrid}
              </>
            )}

            {phase === "clarify" && (
              <>
                <p role="status">{s.clarify}</p>
                {quickNavGrid}
              </>
            )}

            {phase === "failed" && (
              <>
                <p role="status">{failureMessage()}</p>
                {quickNavGrid}
              </>
            )}

            <button type="button" className="quiet" onClick={close}>
              {phase === "confirm"
                ? r.no
                : phase === "progress" || phase === "health" || phase === "help"
                  ? v.close
                  : r.cancel}
            </button>
          </div>
        </Sheet>
      )}
    </>
  );
}
