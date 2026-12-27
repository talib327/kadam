import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("kadam.v1"))
      localStorage.setItem(
        "kadam.v1",
        JSON.stringify({
          lang: "en",
          name: "Mira",
          activities: ["walk", "yoga", "badminton"],
          goals: [],
          logs: [],
        }),
      );
  });
  await page.goto("/");
});
test("timer persists, pauses, resets and adds minutes alongside manual entries", async ({ page }) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await expect(page.locator(".home-screen > header + .streak-card")).toBeVisible();
  await expect(page.locator(".movement")).toHaveCount(0);
  await page.locator(".activity-row").filter({hasText:"Walking"}).getByText("Start",{exact:true}).click();
  await button("Pause").click();
  await page.reload();
  await button("Resume").click();
  await button("Reset").click();
  await button("Resume").click();
  await button("Finish").click();
  await button("Add minutes").click();
  await page.getByRole("dialog").getByRole("textbox").fill("9");
  await page.getByRole("dialog").locator("button.primary").click();
  await expect(page.locator(".activity-row .activity small")).toHaveText("10 min");
  await expect(page.locator(".diary .entry")).toHaveCount(2);
  await page.getByRole("button", { name: /Walking.*Undo/ }).click();
  await expect(page.locator(".activity-row .activity small")).toHaveText("1 min");
});
test("group requests persist and a new group awaits review", async ({ page }) => {
  await page.setViewportSize({ width: 1360, height: 860 });
  const groups = page.getByRole("button", { name: "Groups", exact: true });
  await groups.click();
  await page.getByText("Request to join").first().click();
  await page.reload();
  await groups.click();
  await expect(page.getByText("Waiting for approval", { exact: true })).toBeVisible();
  await page.getByText("Create group", { exact: true }).click();
  await page.getByLabel("Group name").fill("Sundays");
  await page.getByLabel("Days and time").fill("Sun 9 AM");
  await page.getByRole("dialog").locator("button.primary").click();
  await expect(page.getByText("Sundays")).toBeVisible();
});
test("recordings need explicit confirmation before they change the diary", async ({ page }) => {
  await page.route("**/api/voice", (route) =>
    route.fulfill({ json: { intent: "log", entries: [{ activity: "yoga", day: "today", minutes: 8 }] } }),
  );
  await page.evaluate(() => {
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", { value: async () => new MediaStream() });
    Object.defineProperty(window, "MediaRecorder", {
      value: class {
        state = "inactive";
        mimeType = "audio/webm";
        onstop = () => {};
        start() {
          this.state = "recording";
        }
        stop() {
          this.state = "inactive";
          this.onstop();
        }
      },
    });
  });
  for (const choice of ["No", "Yes, save"]) {
    await page.getByRole("button", { name: "Speak", exact: true }).click();
    await page.getByRole("dialog").getByText("Stop", { exact: true }).click();
    await expect(page.getByText("Is this correct?")).toBeVisible();
    await expect(page.locator(".diary .entry")).toHaveCount(0);
    await page.getByRole("dialog").getByText(choice, { exact: true }).click();
  }
  await expect(page.locator(".activity-row .activity small")).toHaveText("8 min");
});
test("large text and narrow screens retain all navigation and avoid horizontal scrolling", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.getByRole("button", { name: "Larger text" }).click();
  await expect(page.locator(".root-nav button")).toHaveCount(3);
  for (const lang of ["en", "hi", "kn"]) {
    await page.locator(".language select").selectOption(lang);
    for (const i of [0, 1, 2]) {
      await page.locator(".root-nav button").nth(i).click();
      await expect(page.locator("main h1").first()).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        lang + " " + i,
      ).toBeLessThanOrEqual(320);
    }
  }
});
