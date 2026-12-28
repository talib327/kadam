#!/usr/bin/env node
/**
 * Kadam Content Studio / Dubbing — STRICTLY OFFLINE DRY-RUN MANIFEST BUILDER.
 *
 * SAFETY GUARANTEES:
 * - Never imports SarvamAIClient or any network module.
 * - Never reads API keys or environment files.
 * - Never uploads media, creates jobs, generates audio/video, or makes network requests.
 * - Has NO live execution flag.
 * - Keeps voice_cloning explicitly set to false.
 * - Uses Dubbing-specific Odia target code `or-IN` (NOT `od-IN`).
 */

const TARGET_LANGS = [
  "hi-IN",
  "kn-IN",
  "bn-IN",
  "ta-IN",
  "te-IN",
  "mr-IN",
  "gu-IN",
  "ml-IN",
  "pa-IN",
  "or-IN", // Dubbing API requires or-IN for Odia (od-IN is rejected).
];

const TUTORIAL_IDS = [
  "how_to_use",
  "log_activity",
  "kadam_saathi",
  "find_groups",
  "group_message",
  "virtual_plant",
  "exercise_companion",
];

const plan = {
  mode: "dry_run_only",
  networkRequests: 0,
  voiceCloningEnabled: false,
  note: "Offline manifest only. Replace sourceMediaPath with approved Kadam-owned master media before any future authorized Content Studio or Dubbing run.",
  plannedJobs: TUTORIAL_IDS.map((id) => ({
    tutorialId: id,
    sourceMediaPath: null,
    payloadPreview: {
      src_lang: "en-IN",
      target_langs: TARGET_LANGS,
      export_options: ["audio", "vtt"],
      voice_cloning: false,
      num_speakers: 1,
      register: "modern-colloquial",
      job_name: `kadam-tutorial-${id}`,
    },
  })),
};

console.log(JSON.stringify(plan, null, 2));
