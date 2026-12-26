import { expect, test, type Page } from "@playwright/test";
import { languageNames, messages } from "../../messages";

async function setUp(page: Page, lang: "hi" | "kn" | "en", activities?: ("walk" | "yoga" | "cycling")[]) {
  const t = messages[lang];
  await page.goto("/");
  await page.getByRole("button", { name: languageNames[lang] }).tap();
  await page.getByRole("button", { name: t.next }).tap();
  await expect(page.getByText(t.nameError)).toBeVisible();
  await page.getByLabel(t.nameTitle).fill("Savitri");
  await page.getByRole("button", { name: t.next }).tap();
  await page.getByRole("button", { name: t.next }).tap();
  await expect(page.getByText(t.activitiesError)).toBeVisible();
  const chosen = activities ?? ["walk", "yoga"];
  for (const a of chosen) {
    await page.getByRole("button", { name: t.activity[a] }).tap();
  }
  await page.getByRole("button", { name: t.next }).tap();
  await page.getByRole("button", { name: t.start }).tap();
  await expect(page.getByText(t.adultError)).toBeVisible();
  await page.getByLabel(t.adult).check();
  await page.getByRole("button", { name: t.start }).tap();
  await expect(page.getByRole("heading", { name: t.greeting("Savitri") })).toBeVisible();
  return t;
}

for (const lang of ["hi", "kn", "en"] as const) {
  test(`${lang}: set up, water plant, reload, check streak, and undo`, async ({ page }) => {
    const t = await setUp(page, lang);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(page.getByText(t.garden.seedWelcome)).toBeAttached();

    await page.getByRole("button", { name: t.activity.walk }).tap();
    await expect(page.getByText(t.garden.stageReached(t.garden.stages.sprout))).toBeAttached();
    await expect(page.getByText(t.garden.stages.sprout, { exact: true })).toBeAttached();

    await page.reload();
    await expect(page.getByText(t.garden.wateredToday)).toBeAttached();

    const nav = page.getByRole("navigation", { name: t.navLabel });
    await expect(nav.getByRole("button")).toHaveCount(3);
    await expect(nav.getByRole("button", { name: t.navProgress, exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: t.statsOpen })).toHaveCount(0);
    await page.locator(".today-week summary").tap();
    await expect(page.locator(".streak-count")).toHaveText(t.streakLabel(1));
    await expect(page.getByRole("button", { name: t.statsOpen })).toHaveCount(0);

    await page.getByRole("button", { name: t.undo }).tap();
    await expect(page.getByText(t.garden.seedWelcome)).toBeAttached();
  });
}

test("a double tap logs once and does not undo", async ({ page }) => {
  const t = await setUp(page, "hi");
  await page.getByRole("button", { name: t.activity.walk }).dblclick();
  await page.waitForTimeout(300);
  await expect(page.getByText(t.garden.stages.sprout, { exact: true })).toBeAttached();
});

test("yesterday logging waters and grows the plant", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-25T06:00:00Z"));
  const t = await setUp(page, "hi");
  await page.getByRole("button", { name: t.forgot }).tap();
  await page.getByRole("button", { name: t.activity.yoga }).tap();
  await page.getByRole("button", { name: t.save }).tap();
  await expect(page.getByText(t.garden.stages.sprout, { exact: true })).toBeAttached();
  await expect(page.getByRole("button", { name: t.activity.yoga, exact: true })).toBeVisible();
});

test("walk appears first when selected and is not forced when unselected", async ({ page }) => {
  const t = await setUp(page, "hi", ["yoga", "walk"]);
  const buttons = page.locator(".activity");
  await expect(buttons.first()).toContainText(t.activity.walk);

  await page.getByRole("button", { name: t.settings }).tap();
  await page.getByRole("button", { name: t.activity.walk }).tap(); // unselect walk
  await page.getByRole("button", { name: t.save }).tap();
  await expect(buttons).toHaveCount(1);
  await expect(buttons.first()).toContainText(t.activity.yoga);
});

test("settings remove weekly goal controls while preserving legacy goals in storage", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-25T06:00:00Z"));
  await setUp(page, "hi");
  await page.getByRole("button", { name: messages.hi.settings }).tap();
  await expect(page.getByText(messages.hi.goal)).toHaveCount(0);
  await page.getByRole("button", { name: "ಕನ್ನಡ" }).tap();
  const t = messages.kn;
  await page.getByRole("button", { name: t.activity.cycling }).tap();
  await page.getByRole("button", { name: t.save }).tap();
  await expect(page.getByRole("button", { name: t.activity.cycling })).toBeVisible();

  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("kadam.v1") || "{}"));
  expect(saved.goals).toEqual([{ weekStart: "2026-12-21", days: 4 }]);
});

test("3-day stage celebration appears on homepage and streak milestone appears in streak details", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-25T06:00:00Z"));
  await page.addInitScript(() => {
    localStorage.setItem(
      "kadam.v1",
      JSON.stringify({
        lang: "hi",
        name: "Savitri",
        activities: ["walk", "yoga"],
        goals: [{ weekStart: "2026-12-21", days: 4 }],
        logs: [
          { activity: "walk", date: "2026-12-23" },
          { activity: "yoga", date: "2026-12-24" },
        ],
      }),
    );
  });
  await page.goto("/");
  const t = messages.hi;
  await expect(page.getByText(t.garden.waitingForYou)).toBeAttached();

  await page.getByRole("button", { name: t.activity.walk }).tap();
  await expect(page.getByText(t.garden.stageReached(t.garden.stages.seedling))).toBeAttached();

  await page.locator(".today-week summary").tap();
  await expect(page.getByText(t.milestoneMessage(3))).toBeVisible();
});

test("nothing overflows at 320px with 200% text", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await setUp(page, "kn");
  await page.addStyleTag({ content: "html { font-size: 250% !important; }" });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
