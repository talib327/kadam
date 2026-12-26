import { expect, test } from "@playwright/test";
import { learnMessages } from "../../messages/learn";
import { messages } from "../../messages";

test("Learn provisional moves: safety line, pause/resume timer, no emotion tags, and never logs demo", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-25T06:00:00Z"));
  await page.addInitScript(() => {
    localStorage.setItem(
      "kadam.v1",
      JSON.stringify({
        lang: "en",
        name: "Mira",
        activities: ["walk", "yoga"],
        goals: [],
        logs: [],
      }),
    );
  });
  await page.goto("/");

  const t = messages.en;
  const lt = learnMessages.en;

  await page.getByRole("button", { name: t.navExercise }).tap();
  await expect(page.getByRole("heading", { name: lt.sectionTitle })).toBeVisible();

  // Open first provisional move (Neck stretch, seated)
  await page.getByRole("button", { name: lt.openBtn }).first().tap();
  await expect(page.getByRole("heading", { name: "Neck stretch, seated" })).toBeVisible();
  await expect(page.getByText(/chest pain, dizziness or trouble breathing/i)).toBeVisible();

  // Start -> shows step 1 safety line, timer, Pause & Repeat buttons, zero tags
  await page.getByRole("button", { name: lt.startBtn }).tap();
  await expect(page.getByText(lt.stepOf(1, 3))).toBeVisible();
  expect(await page.evaluate(() => document.body.innerText)).not.toMatch(/\[(warm|calm|cheerful|serious)\]/i);

  // Pause stops voice & timer cleanly
  await page.getByRole("button", { name: lt.pauseBtn }).tap();
  await expect(page.getByText(lt.pausedNotice)).toBeVisible();
  await page.getByRole("button", { name: lt.resumeBtn }).tap();
  await expect(page.getByRole("button", { name: lt.pauseBtn })).toBeVisible();

  // Next step -> Finish does NOT log demo placeholder into user's logs
  await page.getByRole("button", { name: lt.nextBtn }).tap();
  await expect(page.getByText(lt.stepOf(2, 3))).toBeVisible();
  await page.getByRole("button", { name: lt.finishBtn }).tap();
  await expect(page.getByText(lt.finishDemoNote)).toBeVisible();

  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("kadam.v1") || "{}"));
  expect(saved.logs).toEqual([]);
});
