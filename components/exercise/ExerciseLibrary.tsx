"use client";

import { useState } from "react";
import { EXERCISE_CATALOG, EXERCISE_CATEGORIES, filterExercisesByCategory } from "@/lib/exercise/catalog";
import { PROVISIONAL_GUIDES } from "@/lib/exercise/guides";
import type { GuideMove } from "@/lib/exercise/guideTypes";
import type { ExerciseCategory, ExerciseItem } from "@/lib/exercise/types";
import type { Lang } from "@/lib/types";
import type { Messages } from "@/messages";
import { learnMessages } from "@/messages/learn";
import { rooted } from "@/messages/rooted";
import { Heading } from "@/components/Heading";
import { Icon } from "../design/art";
import { BackToToday, designText, field, panel, secondary } from "../design/ui";
import { GuideFrame } from "./GuideFrame";
import { GuideFigure } from "./GuideFigure";

import { ExerciseCard } from "./ExerciseCard";

import { GuidePlayer } from "./GuidePlayer";

type Props = {
  lang: Lang;
  t: Messages;
  home: () => void;
  onSelect: (exercise: ExerciseItem) => void;
};

export function ExerciseLibrary({ lang, t, home, onSelect }: Props) {
  const [category, setCategory] = useState<ExerciseCategory | "all">("all");
  const [activeGuide, setActiveGuide] = useState<GuideMove | null>(null);
  const ex = t.exercise;
  const lt = learnMessages[lang];
  const d = designText(lang);
  const [query,setQuery] = useState("");
  const [level,setLevel] = useState("");
  const matches = (title:string) => title.toLocaleLowerCase(lang).includes(query.trim().toLocaleLowerCase(lang));
  const visible = filterExercisesByCategory(EXERCISE_CATALOG, category).filter(item =>
    matches(item.title[lang]) && (!level || level === item.difficulty));
  // Provisional moves have no reviewed category or difficulty.
  const previews = level || category !== "all" ? [] : PROVISIONAL_GUIDES.filter(guide => matches(guide.title[lang]));
  function clearFilters() {
    setCategory("all");
    setLevel("");
    setQuery("");
  }

  if (activeGuide) {
    return <GuidePlayer move={activeGuide} lang={lang} onExit={() => setActiveGuide(null)} />;
  }

  return (
    <main className="design grid gap-4">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <Heading className="font-display text-4xl font-semibold tracking-[-.035em] sm:text-5xl">{t.navExercise}</Heading>
        <BackToToday home={home} lang={lang}/>
      </div>
      <section className="relative isolate overflow-hidden rounded-[25px] bg-[#214a36] p-6 text-white sm:p-8"><div aria-hidden="true" className="absolute -top-32 -right-14 -z-10 size-80 rounded-full border border-[#dce9ae]/30 shadow-[0_0_0_27px_#e1edbd18,0_0_0_60px_#e1edbd12]"/><p className="mb-2 flex items-center gap-2 text-sm font-bold text-[#e4edb7]"><Icon name="book" size={18}/>{d.guidedAtHome}</p><h2 tabIndex={-1} className="font-display text-4xl font-semibold outline-none sm:text-5xl">{d.exerciseLibrary}</h2><p className="mt-3 max-w-xl text-[#f0f4e9]">{d.exerciseLibraryHint}</p></section>
      <div className={panel+" grid gap-3 p-4 md:grid-cols-[1.5fr_1fr_1fr]"}>
        <label className="grid gap-1 text-sm font-bold">
          {d.searchExercises}
          <input className={field} type="search" value={query} onChange={e => setQuery(e.target.value)}/>
        </label>
        <label className="grid gap-1 text-sm font-bold">
          {d.category}
          <select className={field} value={category} onChange={e => setCategory(e.target.value as ExerciseCategory | "all")}>
            <option value="all">{d.allCategories}</option>
            {EXERCISE_CATEGORIES.map(cat => <option key={cat} value={cat}>{ex.categories[cat]}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-bold">
          {d.difficulty}
          <select className={field} value={level} onChange={e => setLevel(e.target.value)}>
            <option value="">{d.allLevels}</option>
            <option value="easy">{ex.difficulty.easy}</option>
            <option value="gentle">{ex.difficulty.gentle}</option>
          </select>
        </label>
      </div>
      {previews.length > 0 && (
      <section data-guided-moves aria-labelledby="provisional-guides-heading">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-muted">
          <h2 id="provisional-guides-heading">{lt.sectionTitle}</h2>
          <span role="status">{d.exerciseCount(previews.length)}</span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {previews.map(guide => {
          const index = PROVISIONAL_GUIDES.indexOf(guide);
          return (
            <article key={guide.id} className={panel+" overflow-hidden"}>
              {guide.reviewStatus === "demo" ? <GuideFrame lang={lang} variant={index} step={index % 3}/> : <GuideFigure slug={guide.slug}/>}
              <div className="p-4">
                <span className="rounded-full bg-paper px-2.5 py-1 text-sm font-semibold text-green">{guide.posture === "seated" ? lt.postureSeated : lt.postureStandingChair}</span>
                <h3 id={guide.id} className="mt-2 font-display text-2xl font-semibold">{guide.title[lang]}</h3>
                {guide.reviewStatus === "approved" ? <p>{guide.summary[lang]}</p> : <p className="mt-2 text-sm text-muted">{lt.awaitingBadge}</p>}
                <button type="button" className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-green hover:underline" aria-describedby={guide.id} onClick={() => setActiveGuide(guide)}>
                  {lt.openBtn}<Icon name="arrow" size={16}/>
                </button>
              </div>
            </article>
          );
        })}
        </div>
        <aside className="mt-4 rounded-2xl bg-[#f8eee0] p-4">
          <h2 className="font-display text-xl font-semibold">{rooted[lang].learn}</h2>
          <p role="note" className="mt-1 text-sm text-muted"><strong>{lt.awaitingBadge}</strong> · {lt.sectionHint}</p>
        </aside>
      </section>)}
      <h2 className="font-display text-2xl font-semibold">{ex.title}</h2>
      <p className="rounded-xl bg-[#f8eee0] p-4 text-sm text-muted" role="note">{ex.demoBanner}</p>
      <div className="category-chips flex flex-wrap gap-2" role="group" aria-label={ex.title}>
        <button
          type="button"
          className="min-h-11 rounded-xl border border-line bg-white px-3 text-sm font-bold text-green aria-pressed:bg-green aria-pressed:text-white"
          aria-pressed={category === "all"}
          onClick={() => setCategory("all")}
        >
          {ex.allCategories}
        </button>
        {EXERCISE_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            className="min-h-11 rounded-xl border border-line bg-white px-3 text-sm font-bold text-green aria-pressed:bg-green aria-pressed:text-white"
            aria-pressed={category === cat}
            onClick={() => setCategory(cat)}
          >
            {ex.categories[cat]}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className={panel+" p-5"}>
          <p className="mb-3 text-muted" role="status">
            {previews.length ? ex.emptyCategory : d.noMatches}
          </p>
          <button className={secondary} onClick={clearFilters}>
            {d.clearFilters}
          </button>
        </div>
      ) : (
        <div className="exercise-list grid gap-4 sm:grid-cols-2 xl:grid-cols-3" data-section="demo-catalog">
          {visible.map((exercise) => (
            <ExerciseCard key={exercise.id} exercise={exercise} lang={lang} t={t} onStart={onSelect} />
          ))}
        </div>
      )}
    </main>
  );
}
