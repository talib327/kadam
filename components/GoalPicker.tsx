"use client";

import { formatNumber } from "@/lib/i18n/formatting";
import { DAILY_GOAL_CHOICES } from "@/lib/movement";
import type { Lang } from "@/lib/types";

type Props = {
  lang: Lang;
  goal: number;
  unitLabel: string;
  label: string;
  onChange: (minutes: number) => void;
};

/** Personal daily activity minutes goal picker adapted from Akash's GoalPicker.tsx. */
export function GoalPicker({ lang, goal, unitLabel, label, onChange }: Props) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {DAILY_GOAL_CHOICES.map((minutes) => (
        <button
          key={minutes}
          type="button"
          aria-pressed={minutes === goal}
          onClick={() => onChange(minutes)}
          className="min-h-11 rounded-xl border border-line bg-white px-3 text-sm font-semibold text-ink aria-pressed:border-green aria-pressed:bg-[#edf3e3] aria-pressed:text-green"
        >
          {formatNumber(minutes, lang)} {unitLabel}
        </button>
      ))}
    </div>
  );
}
