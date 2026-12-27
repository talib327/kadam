import { expect, test } from "@playwright/test";
import { SUPPORTED_LANGS } from "../../lib/i18n/languages";
import { rooted } from "../../messages/rooted";

for (const lang of ["setup", ...SUPPORTED_LANGS] as const) {
  test("production startup JavaScript below 200 KB for " + lang, async ({page}) => {
    if (lang !== "setup") {
      await page.addInitScript(lang => localStorage.setItem("kadam.v1",JSON.stringify({
        lang, name:"QA", activities:["walk","yoga"], logs:[], goals:[],
      })),lang);
    }
    await page.goto("/");
    const name = lang === "setup" ? "English" : rooted[lang].speak;
    await page.getByRole("button",{name,exact:true}).waitFor();
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => document.fonts.ready);
    const fonts = await page.evaluate(() =>
      (performance.getEntriesByType("resource") as PerformanceResourceTiming[])
        .filter(r => /\.(woff2?|ttf|otf)$/.test(new URL(r.name).pathname))
        .reduce((total, r) => total + r.encodedBodySize, 0)
    );
    expect(fonts).toBeLessThan(500_000);
    const js = await page.evaluate(() =>
      (performance.getEntriesByType("resource") as PerformanceResourceTiming[])
        .filter(r => new URL(r.name).pathname.endsWith(".js"))
        .reduce((total,r) => total + r.encodedBodySize,0)
    );
    expect(js).toBeGreaterThan(0);
    expect(js).toBeLessThan(200_000);
  });
}

test("onboarding decodes all five local fonts within 500 KB", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "English", exact: true }).waitFor();
  await page.waitForLoadState("networkidle");
  const result = await page.evaluate(async () => {
    await document.fonts.ready;
    const files = (performance.getEntriesByType("resource") as PerformanceResourceTiming[])
      .filter(entry => /\.(woff2?|ttf|otf)$/.test(new URL(entry.name).pathname));
    return {
      files: files.map(entry => new URL(entry.name).pathname),
      bytes: files.reduce((sum, entry) => sum + entry.encodedBodySize, 0),
      failed: Array.from(document.fonts).filter(face => face.status === "error").map(face => face.family),
    };
  });
  expect(result.failed).toEqual([]);
  expect(result.files).toHaveLength(5);
  for (const file of result.files) expect(file).toMatch(/\.woff2$/);
  expect(result.bytes).toBeGreaterThan(0);
  expect(result.bytes).toBeLessThan(500_000);
});

