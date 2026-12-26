"use client";

import { useState } from "react";
import { EXERCISE_CATALOG, EXERCISE_CATEGORIES, filterExercisesByCategory } from "@/lib/exercise/catalog";
import type { ExerciseCategory, ExerciseItem } from "@/lib/exercise/types";
import type { Lang } from "@/lib/types";
import type { Messages } from "@/messages";
import { Heading } from "@/components/Heading";
import { ExerciseCard } from "./ExerciseCard";

type Props = {
  lang: Lang;
  t: Messages;
  onSelect: (exercise: ExerciseItem) => void;
};

export function ExerciseLibrary({ lang, t, onSelect }: Props) {
  const [category, setCategory] = useState<ExerciseCategory | "all">("all");
  const ex = t.exercise;
  const visible = filterExercisesByCategory(EXERCISE_CATALOG, category);

  return (
    <main className="screen has-nav">
      <Heading>{ex.title}</Heading>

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
        <div className="exercise-list">
          {visible.map((exercise) => (
            <ExerciseCard
              key={exercise.id}
              exercise={exercise}
              lang={lang}
              t={t}
              onStart={onSelect}
            />
          ))}
        </div>
      )}
    </main>
  );
}
