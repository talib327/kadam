import type { Messages } from "@/messages";
import type { DesignMessages } from "@/messages/design";
import type { RootedMessages } from "@/messages/rooted";
import type { LearnMessages } from "@/messages/learn";
import type { MotivationMessages } from "@/messages/motivation/types";
import { isSupportedLang, type Lang } from "./languages";

export type LanguageBundle = {
  messages: Messages;
  design: DesignMessages;
  rooted: RootedMessages;
  learn: LearnMessages;
  motivation: MotivationMessages;
};

// Keep paths explicit so each client chunk contains just one language.
const loaders: Record<Lang, () => Promise<LanguageBundle>> = {
  en: () => import("@/messages/en"),
  hi: () => import("@/messages/hi"),
  kn: () => import("@/messages/kn"),
  bn: () => import("@/messages/bn"),
  ta: () => import("@/messages/ta"),
  te: () => import("@/messages/te"),
  mr: () => import("@/messages/mr"),
  gu: () => import("@/messages/gu"),
  ml: () => import("@/messages/ml"),
  pa: () => import("@/messages/pa"),
  or: () => import("@/messages/or"),
};

const ready = new Map<Lang, LanguageBundle>();
const pending = new Map<Lang, Promise<LanguageBundle>>();

export function loadMessages(lang: Lang): Promise<LanguageBundle> {
  if (!isSupportedLang(lang)) return Promise.reject(new Error("Unsupported language"));
  const cached = ready.get(lang);
  if (cached) return Promise.resolve(cached);
  const request = pending.get(lang);
  if (request) return request;

  const promise = loaders[lang]().then(bundle => {
    if (!bundle.messages || !bundle.design || !bundle.rooted || !bundle.learn || !bundle.motivation) {
      throw new Error("Incomplete language bundle");
    }
    ready.set(lang, bundle);
    return bundle;
  }).finally(() => pending.delete(lang));
  pending.set(lang, promise);
  return promise;
}

export function hasMessages(lang: Lang) {
  return ready.has(lang);
}

// The page and language pickers wait for loadMessages before rendering a language.
export function getBundle(lang: Lang): LanguageBundle {
  const bundle = ready.get(lang);
  if (!bundle) throw new Error("Language has not loaded: " + lang);
  return bundle;
}
