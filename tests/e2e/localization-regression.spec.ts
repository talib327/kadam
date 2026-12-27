import { expect, test } from "@playwright/test";
import { SUPPORTED_LANGS } from "../../lib/i18n/languages";
import { messages } from "../../messages";
import { rooted } from "../../messages/rooted";
import { recovery } from "../../messages/recovery";

const digits = { en:"30", hi:"३०", kn:"೩೦", bn:"৩০", ta:"௩௦", te:"౩౦", mr:"३०", gu:"૩૦", ml:"൩൦", pa:"੩੦", or:"୩୦" };

for (const lang of SUPPORTED_LANGS) test("manual minutes in " + lang, async ({page}) => {
  await page.addInitScript(lang => {
    if (!localStorage.getItem("kadam.v1")) localStorage.setItem("kadam.v1", JSON.stringify({
      lang, name:"QA", activities:["walk"], logs:[], goals:[],
    }));
  }, lang);
  await page.goto("/");
  const t = messages[lang], r = rooted[lang];
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem("kadam.v1")!));
  await page.getByRole("button", {name: r.manual}).click();
  const dialog = page.getByRole("dialog");
  const field = dialog.getByRole("textbox");
  await field.fill("१८१");
  await field.press("Enter");
  await expect(dialog.getByRole("alert")).toHaveText(recovery[lang][4]);
  expect((await read()).logs).toHaveLength(0);
  await field.fill("");
  await page.keyboard.insertText(digits[lang]);
  await field.press("Enter");
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(page.locator(".diary .entry")).toHaveCount(1);
  expect((await read()).logs[0].minutes).toBe(30);
  if (lang === "or") {
    await expect(page.locator(".home-screen > header")).not.toContainText(/Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday/i);
    await page.setViewportSize({width:320,height:740});
    await page.addStyleTag({content:"html{font-size:200%!important}"});
    await page.locator(".activity-row").first().getByRole("button",{name:r.start}).click();
    const button = (name:string) => page.getByRole("button",{name,exact:true});
    await button(t.exercise.pause).click();
    await expect(button(r.reset)).toHaveCount(1);
    await button(t.exercise.resume).click();
    expect((await read()).timer.paused).toBe(false);
    await button(r.reset).click();
    expect((await read()).timer.elapsed).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  }
});
