import { elapsed } from "./movement";
import type { TimerState } from "./types";

/** Longest silence from the motion sensor that still counts as watching the whole walk. */
export const STEP_GAP_MS = 5000;
/** Consecutive steps required before counting, so picking up the phone isn't a walk. */
export const STEPS_IN_A_ROW = 6;
const FASTEST_MS = 300;
const SLOWEST_MS = 2000;

/**
 * Foreground step detector adapted from Akash's lib/steps.ts (Kadam team repo).
 * Accepts total acceleration magnitude in m/s^2 and timestamp (ms).
 * Never manufactures steps from elapsed time.
 */
export function stepCounter(): (acceleration: number, now: number) => number {
  let last: number | undefined;
  let rest = 0;
  let smooth = 0;
  let peak = 0;
  let usual = 0;
  let steppedAt = -Infinity;
  let row = 0;

  return (acceleration, now) => {
    if (!Number.isFinite(acceleration) || !Number.isFinite(now)) return 0;
    if (last === undefined || now - last > SLOWEST_MS) {
      rest = smooth = acceleration;
      peak = usual = row = 0;
      last = now;
      return 0;
    }
    const seconds = Math.max(0, (now - last) / 1000);
    last = now;
    rest += (acceleration - rest) * (1 - Math.exp(-seconds / 0.8));
    smooth += (acceleration - smooth) * (1 - Math.exp(-seconds / 0.08));
    const move = smooth - rest;

    if (move > Math.max(0.35, usual * 0.4)) peak = Math.max(peak, move);
    if (!peak || move > 0) return 0;

    const strength = peak;
    peak = 0;
    const since = now - steppedAt;
    if (since < FASTEST_MS) return 0;
    steppedAt = now;
    if (since > SLOWEST_MS) {
      row = 1;
      usual = strength;
      return 0;
    }
    usual += (strength - usual) * 0.2;
    row++;
    return row < STEPS_IN_A_ROW ? 0 : row === STEPS_IN_A_ROW ? STEPS_IN_A_ROW : 1;
  };
}

/**
 * Adds newly detected steps to the active walking timer and flags `missed`
 * when sensor coverage had a gap > STEP_GAP_MS (e.g. locked phone or backgrounded tab).
 */
export function addSteps(timer: TimerState, steps: number, now: number): TimerState {
  const safeSteps = Number.isInteger(steps) && steps >= 0 ? steps : 0;
  const walk = timer.walk ?? { steps: 0, seen: 0 };
  const seen = elapsed(timer, now);
  const gapMissed = seen - walk.seen > STEP_GAP_MS;
  return {
    ...timer,
    walk: {
      steps: walk.steps + safeSteps,
      seen,
      ...((walk.missed || gapMissed) ? { missed: true } : {}),
    },
  };
}

/**
 * Summarizes estimated steps and pace for a finished walk.
 * Omits `pace` whenever sensor coverage was incomplete so misleadingly low values are never shown.
 */
export function walked(
  timer: Pick<TimerState, "walk">,
  activeLengthMs: number,
): { steps?: number; pace?: number } {
  const walk = timer.walk;
  if (!walk || walk.steps <= 0) return {};
  const whole = !walk.missed && activeLengthMs - walk.seen <= STEP_GAP_MS;
  const denomMinutes = Math.max(activeLengthMs, walk.seen) / 60_000;
  const pace = whole && denomMinutes > 0 ? Math.round(walk.steps / denomMinutes) : undefined;
  return {
    steps: walk.steps,
    ...(pace !== undefined && Number.isFinite(pace) && pace <= 300 ? { pace } : {}),
  };
}
