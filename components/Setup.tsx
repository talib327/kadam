"use client";
import { onboarding } from "@/messages/onboarding";
import { LanguageRetry } from "./LanguageRetry";
import { useLanguageChoice } from "@/lib/i18n/useLanguageChoice";
import { getBundle } from "@/lib/i18n/loadMessages";
import { useState } from "react";
import { SETUP_LANG_ORDER } from "@/lib/i18n/languages";
import { save } from "@/lib/store";
import { DEFAULT_GOAL, weekStart } from "@/lib/streak";
import type { Activity, Lang } from "@/lib/types";
import { LANGUAGE_NAMES as languageNames } from "@/lib/i18n/languages";
import { ActivityPicker } from "./ActivityPicker";
import { Brand } from "./design/art";
import { designText, panel, primary, secondary, field } from "./design/ui";
import { Heading } from "./Heading";


export function Setup({ today }: { today: string }) {
  const [lang, setLang] = useState<Lang | null>(null);
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [activities, setActivities] = useState<Activity[]>([]);
  const [adult, setAdult] = useState(false);
  const [error, setError] = useState("");

  const choice = useLanguageChoice(next => {
    document.documentElement.lang = next;
    setLang(next);
  });
  const d = lang ? designText(lang) : onboarding;
  const photo = (
    <section className="relative isolate flex min-h-[230px] flex-col justify-end overflow-hidden rounded-[25px] bg-[#183628] p-6 text-white md:min-h-[490px] md:p-9">
          <img src="/kadam-park.webp" alt="" className="absolute inset-0 -z-20 h-full w-full object-cover object-[70%_center]"/>
          <div className="absolute inset-0 -z-10 bg-[linear-gradient(0deg,#10281f_0%,#10281fca_33%,#10281f15_100%)]"/>
          <p className="mb-2 text-sm font-bold text-[#e6efbb]">{d.setupTagline}</p><h2 className="font-display text-4xl leading-tight md:text-5xl">{d.setupHeadline}</h2>
        </section>
  );
  const shell = "design mx-auto min-h-screen max-w-[1180px] px-4 py-6 sm:px-8 sm:py-10";
  if (!lang) {
    return (
      <div className={shell} lang="en">
        <header className="mb-6"><Brand/></header>
        <main className="grid items-start gap-5 md:grid-cols-[.8fr_1fr]">
          {photo}
          <section className={panel+" p-5 sm:p-8"}>
            <h1 className="mb-4 font-display text-3xl leading-tight sm:text-4xl">Choose your language</h1>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {SETUP_LANG_ORDER.map(l => (
                <button key={l} lang={l} className={secondary+" break-words px-2 text-center leading-snug"} aria-busy={choice.pending === l} onClick={() => choice.choose(l)}>{languageNames[l]}</button>
              ))}
            </div>
            {choice.failed && <LanguageRetry lang={choice.failed} retry={() => choice.choose(choice.failed!)} />}
          </section>
        </main>
      </div>
    );
  }

  const t = getBundle(lang).messages;
  const problem = [!name.trim() && t.nameError, !activities.length && t.activitiesError, !adult && t.adultError][step];

  function next() {
    if (problem) return setError(problem);
    setError("");
    if (step < 2) return setStep(step + 1);
    save({
      lang: lang!,
      name: name.trim(),
      activities,
      goals: [{ weekStart: weekStart(today), days: DEFAULT_GOAL }],
      logs: [],
    });
  }

  function back() {
    setError("");
    if (step === 0) setLang(null);
    else setStep(step - 1);
  }

  return (
    <div className={shell}>
      <header className="mb-6"><Brand/></header>
      <main className="grid items-start gap-5 md:grid-cols-[.8fr_1fr]">
      {photo}
      <form
        className={panel+" grid gap-4 p-5 sm:p-8"}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          next();
        }}
      >
        <p className="text-sm font-bold text-green">{designText(lang).setupStepOf(step + 1)}</p>
        <div className="grid grid-cols-3 gap-2" aria-hidden="true">
          {[0,1,2].map(i => <span key={i} className={"h-1.5 rounded-full "+(i <= step ? "bg-green" : "bg-[#e5ece0]")}/>)}
        </div>

        {step === 0 && (
          <>
            <Heading className="font-display text-3xl leading-tight sm:text-4xl" key="name">
              <label htmlFor="name">{t.nameTitle}</label>
            </Heading>
            <input
              className={field}
              id="name"
              name="name"
              autoComplete="given-name"
              enterKeyHint="next"
              maxLength={30}
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={!!error}
              aria-describedby="error"
            />
          </>
        )}

        {step === 1 && (
          <>
            <Heading className="font-display text-3xl leading-tight sm:text-4xl" key="activities">{t.activitiesTitle}</Heading>
            <p>{t.activitiesHint}</p>
            <ActivityPicker t={t} selected={activities} onChange={setActivities} />
          </>
        )}

        {step === 2 && (
          <>
            <Heading className="font-display text-3xl leading-tight sm:text-4xl" key="safety">{t.safetyTitle}</Heading>
            <p className="rounded-xl bg-paper px-3 py-2.5 text-sm text-muted">{t.safety}</p>
            <p className="rounded-xl bg-paper px-3 py-2.5 text-sm text-muted">{t.privacy}</p>
            <label className="flex min-h-11 items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={adult}
                onChange={(e) => setAdult(e.target.checked)}
                aria-describedby="error"
              />
              {t.adult}
            </label>
          </>
        )}

        <p id="error" className="text-sm text-red-800 empty:hidden" role="status">
          {error && problem ? error : ""}
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={secondary} onClick={back}>{t.back}</button>
          <button className={primary}>{step === 2 ? t.start : t.next}</button>
        </div>
      </form>
      </main>
    </div>
  );
}
