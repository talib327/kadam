import { expect, test, type Page } from "@playwright/test";

async function seedDiary(page: Page, overrides: Record<string, unknown> = {}) {
  await page.addInitScript((extra) => {
    window.localStorage.setItem(
      "kadam.v1",
      JSON.stringify({
        lang: "en",
        name: "Mira",
        activities: ["walk", "yoga"],
        goals: [],
        logs: [],
        autoWelcome: false,
        ...extra,
      }),
    );
  }, overrides);
}

test.describe("Batch 4 — Selective Teammate Features (zero credits)", () => {
  test("Home Move Ring is OFF by default and turns ON cleanly via Settings with GoalPicker", async ({ page }) => {
    await seedDiary(page);
    await page.goto("/");
    await expect(page.locator("[data-move-ring]")).toHaveCount(0);

    await page.getByRole("button", { name: "Settings" }).click();
    await page.getByRole("button", { name: "20 min" }).click();
    await page.getByLabel("Show daily progress ring on Today (optional)").check();
    await page.getByRole("button", { name: "Save" }).click();

    await expect(page.locator("[data-move-ring]")).toBeVisible();
    await expect(page.getByText("0 / 20 min")).toBeVisible();
  });

  test("Production mode hides provisional media routes and keeps Exercise Companion clean without broken placeholders", async ({ page, request }) => {
    // Verify unreviewed media is NOT publicly exposed under /guides/... or /api/dev/guide-media/...
    expect((await request.get("/guides/mountain-pose/en.mp4")).status()).toBe(404);
    expect((await request.get("/api/dev/guide-media/mountain-pose/poster.jpg")).status()).toBe(404);
    const statusRes = await request.get("/api/dev/guide-media/status");
    expect(statusRes.status()).toBe(200);
    expect(await statusRes.json()).toEqual({ enabled: false, mode: "disabled" });

    await seedDiary(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Learn" }).click();
    await expect(page.locator("[data-default-preview-notice]")).toBeVisible();
    // No broken 21-card placeholder grid or collapsed text-only button dump in default mode.
    await expect(page.locator("[data-guide-card]")).toHaveCount(0);
    await expect(page.locator("[data-staged-video-guides]")).toHaveCount(0);
    await expect(page.locator("[data-section='demo-catalog']")).toBeVisible();
  });

  test("Groups nearby filter and consent-based demo standings stay responsive at 320–430px", async ({ page }) => {
    await seedDiary(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Groups" }).click();
    await page.getByRole("button", { name: /Nearby \(10 km demo\)/ }).click();
    await page.locator("[data-connect-list]").getByRole("button", { name: "Open group" }).first().click();
    await page.getByRole("tab", { name: "Standings" }).click();
    await expect(page.getByText("Friendly standings")).toBeVisible();
    await expect(page.getByText("Demo data")).toBeVisible();

    for (const width of [320, 360, 390, 430]) {
      await page.setViewportSize({ width, height: 740 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      expect(overflow).toBe(false);
    }
  });
});
