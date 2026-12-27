import type { Lang } from "@/lib/types";

export type LearnMessages = {
  sectionTitle: string;
  sectionHint: string;
  awaitingBadge: string;
  postureSeated: string;
  postureStandingChair: string;
  openBtn: string;
  startBtn: string;
  pauseBtn: string;
  resumeBtn: string;
  repeatBtn: string;
  nextBtn: string;
  finishBtn: string;
  backBtn: string;
  stepOf: (current: number, total: number) => string;
  elapsedLabel: string;
  safetyTitle: string;
  drawingPending: string;
  audioMissing: string;
  pausedNotice: string;
  wakeLockActive: string;
  finishDemoNote: string;
  finishApprovedNote: (minutes: number) => string;
  doneTitle: string;
};

// Synchronous catalog for tests. Client screens use the selected language bundle.
import { learn as en } from "./en";
import { learn as hi } from "./hi";
import { learn as kn } from "./kn";
import { learn as bn } from "./bn";
import { learn as ta } from "./ta";
import { learn as te } from "./te";
import { learn as mr } from "./mr";
import { learn as gu } from "./gu";
import { learn as ml } from "./ml";
import { learn as pa } from "./pa";
import { learn as or } from "./or";

export const learnMessages: Record<Lang, LearnMessages> = { en, hi, kn, bn, ta, te, mr, gu, ml, pa, or };
