import { expect, test, type Page } from "@playwright/test";

async function seedDiary(page: Page, lang: "en" | "hi" | "kn" | "bn" = "en", name = "Mira") {
  await page.addInitScript(
    ({ l, n }) => {
      window.localStorage.setItem(
        "kadam.v1",
        JSON.stringify({ lang: l, name: n, activities: ["walk", "yoga"], goals: [], logs: [], autoWelcome: false }),
      );
    },
    { l: lang, n: name },
  );
}

test.describe("Batch 3 — Advanced Sarvam AI Features (zero credits)", () => {
  test("POST /api/community/poster-extract unconditionally fails closed with 503", async ({ request }) => {
    expect((await request.post("/api/community/poster-extract")).status()).toBe(503);
  });

  test("Document AI poster scanner previews sample fixtures, warns on ambiguous/unsupported, preserves manual entry, never auto-publishes", async ({ page }) => {
    await seedDiary(page, "en", "Mira");
    await page.goto("/");
    await page.getByRole("button", { name: "Groups" }).click();
    await page.getByRole("button", { name: "Create invitation" }).click();
    await page.getByRole("button", { name: "Scan activity poster" }).click();
    await expect(page.locator("[data-poster-scanner]")).toBeVisible();

    // Unsupported document rejected safely.
    await page.getByRole("button", { name: "Unsupported document (demo)" }).click();
    await expect(page.getByText("unsupported document", { exact: true })).toBeVisible();

    // Ambiguous date flagged.
    await page.getByRole("button", { name: "Ambiguous date poster (demo)" }).click();
    await expect(page.getByText("ambiguous date", { exact: true })).toBeVisible();

    // Hindi morning yoga sample extracted with display-only title & provenance.
    await page.getByRole("button", { name: "Hindi morning yoga (demo)" }).click();
    await expect(page.getByText("सुबह का योग शिविर")).toBeVisible();
    await page.getByRole("button", { name: "Use extracted details and review" }).click();

    // Back in manual review wizard (never auto-published!), title shown display-only.
    await expect(page.getByText("Poster title (display only):")).toBeVisible();
    await expect(page.getByRole("button", { name: "Next" })).toBeVisible();

    for (const width of [320, 360, 390, 430]) {
      await page.setViewportSize({ width, height: 740 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      expect(overflow).toBe(false);
    }
  });

  test("Content Studio 'Learn to use Kadam' opens from Settings with all 7 topics, no fake media controls, and zero overflow", async ({ page }) => {
    await seedDiary(page, "en", "Mira");
    await page.goto("/");
    await page.getByRole("button", { name: "Settings" }).click();
    await page.getByRole("button", { name: "Learn to use Kadam" }).click();
    await expect(page.locator("[data-tutorials-screen]")).toBeVisible();

    // Exactly 7 topics, zero broken audio/video tags.
    await expect(page.locator("[data-tutorials-screen] article")).toHaveCount(7);
    await expect(page.locator("[data-tutorials-screen] audio")).toHaveCount(0);
    await expect(page.locator("[data-tutorials-screen] video")).toHaveCount(0);

    // Expand transcript cleanly.
    await page.locator("[data-tutorials-screen] summary").first().click();
    await expect(page.getByText("Open Today to see your activities and streak.")).toBeVisible();

    for (const width of [320, 360, 390, 430]) {
      await page.setViewportSize({ width, height: 740 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      expect(overflow).toBe(false);
    }
  });
});
