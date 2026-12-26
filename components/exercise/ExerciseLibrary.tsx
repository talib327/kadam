"use client";

import { useState } from "react";
import { EXERCISE_CATALOG, EXERCISE_CATEGORIES, filterExercisesByCategory } from "@/lib/exercise/catalog";
import { PROVISIONAL_GUIDES } from "@/lib/exercise/guides";
import type { GuideMove } from "@/lib/exercise/guideTypes";
import type { ExerciseCategory, ExerciseItem } from "@/lib/exercise/types";
import type { Lang } from "@/lib/types";
import type { Messages } from "@/messages";
import { learnMessages } from "@/messages/learn";
import { Heading } from "@/components/Heading";
import { ChevronRight, Info } from "lucide-react";
import { GuideFigure } from "./GuideFigure";
import styles from "./GuidePreviews.module.css";
import { ExerciseCard } from "./ExerciseCard";
import { rooted } from "@/messages/rooted";
import { GuidePlayer } from "./GuidePlayer";

type Props = {
  lang: Lang;
  t: Messages;
  onSelect: (exercise: ExerciseItem) => void;
};

export function ExerciseLibrary({ lang, t, onSelect }: Props) {
  const [category, setCategory] = useState<ExerciseCategory | "all">("all");
  const [activeGuide, setActiveGuide] = useState<GuideMove | null>(null);
  const ex = t.exercise;
  const lt = learnMessages[lang];
  const visible = filterExercisesByCategory(EXERCISE_CATALOG, category);

  if (activeGuide) {
    return <GuidePlayer move={activeGuide} lang={lang} onExit={() => setActiveGuide(null)} />;
  }

  return (
    <main className="screen has-nav">
      <Heading>{rooted[lang].learn}</Heading>

      <section data-guided-moves className={styles.guides} aria-labelledby="provisional-guides-heading">
        <h2 id="provisional-guides-heading">{lt.sectionTitle}</h2>
        <div className={styles.notice} role="note">
          <Info aria-hidden size={26} />
          <div><strong>{lt.awaitingBadge}</strong>{lt.sectionHint}</div>
        </div>
        {PROVISIONAL_GUIDES.map((guide) => (
          <article key={guide.id} className={styles.row}>
            <GuideFigure slug={guide.slug} />
            <div>
              <h3 id={guide.id}>{guide.title[lang]}</h3>
              {guide.reviewStatus === "approved" && <p>{guide.summary[lang]}</p>}
              <span className="sr-only">
                {guide.posture === "seated" ? lt.postureSeated : lt.postureStandingChair}
                {guide.reviewStatus === "demo" && " · " + lt.awaitingBadge}
              </span>
              <button type="button" aria-describedby={guide.id} onClick={() => setActiveGuide(guide)}>
                {lt.openBtn} <ChevronRight aria-hidden size={22} />
              </button>
            </div>
          </article>
        ))}
      </section>

      <h2>{ex.title}</h2>
      <p className="demo-banner" role="note">
        {ex.demoBanner}
      </p>

      <div className="chip-row" role="group" aria-label={ex.title}>
        <button
          type="button"
          className="chip"
          aria-pressed={category === "all"}
          onClick={() => setCategory("all")}
        >
          {ex.allCategories}
        </button>
        {EXERCISE_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            className="chip"
            aria-pressed={category === cat}
            onClick={() => setCategory(cat)}
          >
            {ex.categories[cat]}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="note">{ex.emptyCategory}</p>
      ) : (
        <div className="exercise-list" data-section="demo-catalog">
          {visible.map((exercise) => (
            <ExerciseCard key={exercise.id} exercise={exercise} lang={lang} t={t} onStart={onSelect} />
          ))}
        </div>
      )}
    </main>
  );
}
