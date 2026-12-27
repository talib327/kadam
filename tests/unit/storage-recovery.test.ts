import { afterEach, expect, it, vi } from "vitest";
import { readDiary, save, update } from "@/lib/store";
import type { State } from "@/lib/types";
import { SUPPORTED_LANGS } from "@/lib/i18n/languages";

const profile: State = { lang: "hi", name: "Test", activities: ["walk"], goals: [],
  logs: [{ activity: "walk", date: "2026-12-27" }] };

afterEach(() => { vi.unstubAllGlobals(); });

it("distinguishes blocked storage from a new diary and retries reads", () => {
  const getItem = vi.fn().mockImplementationOnce(() => { throw new Error("denied"); }).mockReturnValue(null);
  vi.stubGlobal("localStorage", { getItem });
  expect(readDiary()).toBe("blocked");
  expect(readDiary()).toBeNull();
});

it.each(["{", "", "{}", "null", ...[{logs: {}}, {activities: null}, {timer: {}}, {logs: [null]}]
  .map(change => JSON.stringify({ ...profile, ...change }))])("preserves unreadable data %s", raw => {
  const setItem = vi.fn();
  vi.stubGlobal("localStorage", {getItem: () => raw, setItem});
  expect(readDiary()).toBe("damaged");
  expect(save(profile)).toBe(false);
  expect(setItem).not.toHaveBeenCalled();
});

it.each([...SUPPORTED_LANGS, "xx", null, "", 42, undefined])("loads legacy logs with language %s", lang => {
  const setItem = vi.fn();
  vi.stubGlobal("localStorage", {getItem: () => JSON.stringify({...profile, lang}), setItem});
  expect(readDiary()).toEqual({...profile, lang: SUPPORTED_LANGS.some(l => l === lang) ? lang : "en"});
  expect(setItem).not.toHaveBeenCalled();
});

it("does not duplicate changes when retrying a failed save", () => {
  let raw = JSON.stringify(profile);
  const setItem = vi.fn((_key: string, text: string) => {raw = text;})
    .mockImplementationOnce(() => {throw new Error("full");});
  vi.stubGlobal("localStorage", {getItem: () => raw, setItem});
  const append = (s: State) => ({logs: [...s.logs, profile.logs[0]]});
  expect(update(append)).toBe(false);
  expect(JSON.parse(raw)).toEqual(profile);
  expect(update(append)).toBe(true);
  expect(JSON.parse(raw).logs).toHaveLength(2);
});
