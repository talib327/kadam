import type { Lang } from "@/lib/types";
export { LANGUAGE_NAMES as languageNames } from "@/lib/i18n/languages";
export type Messages = typeof import("./hi").hi;

// Synchronous catalog for tests. Client screens use the selected language bundle.
import { en } from "./en";
import { hi } from "./hi";
import { kn } from "./kn";
import { bn } from "./bn";
import { ta } from "./ta";
import { te } from "./te";
import { mr } from "./mr";
import { gu } from "./gu";
import { ml } from "./ml";
import { pa } from "./pa";
import { or } from "./or";

export const messages: Record<Lang, Messages> = { en, hi, kn, bn, ta, te, mr, gu, ml, pa, or };
