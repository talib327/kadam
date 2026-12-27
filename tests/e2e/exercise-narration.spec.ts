import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { messages } from "../../messages";

const STEP_1_WAV = fs.readFileSync(path.join(process.cwd(), "tests/fixtures/audio/step-1-tone.wav"));
const STEP_2_WAV = fs.readFileSync(path.join(process.cwd(), "tests/fixtures/audio/step-2-tone.wav"));

async function blockExternalAndSeed(page: Page, lang: "en" | "hi" | "kn") {
  const blocked: string[] = [];
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (
      url.hostname === "127.0.0.1" ||
      url.hostname === "localhost" ||
      url.protocol === "blob:" ||
      url.protocol === "data:"
    ) {
      return route.continue();
    }
    blocked.push(route.request().url());
    return route.abort();
  });

  await page.addInitScript((l) => {
    localStorage.setItem(
      "kadam.v1",
      JSON.stringify({ lang: l, name: "Savitri", activities: ["walk", "yoga"], goals: [], logs: [] }),
    );
  }, lang);
  return blocked;
}

test.describe("Phase 4 Exercise Companion Narration (isolated zero-credit)", () => {
  test("plays synthetic local narration only after Start, supports pause/resume/repeat/slower/next/prev, logs nothing", async ({ page }) => {
    const blocked = await blockExternalAndSeed(page, "en");
    const t = messages.en;
    const ex = t.exercise;
    const requestedAudio: string[] = [];
    const apiHits: string[] = [];

    await page.route("**/api/**", (route) => {
      apiHits.push(route.request().url());
      return route.abort();
    });
    await page.route("**/audio/exercises/**", (route) => {
      const url = route.request().url();
      requestedAudio.push(url);
      if (url.includes("mm-1.mp3")) return route.fulfill({ contentType: "audio/wav", body: STEP_1_WAV });
      if (url.includes("mm-2.mp3")) return route.fulfill({ contentType: "audio/wav", body: STEP_2_WAV });
      return route.fulfill({ status: 404 });
    });

    await page.goto("/");
    await page.getByRole("button", { name: t.navExercise }).click();
    await page.locator('[data-section="demo-catalog"] .exercise-start-btn').first().click();

    for (const name of [ex.speaker, ex.repeat, ex.next, ex.previous, ex.pause]) {
      await expect(page.getByRole("button", {name, exact: true})).toBeDisabled();
    }
    // Zero audio requested before Start
    expect(requestedAudio).toEqual([]);

    await page.getByRole("button", { name: ex.beginStep }).click();
    await expect.poll(() => requestedAudio.length).toBeGreaterThanOrEqual(1);

    await page.getByRole("button", { name: ex.slowerBtn }).click();
    await expect(page.getByText(ex.slowMode)).toBeVisible();

    await page.getByRole("button", { name: ex.pause }).click();
    await expect(page.getByText(ex.pausedTitle)).toBeVisible();
    await page.getByRole("button", { name: ex.repeat }).click();
    await expect(page.getByText(ex.pausedTitle)).toBeVisible();

    await page.getByRole("button", { name: ex.resume }).click();
    await page.getByRole("button", { name: ex.next }).click();
    await expect(page.getByText(ex.stepOf(2, 3)).first()).toBeVisible();
    await page.getByRole("button", { name: ex.previous }).click();
    await expect(page.getByText(ex.stepOf(1, 3)).first()).toBeVisible();

    // Missing audio on step 3 shows safe fallback without crashing
    await page.getByRole("button", { name: ex.next }).click();
    await page.getByRole("button", { name: ex.next }).click();
    await expect(page.getByText(ex.narrationUnavailable)).toBeVisible();

    // Completing demo exercise never logs activity
    await page.getByRole("button", { name: ex.next }).click();
    await page.getByRole("button", { name: ex.yesLog }).click();
    await expect(page.getByText(ex.demoNotLogged)).toBeVisible();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("kadam.v1")!).logs.length)).toBe(0);
    expect(apiHits).toEqual([]);
    expect(blocked).toEqual([]);
  });

  test("renders Hindi and Kannada cleanly with no horizontal overflow at 320/360/390/430px", async ({ page }) => {
    for (const lang of ["hi", "kn"] as const) {
      const blocked = await blockExternalAndSeed(page, lang);
      await page.goto("/");
      await page.getByRole("button", { name: messages[lang].navExercise }).click();
      await page.locator('[data-section="demo-catalog"] .exercise-start-btn').first().click();
      for (const width of [320, 360, 390, 430]) {
        await page.setViewportSize({ width, height: 740 });
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
          `${lang}@${width}`,
        ).toBeLessThanOrEqual(width);
      }
      expect(blocked).toEqual([]);
    }
  });
});
