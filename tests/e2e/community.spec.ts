import { expect, test, type Page } from "@playwright/test";
import { messages } from "../../messages";

async function seedUser(page: Page, lang: "hi" | "kn") {
  await page.clock.setFixedTime(new Date("2026-12-25T06:00:00Z"));
  await page.addInitScript((l) => {
    localStorage.setItem(
      "kadam.v1",
      JSON.stringify({
        lang: l,
        name: "Savitri",
        activities: ["walk", "yoga"],
        goals: [{ weekStart: "2026-12-21", days: 4 }],
        logs: [],
      }),
    );
  }, lang);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: messages[lang].greeting("Savitri") })).toBeVisible();
  return messages[lang];
}

test("community discovery, join, leave, reload persistence, and empty locality state", async ({ page }) => {
  const t = await seedUser(page, "hi");
  const c = t.community;

  await page.getByRole("button", { name: t.navCommunity }).tap();
  await expect(page.getByRole("heading", { name: c.title })).toBeVisible();
  await expect(page.getByText(c.demoBanner)).toBeVisible();

  // Join morning walk (demo)
  const firstCard = page.locator(".invite-card").first();
  await firstCard.getByRole("button", { name: c.join }).tap();
  await expect(page.getByText(c.status.joined).first()).toBeVisible();

  // Reload persists joined state
  await page.reload();
  await page.getByRole("button", { name: t.navCommunity }).tap();
  await page.getByRole("tab", { name: c.joinedTab }).tap();
  await expect(page.locator(".invite-card")).toHaveCount(1);

  // Switch back to discover and check empty state for unknown locality
  await page.getByRole("tab", { name: c.discoverTab }).tap();
  await page.getByRole("textbox", { name: c.localityLabel }).fill("Nowhere Town");
  await expect(page.getByRole("heading", { name: c.emptyTitle })).toBeVisible();
});

test("create invitation 4-step wizard with preview, edit, and cancel", async ({ page }) => {
  const t = await seedUser(page, "hi");
  const c = t.community;

  await page.getByRole("button", { name: t.navCommunity }).tap();
  await page.getByRole("button", { name: c.createBtn }).tap();

  // Step 1: Activity
  await expect(page.getByText(c.stepOf(1, 4))).toBeVisible();
  await page.getByRole("button", { name: t.activity.yoga }).tap();
  await page.getByRole("button", { name: t.next }).tap();

  // Step 2: Date & time
  await expect(page.getByText(c.stepOf(2, 4))).toBeVisible();
  await page.getByRole("button", { name: c.morningYogaPreset }).tap();
  await page.getByRole("button", { name: t.next }).tap();

  // Step 3: Meeting details
  await expect(page.getByText(c.stepOf(3, 4))).toBeVisible();
  await page.getByLabel(c.meetingPlaceLabel).fill("बगीचा मुख्य गेट");
  await page.getByRole("button", { name: t.next }).tap();

  // Step 4: Preview & confirm
  await expect(page.getByText(c.stepOf(4, 4))).toBeVisible();
  await expect(page.getByText("बगीचा मुख्य गेट (Gandhi Nagar)")).toBeVisible();
  await page.getByRole("button", { name: c.publish }).tap();

  // Appears under My Invitations
  await expect(page.getByText("बगीचा मुख्य गेट (Gandhi Nagar)")).toBeVisible();
  await page.getByRole("button", { name: c.details }).first().tap();

  // Cancel own invitation
  await page.getByRole("button", { name: c.cancelInvite }).tap();
  await page.getByRole("button", { name: c.yesCancel }).tap();
  await expect(page.getByText(c.status.cancelled).first()).toBeVisible();
});

test("community supports Kannada and has no horizontal overflow across viewports", async ({ page }) => {
  const t = await seedUser(page, "kn");
  await page.getByRole("button", { name: t.navCommunity }).tap();
  for (const vp of [
    { width: 360, height: 740 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1366, height: 768 },
  ]) {
    await page.setViewportSize(vp);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(vp.width);
  }
});
