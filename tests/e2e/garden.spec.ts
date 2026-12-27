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

test("Today keeps three tabs and the plant journey is accessible across viewports with reduced motion", async ({ page }) => {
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
  const nav = page.getByRole("navigation", { name: t.navLabel });
  await expect(nav.getByRole("button", { name: t.navProgress })).toHaveCount(0);
  const card = page.locator('[data-plant-stage="seedling"]');
  const frame = card.locator(".garden-frame");
  const illustration = frame.locator(".garden-scene > svg");
  await expect(illustration).toBeVisible();
  await expect(illustration).toHaveAttribute("aria-hidden", "true");
  await expect(frame).toHaveCSS("pointer-events", "none");
  const visit = card.getByRole("button");
  await expect(visit).toHaveAccessibleName(/\S/);
  const before = await page.evaluate(() => localStorage.getItem("kadam.v1"));

  for (const vp of [
    { width: 320, height: 640 },
    { width: 360, height: 740 },
    { width: 390, height: 844 },
    { width: 430, height: 932 },
    { width: 1366, height: 768 },
  ]) {
    await page.setViewportSize(vp);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(vp.width);
    const box = await illustration.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(100);
    expect(box?.height).toBeGreaterThanOrEqual(100);
    await expect(visit).toBeVisible();
  }

  await visit.focus();
  await page.keyboard.press("Enter");
  const choices = page.locator("main button[aria-pressed]");
  await expect(choices).toHaveCount(8);
  await expect(choices.nth(2)).toHaveAttribute("aria-pressed", "true");
  await choices.last().click();
  await expect(choices.last()).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("main progress")).toHaveAttribute("value", "3");
  await nav.getByRole("button", { name: t.navToday }).click();
  await expect(card).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("kadam.v1"))).toBe(before);
  await expect(page.getByRole("heading", { name: t.greeting("Savitri") })).toBeVisible();
});


test("all eight plant stages render at the earned thresholds and missed days preserve growth", async ({ page, request }) => {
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
  await expect(page.locator(".garden-scene > svg")).toBeVisible();
  await expect(page.locator(".streak-count")).toHaveText(messages.hi.streakDays(0));
  await expect(page.getByRole("button", { name: messages.hi.activity.walk, exact: true })).toBeVisible();

  const stages = [
    [0, "seed"], [1, "sprout"], [3, "seedling"], [7, "young_plant"],
    [15, "flowering"], [30, "young_tree"], [60, "fruit_tree"], [100, "mature_garden"],
  ] as const;
  const pictures = new Set<string>();
  for (const [days, stage] of stages) {
    await page.evaluate((count) => {
      const profile = JSON.parse(localStorage.getItem("kadam.v1")!);
      profile.logs = Array.from({ length: count }, (_, i) => ({
        activity: "walk",
        date: new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(0, 10),
      }));
      localStorage.setItem("kadam.v1", JSON.stringify(profile));
      window.dispatchEvent(new StorageEvent("storage", { key: "kadam.v1" }));
    }, days);
    const card = page.locator(`[data-plant-stage="${stage}"]`);
    await expect(card.getByText(messages.hi.garden.stages[stage], { exact: true })).toBeVisible();
    const svg = card.locator(".garden-scene > svg");
    await expect(svg).toBeVisible();
    // Compare geometry without React-generated pattern IDs.
    pictures.add(await svg.evaluate(el => Array.from(el.querySelectorAll("path,ellipse,circle"))
      .map(shape => ["d", "transform", "cx", "cy", "r"].map(attr => shape.getAttribute(attr)).join(","))
      .join("|")));
    await expect(page.locator(".streak-count")).toHaveText(messages.hi.streakDays(0));
  }
  expect(pictures.size).toBe(stages.length);
});
