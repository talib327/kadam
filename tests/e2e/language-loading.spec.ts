import { expect, test, type Page } from "@playwright/test";
import { languageNames, messages } from "../../messages";

const diary = {
  lang: "en", name: "QA", activities: ["walk"], goals: [],
  logs: [{activity:"walk", date:"2026-12-26", minutes:20}],
  timer: {activity:"walk", date:"2026-12-27", started:1000, elapsed:5000, paused:true},
};

async function openDiary(page: Page) {
  await page.addInitScript(profile => {
    if (!localStorage.getItem("kadam.v1")) localStorage.setItem("kadam.v1", JSON.stringify(profile));
  }, diary);
  await page.goto("/");
  await page.getByRole("button", {name:"Speak", exact:true}).waitFor();
  await page.waitForLoadState("networkidle");
}

const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("kadam.v1")!));

test("latest language wins even when an earlier chunk arrives last", async ({page}) => {
  await openDiary(page);
  const select = page.locator(".language select");
  let release!: () => void;
  const hold = new Promise<void>(resolve => { release = resolve; });
  let first = "";
  await page.route("**/*.js*", async route => {
    if (!first) {
      first = route.request().url();
      await hold;
    }
    await route.continue();
  });
  await select.selectOption("ta");
  await expect.poll(() => first).not.toBe("");
  await expect(page.getByRole("heading",{name:messages.en.greeting("QA")})).toBeVisible();
  expect(await saved(page)).toEqual(diary);
  await select.selectOption("bn");
  await expect(page.locator("html")).toHaveAttribute("lang","bn");
  const done = page.waitForResponse(first);
  release();
  await (await done).finished();
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("heading",{name:messages.bn.greeting("QA")})).toBeVisible();
  expect(await saved(page)).toEqual({...diary,lang:"bn"});
  const extra: string[] = [];
  page.on("request", req => { if (req.resourceType() === "script") extra.push(req.url()); });
  for (const lang of ["en", "ta", "bn"]) {
    await select.selectOption(lang);
    await expect(page.locator("html")).toHaveAttribute("lang",lang);
  }
  expect(extra).toEqual([]);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang","bn");
  expect(await saved(page)).toEqual({...diary,lang:"bn"});
});

test("a failed switch keeps the original diary and allows retry", async ({page}) => {
  await openDiary(page);
  await page.route("**/*.js*", route => route.abort());
  await page.locator(".language select").selectOption("kn");
  const retry = page.getByRole("alert").getByRole("button",{name:new RegExp(languageNames.kn)});
  await expect(retry).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang","en");
  expect(await saved(page)).toEqual(diary);
  await page.unroute("**/*.js*");
  await retry.click();
  await expect(page.locator("html")).toHaveAttribute("lang","kn");
  expect(await saved(page)).toEqual({...diary,lang:"kn"});
});
