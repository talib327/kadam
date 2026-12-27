import { expect, test } from "@playwright/test";
import { messages } from "../../messages";

const saved = {
  lang: "hi", name: "Savitri", plantName: "Hope", activities: ["walk", "yoga"],
  goals: [{ weekStart: "2026-12-21", days: 4 }],
  logs: [
    { activity: "walk", date: "2026-12-23" },
    { activity: "yoga", date: "2026-12-24" },
    { activity: "walk", date: "2026-12-25" },
  ],
};

test("switching to English persists and preserves all existing progress", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-25T06:00:00Z"));
  await page.addInitScript((state) => {
    if (!localStorage.getItem("kadam.v1")) localStorage.setItem("kadam.v1", JSON.stringify(state));
  }, saved);
  await page.goto("/");
  await page.getByRole("button", { name: messages.hi.settings }).click();
  await page.getByRole("button", { name: "English", exact: true }).click();
  await expect(page.getByLabel(messages.en.name, { exact: true })).toHaveValue("Savitri");
  await page.getByRole("button", { name: messages.en.save, exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { name: "Hello, Savitri" })).toBeVisible();
  await expect(page.locator(".streak-count")).toHaveText("3-day streak");
  await page.reload();
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem("kadam.v1")!));
  expect(after).toEqual({ ...saved, lang: "en" });
  await expect(page.getByRole("heading", { name: "Hello, Savitri" })).toBeVisible();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: "ಕನ್ನಡ", exact: true }).click();
  await page.getByRole("button", { name: messages.kn.save, exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "kn");
  const restored = await page.evaluate(() => JSON.parse(localStorage.getItem("kadam.v1")!));
  expect(restored).toEqual({ ...saved, lang: "kn" });
});

test("English community, exercise content and simulated commands work", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-25T06:00:00Z"));
  await page.addInitScript((state) => localStorage.setItem("kadam.v1", JSON.stringify({ ...state, lang: "en" })), saved);
  await page.goto("/");
  await page.getByRole("button", { name: "Groups", exact: true }).click();
  const walk = page.locator(".invite-card").filter({ has: page.getByRole("heading", { name: "Morning walk", exact: true }) });
  await expect(walk).toContainText("6:00 AM");
  await expect(walk).toContainText("Ramesh (Demo)");
  await expect(page.locator("main")).not.toContainText(/[\u0900-\u097f\u0c80-\u0cff]/);
  await page.getByRole("button", { name: "Learn", exact: true }).click();
  await expect(page.locator('[data-section="demo-catalog"] .exercise-card')).toHaveCount(6);
  await expect(page.locator("main")).not.toContainText(/[\u0900-\u097f\u0c80-\u0cff]/);
  await page.locator('[data-section="demo-catalog"] .exercise-start-btn').first().click();
  await expect(page.getByText("Step 1 of 3", { exact: true }).first()).toBeVisible();
  await page.locator(".dev-voice summary").click();
  await page.getByRole("button", { name: "Next step", exact: true }).click();
  await expect(page.getByText("Step 1 of 3", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: messages.en.exercise.beginStep }).click();
  await page.getByRole("button", { name: "Next step", exact: true }).click();
  await expect(page.getByText("Step 2 of 3", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Stop session", exact: true }).click();
  await expect(page.getByRole("heading", { name: "You stopped the session", exact: true })).toBeVisible();
});
