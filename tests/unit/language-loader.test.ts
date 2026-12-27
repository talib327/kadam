import { expect, it } from "vitest";
import { SUPPORTED_LANGS, type Lang } from "@/lib/i18n/languages";
import { getBundle, hasMessages, loadMessages } from "@/lib/i18n/loadMessages";
import { messages } from "@/messages";
import { designMessages } from "@/messages/design";
import { rooted } from "@/messages/rooted";
import { learnMessages } from "@/messages/learn";

it("deduplicates pending imports and retains only requested languages", async () => {
  expect(hasMessages("hi")).toBe(false);
  const first = loadMessages("hi");
  expect(loadMessages("hi")).toBe(first);
  const hi = await first;
  expect(await loadMessages("hi")).toBe(hi);
  expect(getBundle("hi")).toBe(hi);
  expect(hasMessages("ta")).toBe(false);
});

it.each(SUPPORTED_LANGS)("loads the complete %s contract", async lang => {
  const bundle = await loadMessages(lang);
  expect(bundle.messages).toEqual(messages[lang]);
  expect(bundle.design).toEqual(designMessages[lang]);
  expect(bundle.rooted).toEqual(rooted[lang]);
  expect(bundle.learn).toEqual(learnMessages[lang]);
});

it.each(["xx", "__proto__", "../en"])("rejects unsupported language %s", async key => {
  await expect(loadMessages(key as Lang)).rejects.toThrow("Unsupported language");
});
