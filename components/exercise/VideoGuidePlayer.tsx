"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { ArrowLeft, Maximize2, Pause, Play, RotateCcw, ShieldAlert, Square } from "lucide-react";
import { registerAudioStopper, stopAllAppAudio } from "@/lib/audioCoordinator";
import {
  findActiveReviewedStep,
  getVideoGuideDisplayName,
  isVideoGuideAudioLangSupported,
  type VideoGuide,
  type VideoGuideAudioLang,
  type VideoGuideStepSlot,
} from "@/lib/exercise/videoGuides";
import { formatDurationMMSS } from "@/lib/i18n/formatting";
import { LANGUAGE_NAMES } from "@/lib/i18n/languages";
import type { Lang } from "@/lib/types";
import type { ExerciseAction } from "@/lib/voice/contract";
import { BATCH4_MESSAGES } from "@/messages/batch4";
import { BATCH45_MESSAGES } from "@/messages/batch45";
import type { VoiceActionResult } from "./ExercisePlayer";

export type VideoGuidePlayerHandle = {
  getGuideId: () => string;
  executeVoiceAction: (action: ExerciseAction) => VoiceActionResult;
};

type Props = {
  guide: VideoGuide;
  uiLang: Lang;
  safetyText: string;
  /** Allowlisted dev-review or future approved public URLs. */
  mediaUrls?: Partial<Record<VideoGuideAudioLang, string>>;
  posterUrl?: string;
  /** Optional verified step metadata (undefined while timestamps are pending). */
  syntheticSteps?: readonly VideoGuideStepSlot[];
  onBack: () => void;
};

/**
 * Illustrated Video Guide Player (Batch 4.5).
 * - Actual local MP4 playback with HTTP Range seeking in authorized dev-review mode.
 * - Zero autoplay, preload="none", zero activity credit, zero streak/plant growth.
 * - Coordinates with audioCoordinator so video audio never overlaps Bulbul/welcome/mic.
 * - Never silently falls back to another narration language for the 8 unsupported languages.
 */
export const VideoGuidePlayer = forwardRef<VideoGuidePlayerHandle, Props>(
  function VideoGuidePlayer(
    { guide, uiLang, safetyText, mediaUrls, posterUrl, syntheticSteps, onBack },
    ref,
  ) {
    const b4 = BATCH4_MESSAGES[uiLang];
    const b45 = BATCH45_MESSAGES[uiLang];
    const [selectedLang, setSelectedLang] = useState<VideoGuideAudioLang | null>(
      isVideoGuideAudioLangSupported(uiLang) ? uiLang : null,
    );
    const [playing, setPlaying] = useState(false);
    const [slower, setSlower] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [error, setError] = useState(false);
    const [voiceNotice, setVoiceNotice] = useState("");
    const videoRef = useRef<HTMLVideoElement>(null);
    const ownerRef = useRef<symbol>(Symbol("kadam-video-guide"));
    const playTokenRef = useRef(0);

    const activeSrc = selectedLang ? mediaUrls?.[selectedLang] : undefined;
    const steps = syntheticSteps ?? guide.orderedSteps;
    const activeStep = findActiveReviewedStep(steps, currentTime);

    function applyPlaybackRate(rate: number) {
      const v = videoRef.current;
      if (!v) return;
      v.playbackRate = rate;
      if ("preservesPitch" in v) {
        (v as HTMLVideoElement & { preservesPitch: boolean }).preservesPitch = true;
      }
    }

    function stopVideo() {
      playTokenRef.current += 1;
      const v = videoRef.current;
      if (v) {
        v.pause();
        v.currentTime = 0;
      }
      setPlaying(false);
      setCurrentTime(0);
    }

    function startPlayback() {
      const v = videoRef.current;
      if (!v || !activeSrc) {
        setVoiceNotice(b45.voiceUnavailable);
        return false;
      }
      stopAllAppAudio(ownerRef.current);
      setError(false);
      setVoiceNotice("");
      const token = ++playTokenRef.current;
      applyPlaybackRate(slower ? 0.8 : 1);
      void v
        .play()
        .then(() => {
          if (playTokenRef.current !== token) {
            v.pause();
          }
        })
        .catch((err: unknown) => {
          if (playTokenRef.current !== token) return;
          if (err instanceof DOMException && err.name === "AbortError") return;
          setError(true);
        });
      return true;
    }

    // Stop cleanly when another audio owner (e.g. mic, welcome, Bulbul) starts or on unmount.
    useEffect(() => {
      const unregister = registerAudioStopper(ownerRef.current, () => {
        playTokenRef.current += 1;
        videoRef.current?.pause();
        setPlaying(false);
      });
      return () => {
        unregister();
        playTokenRef.current += 1;
        videoRef.current?.pause();
      };
    }, []);

    // Keep selected language aligned if user switches app UI language.
    useEffect(() => {
      stopVideo();
      setSelectedLang(isVideoGuideAudioLangSupported(uiLang) ? uiLang : null);
      setError(false);
    }, [uiLang, guide.id]);

    // Sync playback rate with slower toggle.
    useEffect(() => {
      applyPlaybackRate(slower ? 0.8 : 1);
    }, [slower, activeSrc]);

    useImperativeHandle(ref, () => ({
      getGuideId: () => guide.id,
      executeVoiceAction(action: ExerciseAction): VoiceActionResult {
        switch (action) {
          case "start":
            if (!activeSrc) return { ok: false, notice: b45.voiceUnavailable };
            if (!playing) startPlayback();
            return { ok: true, notice: b45.voicePlaying, silent: true };
          case "pause":
            if (videoRef.current && playing) {
              playTokenRef.current += 1;
              videoRef.current.pause();
              setPlaying(false);
            }
            setVoiceNotice(b45.voicePaused);
            return { ok: true, notice: b45.voicePaused, ack: "exercise_paused" };
          case "resume":
            if (!activeSrc) return { ok: false, notice: b45.voiceUnavailable };
            if (!playing) startPlayback();
            return { ok: true, notice: b45.voiceResumed, silent: true };
          case "repeat":
            if (!activeSrc || !videoRef.current) {
              return { ok: false, notice: b45.voiceUnavailable };
            }
            videoRef.current.currentTime = 0;
            setCurrentTime(0);
            startPlayback();
            return { ok: true, notice: b45.voiceReplaying, silent: true };
          case "stop":
            stopVideo();
            setVoiceNotice(b45.voiceStopped);
            return { ok: true, notice: b45.voiceStopped, ack: "exercise_stopped" };
          case "slower":
            // Idempotent: repeated "play slower" keeps 0.8x active.
            setSlower(true);
            applyPlaybackRate(0.8);
            setVoiceNotice(b45.voiceSlower);
            return { ok: true, notice: b45.voiceSlower, silent: true };
          default:
            return { ok: false, notice: b45.voiceUnavailable };
        }
      },
    }));

    const remainingSeconds = duration > 0 ? Math.max(0, duration - currentTime) : 0;

    return (
      <section
        className="design mx-auto grid max-w-2xl gap-4 rounded-[24px] border-2 border-green bg-white p-4 sm:p-6"
        data-video-guide-player
        data-guide-id={guide.id}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-line px-3 text-sm font-bold text-green hover:bg-[#edf3e3]"
            onClick={() => {
              stopVideo();
              onBack();
            }}
          >
            <ArrowLeft size={18} aria-hidden />
            <span>{b4.videoBackBtn}</span>
          </button>
          <span className="rounded-full bg-[#fff3cf] px-3 py-1 text-xs font-bold text-[#6e5200]">
            {b45.previewBadge}
          </span>
        </div>

        <header className="grid gap-1">
          <h2 className="font-display text-2xl font-semibold text-ink break-words sm:text-3xl">
            {getVideoGuideDisplayName(guide, uiLang)}
          </h2>
          <p className="text-sm text-muted">
            {b45.durationLabel(guide.estimatedMinutes)} · {b45.attributionShort}
          </p>
        </header>

        <p
          role="note"
          className="flex items-start gap-2 rounded-xl border border-[#f0d88b] bg-[#fffaf0] p-3 text-xs leading-relaxed text-[#6e5200]"
        >
          <ShieldAlert size={16} aria-hidden className="mt-0.5 shrink-0" />
          <span>
            <strong>{b45.previewBadge}.</strong> {b45.previewReviewNote} {safetyText}
          </span>
        </p>

        <div className="grid gap-2">
          <p className="text-xs font-bold text-muted">{b4.videoLangHeading}</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label={b4.videoLangHeading}>
            {guide.availableAudioLangs.map((code) => (
              <button
                key={code}
                type="button"
                aria-pressed={selectedLang === code}
                onClick={() => {
                  stopVideo();
                  setSelectedLang(code);
                  setError(false);
                  setVoiceNotice("");
                }}
                className="min-h-11 rounded-xl border border-line px-4 text-sm font-bold text-ink aria-pressed:border-green aria-pressed:bg-green aria-pressed:text-white"
              >
                {LANGUAGE_NAMES[code]}
              </button>
            ))}
          </div>
          {!selectedLang && (
            <p
              className="rounded-xl border border-[#f0d88b] bg-[#fffaf0] p-3 text-xs font-semibold text-[#6e5200]"
              role="status"
              data-unsupported-narration-note
            >
              {b4.videoLangUnsupported(LANGUAGE_NAMES[uiLang])}
            </p>
          )}
        </div>

        {activeSrc ? (
          <div className="grid gap-3">
            <div className="overflow-hidden rounded-[20px] border-2 border-green bg-[#fff8eb]">
              <video
                ref={videoRef}
                key={activeSrc}
                src={activeSrc}
                poster={posterUrl}
                width={720}
                height={720}
                preload="none"
                playsInline
                aria-label={getVideoGuideDisplayName(guide, uiLang)}
                onLoadedMetadata={(e) => {
                  const v = e.currentTarget;
                  if (Number.isFinite(v.duration) && v.duration > 0) {
                    setDuration(v.duration);
                  }
                  applyPlaybackRate(slower ? 0.8 : 1);
                }}
                onDurationChange={(e) => {
                  const v = e.currentTarget;
                  if (Number.isFinite(v.duration) && v.duration > 0) {
                    setDuration(v.duration);
                  }
                }}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onEnded={() => setPlaying(false)}
                onError={() => setError(true)}
                className="mx-auto aspect-square max-h-[460px] w-full bg-[#fff8eb] object-contain"
              />
            </div>

            {activeStep?.localizedReviewedInstruction[uiLang] ? (
              <div className="rounded-xl bg-[#edf3e3] p-3 text-base font-semibold text-ink" data-active-reviewed-step>
                {activeStep.localizedReviewedInstruction[uiLang]}
              </div>
            ) : (
              <p className="rounded-xl bg-[#f7f8f3] p-3 text-xs text-muted" data-step-pending-note>
                {b45.stepPendingNote}
              </p>
            )}

            <div className="grid gap-1.5" data-video-seek>
              <input
                type="range"
                aria-label={b45.seekAria}
                min={0}
                max={duration > 0 ? duration : Math.max(1, currentTime)}
                step={0.1}
                value={Math.min(currentTime, duration > 0 ? duration : Math.max(1, currentTime))}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setCurrentTime(next);
                  if (videoRef.current) videoRef.current.currentTime = next;
                }}
                className="h-11 w-full cursor-pointer accent-green"
              />
              <div className="flex justify-between text-xs font-semibold text-muted tabular-nums">
                <span data-video-elapsed>
                  {b45.elapsedLabel}: {formatDurationMMSS(currentTime * 1000, uiLang)}
                </span>
                <span data-video-remaining>
                  {b45.remainingLabel}: {formatDurationMMSS(remainingSeconds * 1000, uiLang)}
                </span>
              </div>
            </div>

            {error && (
              <p role="status" className="rounded-xl bg-[#fff1f0] p-2.5 text-xs font-semibold text-[#8a231c]">
                {b4.videoError}
              </p>
            )}
            {voiceNotice && (
              <p role="status" className="rounded-xl bg-[#edf3e3] p-2.5 text-xs font-semibold text-green">
                {voiceNotice}
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-green px-4 text-sm font-bold text-white"
                onClick={() => (playing ? videoRef.current?.pause() : startPlayback())}
              >
                {playing ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}
                <span>{playing ? b4.videoPauseBtn : currentTime > 0 ? b4.videoPlayBtn : b4.videoPlayBtn}</span>
              </button>
              <button
                type="button"
                className="inline-flex min-h-12 items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 text-sm font-bold text-ink"
                onClick={() => {
                  if (!videoRef.current) return;
                  videoRef.current.currentTime = 0;
                  setCurrentTime(0);
                  startPlayback();
                }}
              >
                <RotateCcw size={17} aria-hidden />
                <span>{b4.videoReplayBtn}</span>
              </button>
              <button
                type="button"
                className="inline-flex min-h-12 items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 text-sm font-bold text-ink"
                onClick={stopVideo}
              >
                <Square size={17} aria-hidden />
                <span>{b4.videoStopBtn}</span>
              </button>
              <button
                type="button"
                aria-pressed={slower}
                className="inline-flex min-h-12 items-center rounded-xl border border-line bg-white px-3.5 text-sm font-bold text-ink aria-pressed:border-green aria-pressed:bg-[#edf3e3] aria-pressed:text-green"
                onClick={() => setSlower((v) => !v)}
              >
                {slower ? b45.speedSlower : b45.speedNormal}
              </button>
              <button
                type="button"
                aria-label={b4.videoFullscreenAria}
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-line bg-white px-3.5 text-sm font-bold text-ink"
                onClick={() => {
                  void videoRef.current?.requestFullscreen?.().catch(() => {});
                }}
              >
                <Maximize2 size={17} aria-hidden />
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-hidden rounded-[20px] border-2 border-line bg-[#fff8eb] p-4 text-center">
            {posterUrl && (
              <img
                src={posterUrl}
                alt=""
                className="mx-auto mb-3 aspect-square max-h-64 w-full object-contain"
              />
            )}
            <p className="text-sm font-medium text-muted">
              {selectedLang ? b45.defaultPreviewNotice : b4.videoLangUnsupported(LANGUAGE_NAMES[uiLang])}
            </p>
          </div>
        )}
      </section>
    );
  },
);
