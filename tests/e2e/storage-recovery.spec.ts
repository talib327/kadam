import { expect, test, type Page } from "@playwright/test";
import { messages } from "../../messages";

const diary = { name: "QA", lang: "en", activities: ["walk"], goals: [], logs: [] };
const read = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("kadam.v1")!));

test("denied storage can be retried without losing the diary", async ({page}) => {
  await page.addInitScript(data => {
    if (sessionStorage.once) return;
    sessionStorage.once = "1";
    localStorage.setItem("kadam.v1", JSON.stringify(data));
    Object.defineProperty(window, "localStorage", {get(){throw new DOMException("Denied","SecurityError");}});
  }, diary);
  await page.goto("/");
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Allow storage");
  await page.getByRole("button",{name:"Try again"}).click();
  await expect(page.locator(".today-week")).toBeVisible();
  expect(await read(page)).toEqual(diary);
});

test("damaged data does not open setup or get overwritten", async ({page}) => {
  await page.addInitScript(() => {if (!sessionStorage.once) {
    sessionStorage.once = "1";
    localStorage.setItem("kadam.v1", "{");
  }});
  await page.goto("/");
  await expect(page.getByRole("main").getByRole("alert")).toContainText("cannot be read");
  await page.reload();
  await expect(page.getByText("Choose your language")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("kadam.v1"))).toBe("{");
});

test("unknown language retains a legacy diary and timer", async ({page}) => {
  const legacy = {...diary, lang:"xx", logs:[{activity:"walk",date:"2026-12-20"}],
    timer:{activity:"walk", date:"2026-12-20", started:1, elapsed:9000, paused:true}};
  await page.addInitScript(data => localStorage.setItem("kadam.v1", JSON.stringify(data)), legacy);
  await page.goto("/");
  await expect(page.getByRole("button",{name:"Resume", exact:true})).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang","en");
  expect(await read(page)).toEqual(legacy);
});

function failOnce(page: Page) {
  return page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function () {
      Storage.prototype.setItem = original;
      throw new DOMException("Full","QuotaExceededError");
    };
  });
}

async function dismiss(page: Page) {
    const error = page.getByRole("dialog",{name:/Not saved/});
    await expect(error).toBeVisible();
    await error.getByRole("button",{name:"Back"}).click();
}

test("setup and language selection can be retried without lost input", async ({page}) => {
  const t = messages.en;
  const button = (name: string) => page.getByRole("button", {name, exact: true});
  await page.goto("/");
  await button("English").click();
  await page.getByLabel(t.nameTitle).fill("QA");
  await button(t.next).click();
  await page.getByRole("button", {name:t.activity.walk}).click();
  await button(t.next).click();
  await page.getByLabel(t.adult).check();
  await failOnce(page);
  await button(t.start).click();
  await dismiss(page);
  expect(await read(page)).toBeNull();
  await button(t.start).click();
  await expect(page.locator(".today-week")).toBeVisible();
  const before = await read(page);
  await failOnce(page);
  await page.locator(".language select").selectOption("hi");
  await dismiss(page);
  expect(await read(page)).toEqual(before);
  await page.locator(".language select").selectOption("hi");
  await expect(page.locator("html")).toHaveAttribute("lang","hi");
  expect(await read(page)).toEqual({...before,lang:"hi"});
});

test("quota failures preserve manual entry, timer and diary for retry", async ({page}) => {
  await page.addInitScript(data => localStorage.setItem("kadam.v1",JSON.stringify(data)), diary);
  await page.goto("/");
  const button = (name:string) => page.getByRole("button",{name,exact:true});
  await expect(page.locator(".today-week")).toBeVisible();
  await failOnce(page);
  await page.locator(".activity-row .activity").first().click();
  await dismiss(page);
  expect(await read(page)).toEqual(diary);
  await button("Add minutes").click();
  const input = page.getByRole("dialog").getByRole("textbox");
  await input.fill("17");
  await failOnce(page);
  await input.press("Enter");
  await dismiss(page);
  await expect(input).toHaveValue("17");
  await input.press("Enter");
  expect((await read(page)).logs).toHaveLength(1);
  await button("Start").first().click();
  await failOnce(page);
  await button("Finish").click();
  await dismiss(page);
  expect((await read(page)).timer).toBeTruthy();
  expect((await read(page)).logs).toHaveLength(1);
  await button("Finish").click();
  expect((await read(page)).logs).toHaveLength(2);
});
