import type { ExerciseItem } from "@/lib/exercise/types";
import type { Lang } from "@/lib/types";
import type { Messages } from "@/messages";
import { Icon } from "../design/art";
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
    <article className="exercise-card overflow-hidden rounded-[24px] border border-line bg-white">
      <ExerciseIllustration kind={exercise.illustration} size="card" />

      <div className="p-4">
        <div className="flex flex-col-reverse items-start gap-2">
          <h3 className="font-display text-2xl font-semibold">{exercise.title[lang]}</h3>
          {exercise.reviewStatus === "demo" && (
            <span className="demo-badge rounded-full bg-paper px-2.5 py-1 text-sm font-semibold text-green">{ex.demoBadge}</span>
          )}
        </div>

        <ul className="exercise-meta mt-2 flex flex-wrap items-center gap-1.5 text-sm text-muted" aria-label={exercise.title[lang]}>
          <li className="flex items-center gap-1.5"><Icon name="clock" size={16}/>{ex.minutes(exercise.estimatedMinutes)}</li>
          <li>{ex.difficulty[exercise.difficulty]}</li>
          <li>{ex.posture[exercise.posture]}</li>
        </ul>

        <button
          type="button"
          className="exercise-start-btn mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-green hover:underline"
          onClick={() => onStart(exercise)}
        >
          {ex.start}<Icon name="arrow" size={16}/>
        </button>
      </div>
    </article>
  );
}
