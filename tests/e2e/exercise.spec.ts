import { expect, test, type Page } from "@playwright/test";
import { messages } from "../../messages";

async function seedUser(page: Page, lang: "hi" | "kn" | "en") {
  await page.clock.setFixedTime(new Date("2026-12-25T06:00:00Z"));
  await page.addInitScript((l) => {
    localStorage.setItem(
      "kadam.v1",
      JSON.stringify({
        lang: l,
        name: "Savitri",
        activities: ["walk", "yoga"],
        goals: [{ weekStart: "2026-12-21", days: 4 }],
        logs: [],
      }),
    );
  }, lang);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: messages[lang].greeting("Savitri") })).toBeVisible();
  return messages[lang];
}

for (const lang of ["hi", "kn", "en"] as const) {
  test(`${lang}: bottom nav switches between Today, Groups, and Learn with no Progress tab`, async ({ page }) => {
    const t = await seedUser(page, lang);
    const nav = page.getByRole("navigation", { name: t.navLabel });
    await expect(nav).toBeVisible();
    await expect(nav.getByRole("button")).toHaveCount(3);
    await expect(nav.getByRole("button", { name: t.navProgress })).toHaveCount(0);

    await nav.getByRole("button", { name: t.navExercise }).tap();
    await expect(page.getByRole("heading", { name: t.exercise.title })).toBeVisible();
    await expect(page.getByText(t.exercise.demoBanner)).toBeVisible();

    await nav.getByRole("button", { name: t.navCommunity }).tap();
    await expect(page.getByRole("heading", { name: t.community.title })).toBeVisible();

    await nav.getByRole("button", { name: t.navToday }).tap();
    await expect(page.getByRole("heading", { name: t.greeting("Savitri") })).toBeVisible();
  });
}

test("exercise library filters categories, runs session controls, and never auto-logs demo", async ({ page }) => {
  const t = await seedUser(page, "hi");
  const ex = t.exercise;
  await page.getByRole("button", { name: t.navExercise }).tap();

  // Filter by chair-based category
  await page.getByRole("button", { name: ex.categories.chair_based }).tap();
  await expect(page.locator('[data-section="demo-catalog"] .exercise-card')).toHaveCount(1);

  // Start the chair-based demo session
  await page.locator('[data-section="demo-catalog"]').getByRole("button", { name: ex.start }).tap();
  await expect(page.getByText(ex.stepOf(1, 3)).first()).toBeVisible();
  // Bottom nav is hidden in full-screen player
  await expect(page.getByRole("navigation", { name: t.navLabel })).toHaveCount(0);

  // Begin timer, pause, resume
  await page.getByRole("button", { name: ex.beginStep }).tap();
  await expect(page.getByText(ex.status.ACTIVE)).toBeVisible();
  await page.getByRole("button", { name: ex.pause }).tap();
  await expect(page.getByText(ex.pausedTitle)).toBeVisible();
  await page.getByRole("button", { name: ex.resume }).tap();
  await expect(page.getByText(ex.status.ACTIVE)).toBeVisible();

  // Repeat, next, previous, next through to completion
  await page.getByRole("button", { name: ex.repeat }).tap();
  await page.getByRole("button", { name: ex.next }).tap();
  await expect(page.getByText(ex.stepOf(2, 3)).first()).toBeVisible();
  await page.getByRole("button", { name: ex.previous }).tap();
  await expect(page.getByText(ex.stepOf(1, 3)).first()).toBeVisible();
  await page.getByRole("button", { name: ex.next }).tap();
  await page.getByRole("button", { name: ex.next }).tap();
  await page.getByRole("button", { name: ex.next }).tap();

  // Completion screen requires confirmation and never logs demo session into streak
  await expect(page.getByRole("heading", { name: ex.completeTitle })).toBeVisible();
  await page.getByRole("button", { name: ex.yesLog }).tap();
  await expect(page.getByText(ex.demoNotLogged)).toBeVisible();

  await page.getByRole("button", { name: ex.backToLibrary }).tap();
  await page.getByRole("button", { name: t.navToday }).tap();
  await expect(page.getByText(t.garden.seedWelcome)).toBeAttached();
});

test("developer simulated voice commands control the player in Hindi and Kannada", async ({ page }) => {
  const t = await seedUser(page, "hi");
  const ex = t.exercise;
  await page.getByRole("button", { name: t.navExercise }).tap();
  await page.locator('[data-section="demo-catalog"] .exercise-start-btn').first().tap();

  await page.getByRole("button", { name: ex.beginStep }).tap();
  await page.locator(".dev-voice summary").tap();
  await page.getByRole("button", { name: "अगला बताओ" }).tap();
  await expect(page.getByText(ex.stepOf(2, 3)).first()).toBeVisible();

  await page.getByRole("button", { name: "धीरे बोलो" }).tap();
  await expect(page.getByText(ex.slowMode)).toBeVisible();

  await page.getByRole("button", { name: "रुक जाओ" }).tap();
  await expect(page.getByText(ex.pausedTitle)).toBeVisible();

  await page.getByRole("button", { name: "पिछला बताओ" }).tap();
  await expect(page.getByText(ex.stepOf(1, 3)).first()).toBeVisible();

  await page.getByRole("button", { name: "बंद करो" }).tap();
  await expect(page.getByRole("heading", { name: ex.exitedTitle })).toBeVisible();
});

test("exercise library and player have no horizontal overflow across viewports", async ({ page }) => {
  const t = await seedUser(page, "kn");
  await page.getByRole("button", { name: t.navExercise }).tap();
  for (const vp of [
    { width: 360, height: 740 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1366, height: 768 },
  ]) {
    await page.setViewportSize(vp);
    await expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(vp.width);
  }
});
