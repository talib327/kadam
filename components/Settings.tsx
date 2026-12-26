"use client";

import { useState } from "react";
import { update } from "@/lib/store";
import type { Lang, State } from "@/lib/types";
import { languageNames, messages } from "@/messages";
import { ActivityPicker } from "./ActivityPicker";
import { Heading } from "./Heading";

type Props = { state: State; today: string; onClose: () => void };

export function Settings({ state, onClose }: Props) {
  const [lang, setLang] = useState<Lang>(state.lang);
  const [voiceGreeting, setVoiceGreeting] = useState(state.voiceGreeting ?? false);
  const [name, setName] = useState(state.name);
  const [plantName, setPlantName] = useState(state.plantName ?? "");
  const [activities, setActivities] = useState(state.activities);
  const [error, setError] = useState("");
  const t = messages[lang];

  function submit() {
    if (!name.trim()) return setError(t.nameError);
    if (!activities.length) return setError(t.activitiesError);
    update((s) => ({
      lang,
      voiceGreeting: voiceGreeting || undefined,
      name: name.trim(),
      plantName: plantName.trim() || undefined,
      activities,
      // Retain legacy weekly goal data untouched for backwards compatibility.
      goals: s.goals,
    }));
    onClose();
  }

  return (
    <main>
      <form
        className="screen settings-screen"
        lang={lang}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <button type="button" className="quiet" onClick={onClose}>
          {t.back}
        </button>
        <Heading>{t.settings}</Heading>

        <h2 id="language">{t.language}</h2>
        <div className="grid" role="group" aria-labelledby="language">
          {(["hi", "kn", "en"] as const).map((l) => (
            <button key={l} type="button" lang={l} className="choice" aria-pressed={lang === l} onClick={() => setLang(l)}>
              {languageNames[l]}
            </button>
          ))}
        </div>

        <label className="welcome-setting">
          <input type="checkbox" checked={voiceGreeting}
            onChange={(event) => setVoiceGreeting(event.target.checked)} />
          {t.welcome.setting}
        </label>

        <h2>
          <label htmlFor="name">{t.name}</label>
        </h2>
        <input
          id="name"
          name="name"
          autoComplete="given-name"
          maxLength={30}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <h2>
          <label htmlFor="plant-name">{t.garden.plantNameLabel}</label>
        </h2>
        <input
          id="plant-name"
          name="plantName"
          maxLength={24}
          placeholder={t.garden.plantNamePlaceholder}
          value={plantName}
          onChange={(e) => setPlantName(e.target.value)}
        />

        <h2>{t.activitiesTitle}</h2>
        <ActivityPicker t={t} selected={activities} onChange={setActivities} />

        <p className="error" role="status">
          {error}
        </p>
        <button className="primary">{t.save}</button>
      </form>
    </main>
  );
}
