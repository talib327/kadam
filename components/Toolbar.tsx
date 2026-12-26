"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarDays, Languages, Settings, Volume2, Square } from "lucide-react";
import { registerAudioStopper, stopAllAppAudio } from "@/lib/audioCoordinator";
import { update } from "@/lib/store";
import type { Lang } from "@/lib/types";
import { languageNames, messages } from "@/messages";
import { Footprint } from "./Footprint";
import { rooted } from "@/messages/rooted";

export function Toolbar({
  lang,
  today,
  settings,
  large,
}: {
  lang: Lang;
  today: string;
  settings: () => void;
  large: boolean;
}) {
  const t = messages[lang],
    r = rooted[lang];
  const [reading, setReading] = useState(false);
  const [error, setError] = useState(false);
  const audioOwnerRef = useRef<symbol>(Symbol("toolbar-read"));
  useEffect(() => {
    const unregister = registerAudioStopper(audioOwnerRef.current, () => {
      window.speechSynthesis?.cancel();
      setReading(false);
    });
    window.speechSynthesis?.getVoices();
    setReading(false);
    return () => {
      unregister();
      window.speechSynthesis?.cancel();
    };
  }, [lang]);
  function read() {
    setError(false);
    if (reading) {
      speechSynthesis.cancel();
      setReading(false);
      return;
    }
    stopAllAppAudio(audioOwnerRef.current);
    // Use only on-device voices. Never send the screen or a name to a speech server.
    const voice = window.speechSynthesis
      ?.getVoices()
      .find((v) => v.localService && v.lang.startsWith(lang));
    if (!voice) {
      setError(true);
      return;
    }
    const line = new SpeechSynthesisUtterance(document.querySelector("main")?.innerText || "");
    line.voice = voice;
    line.lang = voice.lang;
    line.onend = () => setReading(false);
    line.onerror = (e) => {
      setReading(false);
      if (!["interrupted", "canceled"].includes(e.error)) setError(true);
    };
    setReading(true);
    speechSynthesis.speak(line);
  }
  return (
    <header className="toolbar">
      <a className="today-brand" href="/">
        <span aria-hidden="true"><Footprint size={23} /><Footprint size={23} right /></span>
        Kadam
      </a>
      <time dateTime={today}>
        <CalendarDays size={21} aria-hidden />
        {new Date(today + "T00:00:00Z").toLocaleDateString(lang + "-IN", {
          weekday: "long",
          day: "numeric",
          month: "long",
          timeZone: "UTC",
        })}
      </time>
      <label className="language">
        <Languages size={21} aria-hidden />
        <select
          aria-label={t.language}
          value={lang}
          onChange={(e) => update(() => ({ lang: e.target.value as Lang }))}
        >
          {(["en", "hi", "kn"] as const).map((l) => (
            <option key={l} value={l}>
              {languageNames[l]}
            </option>
          ))}
        </select>
      </label>
      <button
        aria-label={r.size}
        title={r.size}
        aria-pressed={large}
        onClick={() => update(() => ({ largeText: !large }))}
      >
        A+
      </button>
      <button title={r.read} aria-label={r.read} aria-pressed={reading} onClick={read}>
        {reading ? <Square /> : <Volume2 />}
      </button>
      <button aria-label={t.settings} title={t.settings} onClick={settings}>
        <Settings />
      </button>
      {error && (
        <button className="audio-note" onClick={() => setError(false)}>
          <span role="status">{r.unavailable} ×</span>
        </button>
      )}
    </header>
  );
}
