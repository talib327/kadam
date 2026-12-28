"use client";

import { formatNumber } from "@/lib/i18n/formatting";
import type { Lang } from "@/lib/types";
import { BATCH4_MESSAGES } from "@/messages/batch4";

type Props = {
  minutes: number;
  goal: number;
  lang: Lang;
  unitLabel: string;
  compact?: boolean;
};

/**
 * Compact daily Move Ring adapted from Akash's MoveRing.tsx.
 * Calm, non-judgmental progress indicator with accessible screen-reader summary.
 */
export function MoveRing({ minutes, goal, lang, unitLabel, compact = false }: Props) {
  const safeGoal = Math.max(1, goal);
  const safeMinutes = Math.max(0, minutes);
  const complete = safeMinutes >= safeGoal;
  const remaining = Math.max(0, safeGoal - safeMinutes);
  const pct = Math.min(100, (safeMinutes / safeGoal) * 100);
  const size = compact ? 76 : 96;
  const b4 = BATCH4_MESSAGES[lang];

  return (
    <div className="inline-flex items-center gap-3" data-move-ring>
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        aria-hidden="true"
        className="shrink-0"
      >
        <circle cx="50" cy="50" r="42" fill="none" stroke="#dce5d4" strokeWidth="10" />
        {safeMinutes > 0 && (
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke="#14532d"
            strokeWidth="10"
            strokeLinecap="round"
            pathLength="100"
            strokeDasharray="100 100"
            strokeDashoffset={100 - pct}
            transform="rotate(-90 50 50)"
          />
        )}
        <text
          x="50"
          y="56"
          textAnchor="middle"
          fontSize="20"
          fontWeight="700"
          fill="#1f2a24"
        >
          {complete ? formatNumber(safeMinutes, lang) : `${formatNumber(safeMinutes, lang)}/${formatNumber(safeGoal, lang)}`}
        </text>
      </svg>
      <div className="min-w-0 text-sm">
        <p className="font-bold text-ink">
          {formatNumber(safeMinutes, lang)} / {formatNumber(safeGoal, lang)} {unitLabel}
        </p>
        <p className="text-muted" role="status">
          {complete
            ? b4.dailyGoalReached
            : b4.dailyGoalRemaining(remaining)}
        </p>
      </div>
    </div>
  );
}
