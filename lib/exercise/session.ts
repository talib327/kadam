import { addLog } from "@/lib/streak";
import type { Log } from "@/lib/types";
import type { ExerciseItem } from "./types";

export type SessionStatus =
  | "IDLE"
  | "STARTING"
  | "INSTRUCTION"
  | "ACTIVE"
  | "PAUSED"
  | "COMPLETED"
  | "EXITED";

export type SessionState = {
  status: SessionStatus;
  exercise: ExerciseItem | null;
  stepIndex: number;
  remainingSeconds: number | null;
  elapsedSeconds: number;
  repeatCount: number;
  slower: boolean;
  /** True when user tapped Pause from ACTIVE/INSTRUCTION, so Resume returns cleanly. */
  statusBeforePause: "INSTRUCTION" | "ACTIVE" | null;
  /** Prevents duplicate completion confirmation / logging. */
  completionLogged: boolean;
  helpVisible: boolean;
};

export type SessionEvent =
  | { type: "START"; exercise: ExerciseItem }
  | { type: "SHOW_INSTRUCTION" }
  | { type: "BEGIN_STEP" }
  | { type: "TICK" }
  | { type: "NEXT" }
  | { type: "PREVIOUS" }
  | { type: "REPEAT" }
  | { type: "PAUSE" }
  | { type: "RESUME" }
  | { type: "SLOWER" }
  | { type: "SET_SLOWER"; value: boolean }
  | { type: "HELP" }
  | { type: "DISMISS_HELP" }
  | { type: "STOP" }
  | { type: "MARK_LOGGED" }
  | { type: "RESET" };

export const INITIAL_SESSION_STATE: SessionState = {
  status: "IDLE",
  exercise: null,
  stepIndex: 0,
  remainingSeconds: null,
  elapsedSeconds: 0,
  repeatCount: 0,
  slower: false,
  statusBeforePause: null,
  completionLogged: false,
  helpVisible: false,
};

function stepDuration(exercise: ExerciseItem, index: number): number | null {
  const step = exercise.steps[index];
  if (!step || step.durationSeconds == null || step.durationSeconds <= 0) return null;
  return step.durationSeconds;
}

export function sessionReducer(state: SessionState, event: SessionEvent): SessionState {
  switch (event.type) {
    case "RESET":
      return INITIAL_SESSION_STATE;

    case "START": {
      if (!event.exercise.steps.length) return state;
      return {
        ...INITIAL_SESSION_STATE,
        status: "STARTING",
        exercise: event.exercise,
        stepIndex: 0,
        remainingSeconds: stepDuration(event.exercise, 0),
      };
    }

    case "SHOW_INSTRUCTION": {
      if (!state.exercise || state.status !== "STARTING") return state;
      return {
        ...state,
        status: "INSTRUCTION",
        remainingSeconds: state.remainingSeconds ?? stepDuration(state.exercise, state.stepIndex),
      };
    }

    case "BEGIN_STEP": {
      if (!state.exercise) return state;
      if (state.status !== "STARTING" && state.status !== "INSTRUCTION") return state;
      return {
        ...state,
        status: "ACTIVE",
        remainingSeconds: state.remainingSeconds ?? stepDuration(state.exercise, state.stepIndex),
        helpVisible: false,
      };
    }

    case "TICK": {
      if (state.status !== "ACTIVE" || !state.exercise) return state;
      const elapsedSeconds = state.elapsedSeconds + 1;
      if (state.remainingSeconds == null) {
        return { ...state, elapsedSeconds };
      }
      if (state.remainingSeconds <= 1) {
        return { ...state, elapsedSeconds, remainingSeconds: 0 };
      }
      return { ...state, elapsedSeconds, remainingSeconds: state.remainingSeconds - 1 };
    }

    case "NEXT": {
      if (!state.exercise) return state;
      if (state.status === "COMPLETED" || state.status === "EXITED" || state.status === "IDLE") return state;
      const lastIndex = state.exercise.steps.length - 1;
      if (state.stepIndex >= lastIndex) {
        return {
          ...state,
          status: "COMPLETED",
          remainingSeconds: null,
          statusBeforePause: null,
          helpVisible: false,
        };
      }
      const nextIndex = state.stepIndex + 1;
      return {
        ...state,
        status: "INSTRUCTION",
        stepIndex: nextIndex,
        remainingSeconds: stepDuration(state.exercise, nextIndex),
        statusBeforePause: null,
        helpVisible: false,
      };
    }

    case "PREVIOUS": {
      if (!state.exercise) return state;
      if (state.status === "COMPLETED" || state.status === "EXITED" || state.status === "IDLE") return state;
      const prevIndex = Math.max(0, state.stepIndex - 1);
      return {
        ...state,
        status: "INSTRUCTION",
        stepIndex: prevIndex,
        remainingSeconds: stepDuration(state.exercise, prevIndex),
        statusBeforePause: null,
        helpVisible: false,
      };
    }

    case "REPEAT": {
      if (!state.exercise) return state;
      if (state.status === "COMPLETED" || state.status === "EXITED" || state.status === "IDLE") return state;
      // Preserve PAUSED state when repeating while paused unless user explicitly resumes.
      if (state.status === "PAUSED") {
        return {
          ...state,
          repeatCount: state.repeatCount + 1,
          helpVisible: false,
        };
      }
      return {
        ...state,
        status: "INSTRUCTION",
        remainingSeconds: stepDuration(state.exercise, state.stepIndex),
        repeatCount: state.repeatCount + 1,
        statusBeforePause: null,
        helpVisible: false,
      };
    }

    case "PAUSE": {
      if (state.status !== "ACTIVE" && state.status !== "INSTRUCTION") return state;
      return {
        ...state,
        status: "PAUSED",
        statusBeforePause: state.status,
      };
    }

    case "RESUME": {
      if (state.status !== "PAUSED") return state;
      return {
        ...state,
        status: state.statusBeforePause ?? "ACTIVE",
        statusBeforePause: null,
        helpVisible: false,
      };
    }

    case "SLOWER": {
      if (!state.exercise) return state;
      return { ...state, slower: !state.slower };
    }

    case "SET_SLOWER": {
      if (!state.exercise || state.slower === event.value) return state;
      return { ...state, slower: event.value };
    }

    case "HELP": {
      if (!state.exercise) return state;
      return { ...state, helpVisible: true };
    }

    case "DISMISS_HELP":
      return { ...state, helpVisible: false };

    case "STOP": {
      if (state.status === "IDLE" || state.status === "EXITED") return state;
      return {
        ...state,
        status: "EXITED",
        statusBeforePause: null,
        helpVisible: false,
      };
    }

    case "MARK_LOGGED":
      return { ...state, completionLogged: true };

    default:
      return state;
  }
}

export function formatTimer(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

/**
 * Only logs an exercise completion when:
 * 1. The user explicitly confirmed "Yes" (caller passes confirmed = true),
 * 2. The exercise content is professionally approved (never auto-logs demo placeholders), and
 * 3. Completion has not already been logged in this session.
 */
export function applyConfirmedExerciseLog(
  logs: Log[],
  exercise: ExerciseItem,
  today: string,
  confirmed: boolean,
  alreadyLogged: boolean,
): { logs: Log[]; didLog: boolean; reason: "logged" | "demo" | "declined" | "already_logged" | "duplicate" } {
  if (!confirmed) return { logs, didLog: false, reason: "declined" };
  if (alreadyLogged) return { logs, didLog: false, reason: "already_logged" };
  if (exercise.reviewStatus !== "approved") return { logs, didLog: false, reason: "demo" };

  const updated = addLog(logs, exercise.activityType, today, today);
  if (updated === logs) return { logs, didLog: false, reason: "duplicate" };
  return { logs: updated, didLog: true, reason: "logged" };
}
