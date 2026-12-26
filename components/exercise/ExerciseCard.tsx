import type { ExerciseItem } from "@/lib/exercise/types";
import type { Lang } from "@/lib/types";
import type { Messages } from "@/messages";
import { Icon } from "@/components/Icon";
import { ExerciseIllustration } from "./ExerciseIllustration";

type Props = {
  exercise: ExerciseItem;
  lang: Lang;
  t: Messages;
  onStart: (exercise: ExerciseItem) => void;
};

export function ExerciseCard({ exercise, lang, t, onStart }: Props) {
  const ex = t.exercise;

  return (
    <article className="exercise-card">
      <ExerciseIllustration kind={exercise.illustration} size="card" />

      <div className="exercise-card-body">
        <div className="exercise-card-top">
          <h3>{exercise.title[lang]}</h3>
          {exercise.reviewStatus === "demo" && (
            <span className="demo-badge">{ex.demoBadge}</span>
          )}
        </div>

        <ul className="exercise-meta" aria-label={exercise.title[lang]}>
          <li>{ex.minutes(exercise.estimatedMinutes)}</li>
          <li>{ex.difficulty[exercise.difficulty]}</li>
          <li>{ex.posture[exercise.posture]}</li>
        </ul>

        <button
          type="button"
          className="primary exercise-start-btn"
          onClick={() => onStart(exercise)}
        >
          <Icon name="play" size={24} />
          {ex.start}
        </button>
      </div>
    </article>
  );
}
