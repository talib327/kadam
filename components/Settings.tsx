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
import { GoalPicker } from "./GoalPicker";
import { Tutorials } from "./Tutorials";
import { DEFAULT_DAILY_GOAL_MINUTES } from "@/lib/movement";
import { BATCH4_MESSAGES } from "@/messages/batch4";
import { TUTORIAL_MESSAGES } from "@/messages/tutorials";
import { designText, panel, primary, field, link } from "./design/ui";
import { Heading } from "./Heading";

type Props = { state: State; today: string; onClose: () => void };

export function Settings({ state, onClose }: Props) {
  const [lang, setLang] = useState<Lang>(state.lang);
  const [voiceGreeting, setVoiceGreeting] = useState(state.voiceGreeting ?? false);
  const [name, setName] = useState(state.name);
  const [activities, setActivities] = useState(state.activities);
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(state.dailyGoalMinutes ?? DEFAULT_DAILY_GOAL_MINUTES);
  const [showHomeMoveRing, setShowHomeMoveRing] = useState(state.showHomeMoveRing ?? false);
  const [leaderboardOptIn, setLeaderboardOptIn] = useState(state.leaderboardOptIn ?? false);
  const [error, setError] = useState("");
  const [showTutorials, setShowTutorials] = useState(false);
  const choice = useLanguageChoice(setLang);
  const t = getBundle(lang).messages;
  const b4 = BATCH4_MESSAGES[lang];

  if (showTutorials) {
    return <Tutorials lang={lang} onBack={() => setShowTutorials(false)} />;
  }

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
      dailyGoalMinutes,
      showHomeMoveRing: showHomeMoveRing || undefined,
      leaderboardOptIn: leaderboardOptIn || undefined,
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

        <h2 className="font-bold">{b4.dailyGoalTitle}</h2>
        <GoalPicker
          lang={lang}
          goal={dailyGoalMinutes}
          unitLabel={getBundle(lang).rooted.min}
          label={b4.dailyGoalTitle}
          onChange={setDailyGoalMinutes}
        />

        <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            checked={showHomeMoveRing}
            onChange={(event) => setShowHomeMoveRing(event.target.checked)}
          />
          {b4.showHomeRingLabel}
        </label>

        <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            checked={leaderboardOptIn}
            onChange={(event) => setLeaderboardOptIn(event.target.checked)}
          />
          {b4.leaderboardOptInLabel}
        </label>

        <p className="text-red-800 empty:hidden" role="status">
          {error}
        </p>
        <button className={primary} disabled={!!choice.pending}>{t.save}</button>
      </form>

      <section className={panel + " mt-4 grid max-w-xl gap-2 p-6 sm:p-8"}>
        <h2 className="font-display text-xl font-semibold text-ink">{TUTORIAL_MESSAGES[lang].heading}</h2>
        <p className="text-sm text-muted">{TUTORIAL_MESSAGES[lang].subheading}</p>
        <div>
          <button
            type="button"
            className="min-h-12 rounded-xl border border-line bg-white px-4 text-sm font-bold text-green"
            onClick={() => setShowTutorials(true)}
          >
            {TUTORIAL_MESSAGES[lang].openBtn}
          </button>
        </div>
      </section>
    </main>
  );
}
