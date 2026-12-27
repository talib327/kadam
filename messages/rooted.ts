import type { Lang } from "@/lib/types";

export type RootedMessages = typeof import("./en").rooted;

// Synchronous catalog for tests. Client screens use the selected language bundle.
import { rooted as en } from "./en";
import { rooted as hi } from "./hi";
import { rooted as kn } from "./kn";
import { rooted as bn } from "./bn";
import { rooted as ta } from "./ta";
import { rooted as te } from "./te";
import { rooted as mr } from "./mr";
import { rooted as gu } from "./gu";
import { rooted as ml } from "./ml";
import { rooted as pa } from "./pa";
import { rooted as or } from "./or";

export const rooted: Record<Lang, RootedMessages> = { en, hi, kn, bn, ta, te, mr, gu, ml, pa, or };
