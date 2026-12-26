import type { IllustrationKind } from "@/lib/exercise/types";

type Props = {
  kind: IllustrationKind;
  size?: "card" | "hero";
};

/**
 * Simple, calm flat illustrations matching Kadam's warm palette.
 * Decorative (aria-hidden): instructions and titles always carry the full meaning.
 */
export function ExerciseIllustration({ kind, size = "card" }: Props) {
  const cls = size === "hero" ? "exercise-illustration hero" : "exercise-illustration card";

  return (
    <div className={cls} aria-hidden="true">
      <svg viewBox="0 0 200 140" width="100%" height="100%" role="presentation">
        {kind === "morning" && (
          <>
            <circle cx="100" cy="64" r="28" fill="#FFD166" />
            <g stroke="#B17D18" strokeWidth="4" strokeLinecap="round">
              <line x1="100" y1="20" x2="100" y2="28" />
              <line x1="62" y1="36" x2="68" y2="42" />
              <line x1="138" y1="36" x2="132" y2="42" />
              <line x1="50" y1="64" x2="58" y2="64" />
              <line x1="142" y1="64" x2="150" y2="64" />
            </g>
            <path d="M20 96 Q60 78 100 96 T180 96 L180 140 L20 140 Z" fill="#1769AA" opacity="0.18" />
            <circle cx="100" cy="76" r="10" fill="#1769AA" />
            <path d="M100 88 L100 116 M84 102 L100 92 L116 102" stroke="#1769AA" strokeWidth="7" strokeLinecap="round" fill="none" />
          </>
        )}

        {kind === "chair" && (
          <>
            <rect x="64" y="88" width="72" height="10" rx="5" fill="#52636D" />
            <rect x="68" y="52" width="10" height="44" rx="5" fill="#52636D" />
            <rect x="70" y="96" width="8" height="30" rx="4" fill="#52636D" />
            <rect x="122" y="96" width="8" height="30" rx="4" fill="#52636D" />
            <circle cx="102" cy="40" r="11" fill="#1769AA" />
            <path
              d="M96 54 L96 86 L124 86 L132 122 M96 64 L118 72"
              stroke="#1769AA"
              strokeWidth="8"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </>
        )}

        {kind === "stretch" && (
          <>
            <circle cx="100" cy="36" r="11" fill="#1769AA" />
            <path
              d="M100 50 L100 88 M72 40 L100 60 L128 40 M82 122 L100 88 L118 122"
              stroke="#1769AA"
              strokeWidth="8"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <circle cx="100" cy="70" r="46" fill="none" stroke="#1769AA" strokeWidth="2.5" strokeDasharray="6 6" opacity="0.35" />
          </>
        )}

        {kind === "yoga" && (
          <>
            <ellipse cx="100" cy="112" rx="54" ry="12" fill="#1769AA" opacity="0.16" />
            <circle cx="100" cy="38" r="12" fill="#1769AA" />
            <path
              d="M100 54 L100 88 M72 78 Q100 62 128 78 M68 106 Q100 84 132 106 M70 108 L130 108"
              stroke="#1769AA"
              strokeWidth="8"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </>
        )}

        {kind === "walk" && (
          <>
            <path d="M26 116 L174 116" stroke="#52636D" strokeWidth="4" strokeLinecap="round" strokeDasharray="8 8" />
            <circle cx="102" cy="32" r="11" fill="#1769AA" />
            <path
              d="M100 46 L94 82 M78 62 L98 54 L120 66 M94 82 L76 112 M94 82 L118 112"
              stroke="#1769AA"
              strokeWidth="8"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </>
        )}

        {kind === "breath" && (
          <>
            <circle cx="100" cy="70" r="44" fill="#1769AA" opacity="0.1" />
            <circle cx="100" cy="70" r="30" fill="#1769AA" opacity="0.18" />
            <circle cx="100" cy="70" r="16" fill="#1769AA" />
            <path d="M62 70 Q80 56 100 70 T138 70" stroke="#FFF8EB" strokeWidth="3" fill="none" strokeLinecap="round" />
          </>
        )}
      </svg>
    </div>
  );
}
