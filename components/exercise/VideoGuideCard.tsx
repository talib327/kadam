"use client";

import { useState } from "react";
import { ImageOff, Play } from "lucide-react";
import { getVideoGuideDisplayName, type VideoGuide } from "@/lib/exercise/videoGuides";
import { formatNumber } from "@/lib/i18n/formatting";
import type { Lang } from "@/lib/types";
import { BATCH45_MESSAGES } from "@/messages/batch45";

type Props = {
  guide: VideoGuide;
  uiLang: Lang;
  posterUrl?: string;
  onOpen: (guide: VideoGuide) => void;
};

/**
 * Illustrated exercise card matching teammate Akash's reference design
 * with Kadam's design tokens:
 * - Warm cream (#FFF8EB) uncropped illustration container (object-contain).
 * - Rounded dark green border & footer (#24513b).
 * - Bold white localized title, duration, and 44x44px circular white play button.
 */
export function VideoGuideCard({ guide, uiLang, posterUrl, onOpen }: Props) {
  const [imgFailed, setImgFailed] = useState(false);
  const b45 = BATCH45_MESSAGES[uiLang];
  const displayName = getVideoGuideDisplayName(guide, uiLang);
  const showImage = Boolean(posterUrl) && !imgFailed;

  return (
    <button
      type="button"
      id={guide.id}
      data-guide-card={guide.id}
      aria-label={`${displayName}, ${b45.durationLabel(guide.estimatedMinutes)}. ${b45.previewBadge}`}
      onClick={() => onOpen(guide)}
      className="group flex h-full w-full flex-col overflow-hidden rounded-[20px] border-2 border-green bg-green text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green"
    >
      <div className="relative aspect-square w-full overflow-hidden bg-[#fff8eb]">
        {showImage ? (
          <img
            src={posterUrl}
            alt=""
            width={720}
            height={720}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-contain p-1.5 transition-transform duration-150 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-3 text-center text-muted">
            <ImageOff size={28} aria-hidden />
            <span className="text-xs font-medium">{b45.imageFallback}</span>
          </div>
        )}
      </div>

      <div className="flex w-full flex-1 items-end justify-between gap-2 bg-green px-3 py-3 text-white">
        <div className="min-w-0 flex-1">
          <span className="block break-words text-[15px] leading-snug font-bold text-white">
            {displayName}
          </span>
          <span className="mt-1 block text-xs font-medium text-[#e4edb7]">
            {formatNumber(guide.estimatedMinutes, uiLang)} {b45.durationLabel(guide.estimatedMinutes).replace(/^\d+\s*/, "")}
          </span>
        </div>
        <span
          aria-hidden="true"
          className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-green transition-transform duration-150 group-hover:scale-105"
        >
          <Play size={18} fill="currentColor" className="translate-x-[1px]" />
        </span>
      </div>
    </button>
  );
}
