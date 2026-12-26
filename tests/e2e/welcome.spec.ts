import { expect, test } from "@playwright/test";
import { messages } from "../../messages";

test.use({ timezoneId: "Asia/Kolkata" });

test("voice is opt-in, reuses cached audio and recovers from blocked autoplay", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-25T05:00:00Z"));
  const ids: string[] = [];
  await page.route("**/api/welcome**", async route => {
    ids.push(new URL(route.request().url()).searchParams.get("id")!);
    await route.fulfill({ contentType: "audio/wav", body: "mock" });
  });
  await page.addInitScript(() => {
    if (!localStorage.getItem("kadam.v1")) localStorage.setItem("kadam.v1", JSON.stringify({
      name: "Mira", lang: "en", activities: ["walk"], logs: [], goals: [],
    }));
    window.Audio = class extends Audio {
      override play() {
        const n = Number(sessionStorage.plays || 0) + 1;
        sessionStorage.plays = String(n);
        if (n === 2) return Promise.reject(new DOMException("Blocked", "NotAllowedError"));
        this.dispatchEvent(new Event("ended"));
        return Promise.resolve();
      }
    };
  });
  const t = messages.en;
  const speaker = page.getByRole("button", { name: t.welcome.play });
  const plays = () => page.evaluate(() => Number(sessionStorage.plays || 0));
  await page.goto("/");
  await expect(speaker).toBeVisible();
  expect(ids).toEqual([]);
  await speaker.click();
  await expect.poll(plays).toBe(1);
  await page.getByRole("button", { name: t.settings }).click();
  await page.getByLabel(t.welcome.setting).check();
  await page.getByRole("button", { name: t.save, exact: true }).click();
  await expect(speaker).toBeVisible();
  expect(await plays()).toBe(1);
  await page.reload();
  await expect(page.getByText(t.welcome.tap)).toBeVisible();
  await speaker.click();
  await expect.poll(plays).toBe(3);
  expect(ids).toEqual(["en-morning"]);
  await page.clock.setFixedTime(new Date("2026-12-25T08:00:00Z"));
  await speaker.click();
  await expect.poll(plays).toBe(4);
  expect(ids).toEqual(["en-morning", "en-afternoon"]);
});
