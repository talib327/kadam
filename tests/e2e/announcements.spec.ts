import { expect, test, type Page } from "@playwright/test";

async function blockExternalAndSeed(page: Page, lang: "en" | "hi" | "kn" = "kn") {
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

  await page.addInitScript((initialLang) => {
    localStorage.setItem(
      "kadam.v1",
      JSON.stringify({
        lang: initialLang,
        name: "Basavaraj",
        activities: ["walk", "yoga", "badminton"],
        goals: [],
        logs: [],
      }),
    );
  }, lang);

  return blocked;
}

test.describe("Phase 3A Group Announcements (isolated zero-credit)", () => {
  test.use({ timezoneId: "Asia/Kolkata" });

  test("POST /api/announcements fails closed with 503", async ({ request }) => {
    const res = await request.post("/api/announcements", {
      data: { groupId: "demo-morning-walk", originalText: "Hello", sourceLanguage: "en" },
    });
    expect(res.status()).toBe(503);
  });

  test("non-member cannot see private announcements; approved member sees mock translation & toggles original", async ({ page }) => {
    const blocked = await blockExternalAndSeed(page, "kn");
    await page.goto("/");
    await page.getByRole("button", { name: "ಗುಂಪುಗಳು" }).click();
    await page.getByRole("article").filter({ hasText: "ಬೆಳಗಿನ ನಡಿಗೆ" }).getByRole("button", { name: "ವಿವರ" }).click();

    // Before joining -> announcements locked
    await expect(page.getByText("ಸೂಚನೆಗಳು ಆಯೋಜಕರು ಮತ್ತು ಅನುಮೋದಿತ ಸದಸ್ಯರಿಗೆ ಮಾತ್ರ ಕಾಣಿಸುತ್ತವೆ.")).toBeVisible();
    await expect(page.getByText("ನಾಳೆ ಬೆಳಿಗ್ಗೆ 6 ಗಂಟೆಗೆ ಉದ್ಯಾನವನದಲ್ಲಿ ಭೇಟಿಯಾಗೋಣ.")).toHaveCount(0);

    // Join (simulated local approval) -> sees translated demo announcement
    await page.getByRole("button", { name: "ಸೇರಿ", exact: true }).click();
    await expect(page.getByText("ನಾಳೆ ಬೆಳಿಗ್ಗೆ 6 ಗಂಟೆಗೆ ಉದ್ಯಾನವನದಲ್ಲಿ ಭೇಟಿಯಾಗೋಣ.")).toBeVisible();
    await expect(page.getByText("ಅನುವಾದಿತ (ಡೆಮೊ)")).toBeVisible();

    // View original -> switches cleanly; View translation switches back
    await page.getByRole("button", { name: "ಮೂಲ ಸಂದೇಶ ನೋಡಿ" }).click();
    await expect(page.getByText("कल सुबह 6 बजे पार्क में मिलते हैं।")).toBeVisible();
    await page.getByRole("button", { name: "ಅನುವಾದ ನೋಡಿ" }).click();
    await expect(page.getByText("ನಾಳೆ ಬೆಳಿಗ್ಗೆ 6 ಗಂಟೆಗೆ ಉದ್ಯಾನವನದಲ್ಲಿ ಭೇಟಿಯಾಗೋಣ.")).toBeVisible();
    expect(blocked).toEqual([]);
  });

  test("organiser can open composer, reject empty, post announcement, and stay responsive at 320–430px", async ({ page }) => {
    const blocked = await blockExternalAndSeed(page, "en");
    await page.goto("/");
    await page.getByRole("button", { name: "Groups", exact: true }).click();

    // Create an owned invitation so user is organiser
    await page.getByRole("button", { name: "Create invitation" }).click();
    await page.getByRole("button", { name: "Walking" }).first().click();
    await page.getByRole("button", { name: "Next" }).click();
    await page.getByRole("button", { name: "Next" }).click();
    await page.getByPlaceholder("For example: Community Park main gate").fill("Park Gate");
    await page.getByRole("button", { name: "Next" }).click();
    await page.getByRole("button", { name: "Add invitation" }).click();

    await page.getByRole("button", { name: "Details" }).first().click();
    await expect(page.getByRole("button", { name: "New announcement" })).toBeVisible();
    await page.getByRole("button", { name: "New announcement" }).click();

    // Empty post button disabled
    await expect(page.getByRole("button", { name: "Post" })).toBeDisabled();

    // Post a Hindi announcement with no fixture -> preserves original & shows unavailable state
    await page.locator(".announcement-composer select").selectOption("hi");
    const longMsg = "कल सुबह पार्क के बाहर मिलेंगे। कृपया पानी की बोतल साथ लाएँ और आराम से टहलें। ".repeat(2);
    await page.locator("#announcement-text").fill(longMsg);
    await page.getByRole("button", { name: "Post" }).click();
    await expect(page.locator(".announcement-text")).toContainText("कल सुबह पार्क");

    // Check mobile widths and language switching
    for (const width of [320, 360, 390, 430]) {
      await page.setViewportSize({ width, height: 740 });
      for (const lang of ["en", "hi", "kn"]) {
        await page.locator(".language select").selectOption(lang);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
          `${lang}@${width}`,
        ).toBeLessThanOrEqual(width);
      }
    }
    expect(blocked).toEqual([]);
  });
});
