"use client";
import { getBundle } from "@/lib/i18n/loadMessages";
import { useEffect, useRef, useState } from "react";
import { registerAudioStopper, stopAllAppAudio } from "@/lib/audioCoordinator";
import type { Lang } from "@/lib/types";
import { greetingId } from "@/lib/welcome";
import { welcomeAudio } from "@/lib/welcomeAudio";
import { Icon } from "./design/art";

// Today remounts when returning from other screens.
let entered = false;

export function WelcomeSpeaker({ lang, enabled }: { lang: Lang; enabled: boolean }) {
  const t = getBundle(lang).messages.welcome;
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const player = useRef<HTMLAudioElement | null>(null);
  const audioOwnerRef = useRef<symbol>(Symbol("welcome-speaker"));

  function stop() {
    const audio = player.current;
    player.current = null;
    if (audio) {
      audio.pause();
      if (audio.src) URL.revokeObjectURL(audio.src);
    }
    setBusy(false);
  }

  async function play() {
    if (player.current) return;
    stopAllAppAudio(audioOwnerRef.current);
    const audio = new Audio();
    player.current = audio;
    setBusy(true);
    setNotice("");
    try {
      const blob = await welcomeAudio(greetingId(lang));
      if (player.current !== audio) return;
      audio.src = URL.createObjectURL(blob);
      audio.onended = stop;
      audio.onerror = () => {
        if (player.current === audio) {
          setNotice(t.error);
          stop();
        }
      };
      await audio.play();
    } catch (error) {
      if (player.current !== audio) return;
      setNotice(error instanceof DOMException && error.name === "NotAllowedError" ? t.tap : t.error);
      stop();
    }
  }

  useEffect(() => {
    const unregister = registerAudioStopper(audioOwnerRef.current, stop);
    // Defer until after Strict Mode replays mount effects.
    const timer = window.setTimeout(() => {
      if (entered) return;
      entered = true;
      if (enabled && !document.hidden) void play();
    }, 0);
    return () => {
      unregister();
      clearTimeout(timer);
      stop();
    };
  }, [lang, enabled]);

  return (
    <>
      <button type="button" className="welcome-speaker grid size-11 shrink-0 place-items-center rounded-full border border-white/60 bg-[#19382b] hover:bg-[#2b503d]" aria-label={t.play}
        title={t.play} disabled={busy} onClick={play}>
        <Icon name="speaker" />
      </button>
      <span role="status" className="welcome-notice text-sm empty:hidden">{notice}</span>
    </>
  );
}
