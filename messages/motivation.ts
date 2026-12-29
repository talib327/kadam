import type { Lang } from "@/lib/types";
export type { MotivationCategory, MotivationMessages } from "./motivation/types";
import type { MotivationMessages } from "./motivation/types";

// Synchronous catalog for tests. Client screens use the lazy-loaded language bundle.
import { motivation as en } from "./motivation/en";
import { motivation as hi } from "./motivation/hi";
import { motivation as kn } from "./motivation/kn";
import { motivation as bn } from "./motivation/bn";
import { motivation as ta } from "./motivation/ta";
import { motivation as te } from "./motivation/te";
import { motivation as mr } from "./motivation/mr";
import { motivation as gu } from "./motivation/gu";
import { motivation as ml } from "./motivation/ml";
import { motivation as pa } from "./motivation/pa";
import { motivation as or } from "./motivation/or";

export const motivationMessages: Record<Lang, MotivationMessages> = {
  en,
  hi,
  kn,
  bn,
  ta,
  te,
  mr,
  gu,
  ml,
  pa,
  or,
};
