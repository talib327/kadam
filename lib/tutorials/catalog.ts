export const TUTORIAL_IDS = [
  "how_to_use",
  "log_activity",
  "kadam_saathi",
  "find_groups",
  "group_message",
  "virtual_plant",
  "exercise_companion",
] as const;

export type TutorialId = (typeof TUTORIAL_IDS)[number];

export type TutorialMediaEntry = {
  id: TutorialId;
  /** Real approved asset paths ONLY — null until genuine Studio/Dubbing assets exist. */
  audioUrl: string | null;
  videoUrl: string | null;
  captionsUrl: string | null;
  isDemoOnly: boolean;
  status: "text_only" | "approved_media";
};

/**
 * Approved tutorial media manifest.
 * Intentionally contains ZERO fabricated audio/video paths.
 * Replace null entries only after authorized Content Studio / Dubbing assets are reviewed and added to /public.
 */
export const TUTORIAL_MEDIA_MANIFEST: readonly TutorialMediaEntry[] = [
  { id: "how_to_use", audioUrl: null, videoUrl: null, captionsUrl: null, isDemoOnly: false, status: "text_only" },
  { id: "log_activity", audioUrl: null, videoUrl: null, captionsUrl: null, isDemoOnly: false, status: "text_only" },
  { id: "kadam_saathi", audioUrl: null, videoUrl: null, captionsUrl: null, isDemoOnly: false, status: "text_only" },
  { id: "find_groups", audioUrl: null, videoUrl: null, captionsUrl: null, isDemoOnly: true, status: "text_only" },
  { id: "group_message", audioUrl: null, videoUrl: null, captionsUrl: null, isDemoOnly: true, status: "text_only" },
  { id: "virtual_plant", audioUrl: null, videoUrl: null, captionsUrl: null, isDemoOnly: false, status: "text_only" },
  { id: "exercise_companion", audioUrl: null, videoUrl: null, captionsUrl: null, isDemoOnly: true, status: "text_only" },
] as const;

export function getTutorialMedia(id: TutorialId): TutorialMediaEntry {
  return (
    TUTORIAL_MEDIA_MANIFEST.find((item) => item.id === id) ?? {
      id,
      audioUrl: null,
      videoUrl: null,
      captionsUrl: null,
      isDemoOnly: false,
      status: "text_only",
    }
  );
}
