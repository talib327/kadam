import artwork from "../../lib/garden/plantArtwork.json";
import { expect, test } from "@playwright/test";
import { messages } from "../../messages";

test("optional plant name saves in Settings and remains accessible on home and visible in Progress", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-25T06:00:00Z"));
  await page.addInitScript(() => {
    localStorage.setItem(
      "kadam.v1",
      JSON.stringify({
        lang: "hi",
        name: "Savitri",
        activities: ["walk", "yoga"],
        goals: [{ weekStart: "2026-12-21", days: 4 }],
        logs: [{ activity: "walk", date: "2026-12-24" }],
      }),
    );
  });
  await page.goto("/");
  const t = messages.hi;
  await expect(page.getByRole("heading", { name: t.garden.defaultPlantName })).toBeAttached();

  await page.getByRole("button", { name: t.settings }).tap();
  await page.getByLabel(t.garden.plantNameLabel).fill("तुलसी");
  await page.getByRole("button", { name: t.save }).tap();
  await expect(page.getByRole("heading", { name: "तुलसी" })).toBeAttached();

  await page.getByRole("button", { name: t.navProgress }).tap();
  await expect(page.getByRole("heading", { name: "तुलसी" })).toBeVisible();
});

test("second activity on the same day does not advance plant growth twice", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-25T06:00:00Z"));
  await page.addInitScript(() => {
    localStorage.setItem(
      "kadam.v1",
      JSON.stringify({
        lang: "hi",
        name: "Savitri",
        activities: ["walk", "yoga"],
        goals: [{ weekStart: "2026-12-21", days: 4 }],
        logs: [],
      }),
    );
  });
  await page.goto("/");
  const t = messages.hi;

  await page.getByRole("button", { name: t.activity.walk }).tap();
  await expect(page.getByText(t.garden.activeDaysCount(1))).toBeAttached();

  await page.getByRole("button", { name: t.activity.yoga }).tap();
  await expect(page.getByText(t.garden.activeDaysCount(1))).toBeAttached();
  await expect(page.getByText(t.garden.stages.sprout, { exact: true })).toBeAttached();
});

test("dev preview controls are excluded from production builds", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-25T06:00:00Z"));
  await page.addInitScript(() => {
    localStorage.setItem(
      "kadam.v1",
      JSON.stringify({
        lang: "hi",
        name: "Savitri",
        activities: ["walk", "yoga"],
        goals: [{ weekStart: "2026-12-21", days: 4 }],
        logs: [],
      }),
    );
  });
  await page.goto("/");
  await expect(page.getByText(messages.hi.garden.devPreviewSummary)).toHaveCount(0);
});

test("garden and Progress render cleanly across viewports and reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime(new Date("2026-12-25T06:00:00Z"));
  await page.addInitScript(() => {
    localStorage.setItem(
      "kadam.v1",
      JSON.stringify({
        lang: "kn",
        name: "Savitri",
        activities: ["walk", "yoga"],
        goals: [{ weekStart: "2026-12-21", days: 4 }],
        logs: [
          { activity: "walk", date: "2026-12-23" },
          { activity: "yoga", date: "2026-12-24" },
          { activity: "walk", date: "2026-12-25" },
        ],
      }),
    );
  });
  await page.goto("/");
  for (const vp of [
    { width: 360, height: 740 },
    { width: 390, height: 844 },
    { width: 1366, height: 768 },
  ]) {
    await page.setViewportSize(vp);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(vp.width);
  }
  await page.getByRole("button", { name: messages.kn.navProgress }).tap();
  await expect(page.getByRole("heading", { name: messages.kn.garden.milestonesTitle })).toBeVisible();
});


test("painted stages load and missed days preserve the plant alongside streak numbers", async ({ page, request }) => {
  for (const stage of ["seed", "sprout", "seedling", "young_plant", "flowering", "young_tree", "fruit_tree", "mature_garden"] as const) {
    const art = artwork[stage];
    const response = await request.get("file" in art ? art.file : "/plants/painted-v1/" + stage + ".webp");
    expect(response.ok()).toBe(true);
    expect(response.headers()["content-type"]).toContain("image/webp");
    expect((await response.body()).length).toBeGreaterThan(1000);
  }
  await page.clock.setFixedTime(new Date("2026-12-25T06:00:00Z"));
  await page.addInitScript(() => {
    localStorage.setItem("kadam.v1", JSON.stringify({
      lang: "hi", name: "Savitri", activities: ["walk", "yoga"],
      goals: [{ weekStart: "2026-12-21", days: 4 }],
      logs: [
        { activity: "walk", date: "2026-12-01" },
        { activity: "walk", date: "2026-12-10" },
        { activity: "walk", date: "2026-12-20" },
      ],
    }));
  });
  await page.goto("/");
  await expect(page.locator("[data-plant-stage]")).toHaveAttribute("data-plant-stage", "seedling");
  await expect(page.locator(".painted-plant image")).toHaveAttribute("href", "/plants/painted-v1/seedling.webp");
  await expect(page.locator(".streak-count")).toHaveText(messages.hi.streakDays(0));
  await expect(page.getByRole("button", { name: messages.hi.activity.walk, exact: true })).toBeVisible();
});
