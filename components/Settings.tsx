"use client";
import { LanguageRetry } from "./LanguageRetry";
import { useLanguageChoice } from "@/lib/i18n/useLanguageChoice";
import { getBundle } from "@/lib/i18n/loadMessages";
import { useState } from "react";
import { SETUP_LANG_ORDER } from "@/lib/i18n/languages";
import { update } from "@/lib/store";
import type { Lang, State } from "@/lib/types";
import { LANGUAGE_NAMES as languageNames } from "@/lib/i18n/languages";
import { ActivityPicker } from "./ActivityPicker";
import { designText, panel, primary, field, link } from "./design/ui";
import { Heading } from "./Heading";

type Props = { state: State; today: string; onClose: () => void };

export function Settings({ state, onClose }: Props) {
  const [lang, setLang] = useState<Lang>(state.lang);
  const [voiceGreeting, setVoiceGreeting] = useState(state.voiceGreeting ?? false);
  const [name, setName] = useState(state.name);
  const [activities, setActivities] = useState(state.activities);
  const [error, setError] = useState("");
  const choice = useLanguageChoice(setLang);
  const t = getBundle(lang).messages;

  function submit() {
    if (choice.pending) return;
    if (!name.trim()) return setError(t.nameError);
    if (!activities.length) return setError(t.activitiesError);
    const saved = update((s) => ({
      lang,
      voiceGreeting: voiceGreeting || undefined,
      name: name.trim(),
      // Retain previously saved plant name untouched even though naming is hidden.
      plantName: s.plantName,
      activities,
      // Retain legacy weekly goal data untouched for backwards compatibility.
      goals: s.goals,
    }));
    if (saved) onClose();
  }

  return (
    <main className="design">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <Heading className="font-display text-4xl font-semibold tracking-[-.035em] sm:text-5xl">{t.settings}</Heading>
        <button className={link} onClick={onClose}>{t.back}</button>
      </div>
      <form
        className={panel+" grid max-w-xl gap-4 p-6 sm:p-8"}
        lang={lang}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <h2 className="font-display text-2xl">{designText(lang).yourProfile}</h2>

        <h2 id="language" className="font-bold">{t.language}</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4" role="group" aria-labelledby="language">
          {SETUP_LANG_ORDER.map((l) => (
            <button key={l} type="button" lang={l} className="min-h-12 break-words rounded-xl border border-line px-2 py-2 text-sm font-semibold leading-snug aria-pressed:border-green aria-pressed:bg-[#edf3e3]" aria-pressed={lang === l} aria-busy={choice.pending === l} onClick={() => choice.choose(l)}>
              {languageNames[l]}
            </button>
          ))}
        </div>

        {choice.failed && <LanguageRetry lang={choice.failed} retry={() => choice.choose(choice.failed!)} />}

        <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={voiceGreeting}
            onChange={(event) => setVoiceGreeting(event.target.checked)} />
          {t.welcome.setting}
        </label>

        <h2 className="font-bold">
          <label htmlFor="name">{t.name}</label>
        </h2>
        <input
          className={field}
          id="name"
          name="name"
          autoComplete="given-name"
          maxLength={30}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <h2 className="font-bold">{t.activitiesTitle}</h2>
        <ActivityPicker t={t} selected={activities} onChange={setActivities} />

        <p className="text-red-800 empty:hidden" role="status">
          {error}
        </p>
        <button className={primary} disabled={!!choice.pending}>{t.save}</button>
      </form>
    </main>
  );
}
