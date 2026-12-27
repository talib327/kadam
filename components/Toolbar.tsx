"use client";
import { LanguageRetry } from "./LanguageRetry";
import { useLanguageChoice } from "@/lib/i18n/useLanguageChoice";
import { getBundle } from "@/lib/i18n/loadMessages";
import { useEffect, useRef, useState } from "react";
import { Volume2, Square } from "lucide-react";
import { registerAudioStopper, stopAllAppAudio } from "@/lib/audioCoordinator";
import { LANGUAGE_CAPABILITIES } from "@/lib/i18n/capabilities";
import { formatDate } from "@/lib/i18n/formatting";
import { SELECTOR_LANG_ORDER } from "@/lib/i18n/languages";
import { update } from "@/lib/store";
import type { Lang } from "@/lib/types";
import { LANGUAGE_NAMES as languageNames } from "@/lib/i18n/languages";
import { Brand, Icon } from "./design/art";


export function Toolbar({
  lang,
  today,
  name,
  home,
  settings,
  large,
}: {
  lang: Lang;
  today: string;
  name: string;
  home: () => void;
  settings: () => void;
  large: boolean;
}) {
  const t = getBundle(lang).messages,
    r = getBundle(lang).rooted;
  const choice = useLanguageChoice(next => update(() => ({ lang: next })));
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
    // Use only on-device voices matching the active language locale. Never fall back across languages.
    const targetLocale = LANGUAGE_CAPABILITIES[lang].browserReadAloudLocale;
    const voice = targetLocale
      ? window.speechSynthesis
          ?.getVoices()
          .find((v) => v.localService && v.lang.toLowerCase().startsWith(targetLocale.slice(0, 2)))
      : undefined;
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
    <header className="design border-b border-line bg-[#fcfdf9]">
      <div className="top-bar mx-auto flex min-h-[72px] max-w-[1320px] flex-wrap items-center justify-between gap-2 px-4 sm:px-8 xl:px-10">
      <button className="lg:hidden" aria-label="Kadam" onClick={home}><Brand/></button>
      <time className="hidden items-center gap-2.5 text-sm font-semibold text-muted lg:flex" dateTime={today}>
        <Icon name="sun" size={19}/>
        {formatDate(today, lang, { weekday:"long", day:"numeric", month:"long" })}
      </time>
      <div className="flex items-center gap-2 sm:gap-3">
      <label className="language flex min-h-11 items-center gap-2 rounded-xl border border-line bg-white px-3 font-semibold text-green">
        <Icon name="globe" size={17}/>
        <select className="min-h-11 max-w-[100px] cursor-pointer bg-transparent text-sm"
          aria-label={t.language}
          value={choice.pending ?? lang}
          aria-busy={!!choice.pending}
          onChange={(e) => choice.choose(e.target.value as Lang)}
        >
          {SELECTOR_LANG_ORDER.map((l) => (
            <option key={l} value={l}>
              {languageNames[l]}
            </option>
          ))}
        </select>
      </label>
      <button aria-label={t.settings} title={t.settings} onClick={settings}
        className="grid size-11 shrink-0 place-items-center rounded-full border border-[#eadbc8] bg-[#f4e7d8] text-base font-bold text-[#6f4737]">
        {Array.from(name)[0]?.toLocaleUpperCase()}
      </button>
      </div>
      <div className="reading-tools flex items-center gap-1 text-sm font-bold text-green">
      <button
        aria-label={r.size}
        title={r.size}
        aria-pressed={large}
        onClick={() => update(() => ({ largeText: !large }))}
      >
        A+
      </button>
      <button title={r.read} aria-label={r.read} aria-pressed={reading} onClick={read}>
        {reading ? <Square /> : <Volume2 size={19}/>}
      </button>
      </div>
      {choice.failed && <LanguageRetry lang={choice.failed} retry={() => choice.choose(choice.failed!)} />}
      {error && (
        <button className="audio-note" onClick={() => setError(false)}>
          <span role="status">{r.unavailable} ×</span>
        </button>
      )}
      </div>
    </header>
  );
}
