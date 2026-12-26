import artwork from "../../lib/garden/plantArtwork.json";
import { expect, test } from "@playwright/test";
import { messages } from "../../messages";

test("plant naming is hidden from Settings while preserving saved plantName in storage", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-25T06:00:00Z"));
  await page.addInitScript(() => {
    localStorage.setItem(
      "kadam.v1",
      JSON.stringify({
        lang: "hi",
        name: "Savitri",
        plantName: "तुलसी",
        activities: ["walk", "yoga"],
        goals: [{ weekStart: "2026-12-21", days: 4 }],
        logs: [{ activity: "walk", date: "2026-12-24" }],
      }),
    );
  });
  await page.goto("/");
  const t = messages.hi;
  await expect(page.getByRole("heading", { name: "तुलसी" })).toBeAttached();

  await page.getByRole("button", { name: t.settings }).tap();
  await expect(page.getByLabel(t.garden.plantNameLabel)).toHaveCount(0);
  await page.getByRole("button", { name: t.save }).tap();
  await expect(page.getByRole("heading", { name: t.greeting("Savitri") })).toBeVisible();

  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("kadam.v1") || "{}"));
  expect(saved.plantName).toBe("तुलसी");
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

test("circular plant is non-interactive, Progress is inaccessible, and Today holds across viewports and reduced motion", async ({ page }) => {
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
  const t = messages.kn;
  await expect(page.getByRole("navigation", { name: t.navLabel }).getByRole("button")).toHaveCount(3);
  await expect(page.getByRole("button", { name: t.navProgress })).toHaveCount(0);
  await expect(page.getByRole("button", { name: t.statsOpen })).toHaveCount(0);

  const frame = page.locator(".streak-plant .garden-frame");
  const styles = await frame.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { radius: cs.borderRadius, pointerEvents: cs.pointerEvents };
  });
  expect(styles.radius).toBe("50%");
  expect(styles.pointerEvents).toBe("none");

  const box = await frame.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width).toBeGreaterThanOrEqual(64);
  expect(box!.width).toBeLessThanOrEqual(80);
  expect(Math.abs(box!.width - box!.height)).toBeLessThanOrEqual(1);

  for (const vp of [
    { width: 320, height: 640 },
    { width: 360, height: 740 },
    { width: 390, height: 844 },
    { width: 430, height: 932 },
    { width: 1366, height: 768 },
  ]) {
    await page.setViewportSize(vp);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(vp.width);
  }
  await page.locator(".streak-plant .garden-frame").click({ force: true });
  await expect(page.getByRole("heading", { name: t.greeting("Savitri") })).toBeVisible();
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
  await expect(page.locator(".today-plant .leaf")).toHaveCount(4);
  await expect(page.locator(".streak-count")).toHaveText(messages.hi.streakDays(0));
  await expect(page.getByRole("button", { name: messages.hi.activity.walk, exact: true })).toBeVisible();
});
