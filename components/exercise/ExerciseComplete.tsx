import { formatTimer } from "@/lib/exercise/session";
import type { ExerciseItem } from "@/lib/exercise/types";
import type { Lang } from "@/lib/types";
import type { Messages } from "@/messages";
import { Heading } from "@/components/Heading";
import { Icon } from "@/components/Icon";

type Props = {
  exercise: ExerciseItem;
  elapsedSeconds: number;
  status: "COMPLETED" | "EXITED";
  lang: Lang;
  t: Messages;
  decision: "pending" | "logged" | "demo" | "declined" | "duplicate";
  onConfirmYes: () => void;
  onConfirmNo: () => void;
  onDone: () => void;
};

export function ExerciseComplete({
  exercise,
  elapsedSeconds,
  status,
  lang,
  t,
  decision,
  onConfirmYes,
  onConfirmNo,
  onDone,
}: Props) {
  const ex = t.exercise;

  if (status === "EXITED") {
    return (
      <main className="screen player-screen">
        <Heading>{ex.exitedTitle}</Heading>
        <div className="complete-card">
          <p className="complete-name">{exercise.title[lang]}</p>
          <p className="complete-time">
            {ex.elapsedLabel}: <strong>{formatTimer(elapsedSeconds)}</strong>
          </p>
          <p className="note">{ex.exitedNote}</p>
        </div>
        <button type="button" className="primary bottom" onClick={onDone}>
          {ex.backToLibrary}
        </button>
      </main>
    );
  }

  return (
    <main className="screen player-screen">
      <Heading>{ex.completeTitle}</Heading>

      <div className="complete-card">
        <p className="complete-name">{exercise.title[lang]}</p>
        <p className="complete-time">
          {ex.elapsedLabel}: <strong>{formatTimer(elapsedSeconds)}</strong>
        </p>

        {exercise.reviewStatus === "demo" && (
          <p className="demo-banner">{ex.completeDemoNote}</p>
        )}

        {decision === "pending" ? (
          <div className="confirm-block">
            <p className="confirm-question">{ex.completeQuestion}</p>
            <div className="confirm-actions">
              <button type="button" className="primary" onClick={onConfirmYes}>
                <Icon name="check" size={24} />
                {ex.yesLog}
              </button>
              <button type="button" className="quiet confirm-no" onClick={onConfirmNo}>
                {ex.noSkip}
              </button>
            </div>
          </div>
        ) : (
          <p className="feedback success" role="status">
            <Icon name="check" size={24} />
            <span>
              {decision === "logged"
                ? ex.loggedConfirmed
                : decision === "demo"
                  ? ex.demoNotLogged
                  : decision === "duplicate"
                    ? ex.alreadyLoggedToday
                    : ex.declinedNote}
            </span>
          </p>
        )}
      </div>

      <button type="button" className="primary bottom" onClick={onDone}>
        {ex.backToLibrary}
      </button>
    </main>
  );
}
