import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { SUPPORTED_LANGS } from "../../lib/i18n/languages";

const SHOT_DIR = process.env.KADAM_SHOT_DIR || "";

async function seedState(
  page: import("@playwright/test").Page,
  overrides: {
    lang?: string;
    name?: string;
    dailyGoalMinutes?: number;
    logs?: Array<{ activity: string; date: string; minutes?: number }>;
  } = {},
) {
  const payload = {
    lang: overrides.lang ?? "en",
    name: overrides.name ?? "Meera",
    dailyGoalMinutes: overrides.dailyGoalMinutes ?? 10,
    activities: ["walk", "yoga"],
    goals: [],
    logs: overrides.logs ?? [],
  };
  await page.addInitScript((state) => {
    window.localStorage.setItem("kadam.v1", JSON.stringify(state));
  }, payload);
}

test.describe("Daily Personalized Motivational Messages (zero credits)", () => {
  test("stays consistent on refresh, transitions morning -> afternoon live, and updates on goal achievement", async ({
    page,
  }) => {
    // 2026-12-29 11:59:30 IST = 2026-12-29T06:29:30Z (Tuesday)
    await page.clock.install({ time: new Date("2026-12-29T06:29:30Z") });
    await seedState(page, {
      lang: "en",
      logs: [{ activity: "walk", date: "2026-12-28", minutes: 10 }],
    });

    await page.goto("/");
    const bannerMsg = page.locator("[data-motivation-category]");
    await expect(bannerMsg).toHaveAttribute("data-motivation-category", "morning");
    const morningText = (await bannerMsg.textContent())?.trim();
    expect(morningText).toBeTruthy();

    // Refresh consistency
    await page.reload();
    await expect(bannerMsg).toHaveAttribute("data-motivation-category", "morning");
    expect((await bannerMsg.textContent())?.trim()).toBe(morningText);

    // Advance past 12:00 IST WITHOUT reloading page
    await page.clock.fastForward(45_000);
    await expect(bannerMsg).toHaveAttribute("data-motivation-category", "noActivityToday");
    const afternoonText = (await bannerMsg.textContent())?.trim();
    expect(afternoonText).toBeTruthy();
    expect(afternoonText).not.toBe(morningText);

    // Reach today's 10-minute goal via manual entry -> banner updates immediately
    await page.getByRole("button", { name: "Add minutes" }).click();
    await page.getByLabel("Minutes spent").fill("15");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(bannerMsg).toHaveAttribute("data-motivation-category", "goalAchieved");
  });

  test("renders cleanly in EN, HI, and KN and captures greeting banner screenshots", async ({ page }) => {
    await page.clock.install({ time: new Date("2026-12-29T06:30:00Z") }); // 12:00 IST Tuesday
    if (SHOT_DIR) fs.mkdirSync(SHOT_DIR, { recursive: true });

    const cases = [
      {
        lang: "en",
        name: "Meera",
        shot: "01-motivation-en-streak.png",
        expectedCategory: "streak",
        logs: [
          { activity: "walk", date: "2026-12-26", minutes: 10 },
          { activity: "walk", date: "2026-12-27", minutes: 10 },
          { activity: "walk", date: "2026-12-28", minutes: 10 },
        ],
      },
      {
        lang: "hi",
        name: "मीरा",
        shot: "02-motivation-hi-goal.png",
        expectedCategory: "goalAchieved",
        logs: [{ activity: "walk", date: "2026-12-29", minutes: 15 }],
      },
      {
        lang: "kn",
        name: "ಮೀರಾ",
        shot: "03-motivation-kn-returning.png",
        expectedCategory: "returning",
        logs: [{ activity: "walk", date: "2026-12-24", minutes: 10 }],
      },
    ];

    for (const c of cases) {
      await page.setViewportSize({ width: 390, height: 844 });
      await seedState(page, { lang: c.lang, name: c.name, logs: c.logs });
      await page.goto("/");
      const bannerMsg = page.locator("[data-motivation-category]");
      await expect(bannerMsg).toHaveAttribute("data-motivation-category", c.expectedCategory);
      await expect(bannerMsg).toBeVisible();

      if (SHOT_DIR) {
        await page.locator("main header").first().screenshot({ path: path.join(SHOT_DIR, c.shot) });
      }
    }
  });

  test("renders all 11 languages with zero horizontal overflow at 320, 360, 390, and 430px", async ({
    page,
  }) => {
    await page.clock.install({ time: new Date("2026-12-29T06:00:00Z") }); // 11:30 IST
    const widths = [320, 360, 390, 430];

    for (const lang of SUPPORTED_LANGS) {
      await seedState(page, {
        lang,
        logs: [{ activity: "walk", date: "2026-12-28", minutes: 10 }],
      });
      await page.goto("/");
      const bannerMsg = page.locator("[data-motivation-category]");
      await expect(bannerMsg).toHaveAttribute("data-motivation-category", "morning");
      expect(((await bannerMsg.textContent()) ?? "").trim().length).toBeGreaterThan(8);

      for (const width of widths) {
        await page.setViewportSize({ width, height: 780 });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(overflow, `${lang} overflow at ${width}px`).toBeLessThanOrEqual(1);
      }
    }
  });
});
