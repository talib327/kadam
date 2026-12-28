"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, BookOpen, Pause, Play, Square } from "lucide-react";
import { registerAudioStopper, stopAllAppAudio } from "@/lib/audioCoordinator";
import { getTutorialMedia, TUTORIAL_IDS, type TutorialId } from "@/lib/tutorials/catalog";
import type { Lang } from "@/lib/types";
import { TUTORIAL_MESSAGES } from "@/messages/tutorials";

type Props = {
  lang: Lang;
  onBack: () => void;
};

/**
 * Learn to Use Kadam (Phase 8C — Content Studio preparation).
 * - Renders 7 beginner-friendly topics across all 11 interface languages.
 * - Shows NO broken media controls or fake audio/video when media assets are null.
 * - Coordinates playback with audioCoordinator when approved media exists.
 */
export function Tutorials({ lang, onBack }: Props) {
  const bundle = TUTORIAL_MESSAGES[lang];
  const [playingId, setPlayingId] = useState<TutorialId | null>(null);
  const [paused, setPaused] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ownerRef = useRef<symbol>(Symbol("kadam-tutorials"));

  function stopPlayback() {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current = null;
    }
    setPlayingId(null);
    setPaused(false);
  }

  useEffect(() => {
    const unregister = registerAudioStopper(ownerRef.current, () => {
      stopPlayback();
    });
    return () => {
      unregister();
      stopPlayback();
    };
  }, []);

  function playMedia(id: TutorialId, audioUrl: string) {
    if (playingId === id && paused && audioRef.current) {
      setPaused(false);
      void audioRef.current.play();
      return;
    }
    stopAllAppAudio(ownerRef.current);
    stopPlayback();
    if (typeof Audio === "undefined") return;
    const audio = new Audio(audioUrl);
    audioRef.current = audio;
    setPlayingId(id);
    setPaused(false);
    audio.onended = () => stopPlayback();
    audio.onerror = () => stopPlayback();
    void audio.play().catch(() => stopPlayback());
  }

  function pauseMedia() {
    if (!audioRef.current) return;
    audioRef.current.pause();
    setPaused(true);
  }

  return (
    <main className="design grid gap-4" data-tutorials-screen>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-sm font-semibold text-ink"
          onClick={() => {
            stopPlayback();
            onBack();
          }}
        >
          <ArrowLeft size={18} aria-hidden />
          <span>{bundle.backBtn}</span>
        </button>
      </div>

      <header className="grid gap-1">
        <h1 className="font-display text-3xl font-semibold tracking-[-.025em] text-ink sm:text-4xl">
          {bundle.heading}
        </h1>
        <p className="text-base text-muted">{bundle.subheading}</p>
        <p className="rounded-xl border border-line bg-[#f8fbf5] px-3 py-2 text-xs text-muted">
          {bundle.noMediaNote}
        </p>
      </header>

      <div className="grid gap-3">
        {TUTORIAL_IDS.map((id) => {
          const topic = bundle.topics[id];
          const media = getTutorialMedia(id);
          const hasAudio = Boolean(media.audioUrl);
          const hasVideo = Boolean(media.videoUrl);
          const isPlaying = playingId === id && !paused;

          return (
            <article key={id} className="grid gap-2 rounded-2xl border border-line bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-lg font-bold text-ink break-words">
                  <BookOpen size={19} aria-hidden className="shrink-0 text-green" />
                  <span>{topic.title}</span>
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  <span className="rounded-full bg-[#eef5ec] px-2.5 py-0.5 text-xs font-bold text-green">
                    {bundle.textOnlyBadge}
                  </span>
                  {media.isDemoOnly && (
                    <span className="rounded-full bg-[#fff3cf] px-2.5 py-0.5 text-xs font-bold text-[#6e5200]">
                      {bundle.demoBadge}
                    </span>
                  )}
                </div>
              </div>

              <p className="text-base leading-relaxed text-ink break-words">{topic.body}</p>

              <details className="rounded-xl bg-[#f8fbf5] p-3">
                <summary className="cursor-pointer text-sm font-semibold text-green">
                  {bundle.transcriptLabel}
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-ink break-words">{topic.transcript}</p>
              </details>

              {hasVideo && media.videoUrl && (
                <video controls className="w-full rounded-xl border border-line">
                  <source src={media.videoUrl} />
                  {media.captionsUrl && <track kind="captions" src={media.captionsUrl} srcLang={lang} default />}
                </video>
              )}

              {hasAudio && media.audioUrl && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-green px-3.5 text-sm font-bold text-white"
                    onClick={() => (isPlaying ? pauseMedia() : playMedia(id, media.audioUrl!))}
                  >
                    {isPlaying ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}
                    <span>{isPlaying ? "Pause" : "Play"}</span>
                  </button>
                  {playingId === id && (
                    <button
                      type="button"
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-sm font-semibold text-ink"
                      onClick={stopPlayback}
                    >
                      <Square size={16} aria-hidden />
                      <span>Stop</span>
                    </button>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </main>
  );
}
