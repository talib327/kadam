import { expect, test, type Page } from "@playwright/test";

const SEED_BASE = {
  activities: ["walk", "yoga"],
  goals: [],
  logs: [],
  autoWelcome: false,
};

async function enrollInDemoWalk(page: Page, tabId: string, displayName: string, role: "owner" | "member") {
  await page.evaluate(
    ({ id, name, memberRole }) => {
      window.sessionStorage.setItem("kadam.connect.tab_profile.v1", id);
      const raw = window.localStorage.getItem("kadam.connect.v1");
      if (!raw) return;
      const snap = JSON.parse(raw);
      if (!snap.members.some((m: { userId: string; groupId: string }) => m.groupId === "demo-connect-walk" && m.userId === id)) {
        snap.members.push({
          groupId: "demo-connect-walk",
          userId: id,
          displayName: name,
          role: memberRole,
          status: "active",
          joinedAt: new Date().toISOString(),
        });
        window.localStorage.setItem("kadam.connect.v1", JSON.stringify(snap));
      }
    },
    { id: tabId, name: displayName, memberRole: role },
  );
}

test.describe("Batch 2 — Kadam Connect (zero credits)", () => {
  test("all three community server routes fail closed with 503 when unmocked", async ({ request }) => {
    expect((await request.post("/api/community/dictate")).status()).toBe(503);
    expect((await request.post("/api/community/translate")).status()).toBe(503);
    expect((await request.post("/api/community/read-aloud")).status()).toBe(503);
  });

  test("delivers realtime message between two tabs via BroadcastChannel in the same browser context", async ({ context }) => {
    const tab1 = await context.newPage();
    await tab1.addInitScript((state) => {
      window.localStorage.setItem("kadam.v1", JSON.stringify({ ...state, lang: "hi", name: "Ramesh" }));
      window.sessionStorage.setItem("kadam.connect.tab_profile.v1", "demo-tab-ramesh");
    }, SEED_BASE);
    await tab1.goto("/");
    await tab1.getByRole("button", { name: "समूह" }).click();
    await expect(tab1.locator("[data-connect-list]")).toBeVisible();
    await enrollInDemoWalk(tab1, "demo-tab-ramesh", "Ramesh (Demo)", "owner");
    await tab1.reload();
    await tab1.getByRole("button", { name: "समूह" }).click();
    await tab1.locator("article", { hasText: "Gandhi Nagar Morning Walk" }).getByRole("button", { name: "समूह खोलें" }).click();
    await expect(tab1.locator("[data-connect-detail]")).toBeVisible();

    const tab2 = await context.newPage();
    await tab2.addInitScript(() => {
      window.sessionStorage.setItem("kadam.connect.tab_profile.v1", "demo-tab-meera");
    });
    await tab2.goto("/");
    await tab2.getByRole("button", { name: "समूह" }).click();
    await expect(tab2.locator("[data-connect-list]")).toBeVisible();
    await enrollInDemoWalk(tab2, "demo-tab-meera", "Meera (Demo)", "member");
    await tab2.reload();
    await tab2.getByRole("button", { name: "समूह" }).click();
    await tab2.locator("article", { hasText: "Gandhi Nagar Morning Walk" }).getByRole("button", { name: "समूह खोलें" }).click();
    await expect(tab2.locator("[data-connect-detail]")).toBeVisible();

    // Send live message in Tab 1 -> arrives automatically in Tab 2 via BroadcastChannel without reload!
    await tab1.getByPlaceholder("संदेश लिखें...").fill("मैं 6 बजे आऊँगा।");
    await tab1.getByRole("button", { name: "भेजें" }).click();
    await expect(tab1.getByText("मैं 6 बजे आऊँगा।")).toBeVisible();
    await expect(tab2.getByText("मैं 6 बजे आऊँगा।")).toBeVisible();

    await tab1.close();
    await tab2.close();
  });

  test("translates Hindi message for Kannada and Bengali viewers while keeping View original", async ({ context }) => {
    // Kannada viewer with auto-translate disclosure accepted.
    const knPage = await context.newPage();
    await knPage.addInitScript((state) => {
      window.localStorage.setItem("kadam.v1", JSON.stringify({ ...state, lang: "kn", name: "Lakshmi" }));
      window.sessionStorage.setItem("kadam.connect.tab_profile.v1", "demo-tab-kn");
    }, SEED_BASE);
    await knPage.goto("/");
    await knPage.getByRole("button", { name: "ಗುಂಪುಗಳು" }).click();
    await expect(knPage.locator("[data-connect-list]")).toBeVisible();
    await enrollInDemoWalk(knPage, "demo-tab-kn", "Lakshmi (Demo)", "member");
    await knPage.reload();
    await knPage.getByRole("button", { name: "ಗುಂಪುಗಳು" }).click();
    await knPage.locator("article", { hasText: "Gandhi Nagar Morning Walk" }).getByRole("button", { name: "ಗುಂಪು ತೆರೆಯಿರಿ" }).click();
    await knPage.getByLabel("ಸ್ವಯಂಚಾಲಿತ ಅನುವಾದ").click();
    await knPage.getByRole("button", { name: "ಅನುವಾದ ಚಾಲು ಮಾಡಿ" }).click();

    await expect(knPage.getByText("ನಾಳೆ ಬೆಳಿಗ್ಗೆ 6 ಗಂಟೆಗೆ ಉದ್ಯಾನವನದಲ್ಲಿ ಭೇಟಿಯಾಗೋಣ.")).toBeVisible();
    await knPage.getByRole("button", { name: "ಮೂಲ ಸಂದೇಶ ನೋಡಿ" }).first().click();
    await expect(knPage.getByText("कल सुबह 6 बजे पार्क में मिलते हैं।")).toBeVisible();
    await knPage.close();

    // Bengali viewer in a fresh tab reads the SAME Hindi message translated into Bengali (auto-translate stays enabled).
    const bnPage = await context.newPage();
    await bnPage.addInitScript((state) => {
      window.localStorage.setItem("kadam.v1", JSON.stringify({ ...state, lang: "bn", name: "Anita" }));
      window.sessionStorage.setItem("kadam.connect.tab_profile.v1", "demo-tab-bn");
    }, SEED_BASE);
    await bnPage.goto("/");
    await bnPage.getByRole("button", { name: "গোষ্ঠী" }).click();
    await expect(bnPage.locator("[data-connect-list]")).toBeVisible();
    await enrollInDemoWalk(bnPage, "demo-tab-bn", "Anita (Demo)", "member");
    await bnPage.reload();
    await bnPage.getByRole("button", { name: "গোষ্ঠী" }).click();
    await bnPage.locator("article", { hasText: "Gandhi Nagar Morning Walk" }).getByRole("button", { name: "দল খুলুন" }).click();
    await expect(bnPage.getByText("আগামীকাল সকাল 6 টায় পার্কে দেখা হচ্ছে।")).toBeVisible();
    await bnPage.getByRole("button", { name: "মূল বার্তা দেখুন" }).first().click();
    await expect(bnPage.getByText("कल सुबह 6 बजे पार्क में मिलते हैं।")).toBeVisible();
    await bnPage.close();
  });

  test("creates a new group inside Connect and keeps zero overflow across 320–430px", async ({ page }) => {
    await page.addInitScript((state) => {
      window.localStorage.setItem("kadam.v1", JSON.stringify({ ...state, lang: "en", name: "Mira" }));
    }, SEED_BASE);
    await page.goto("/");
    await page.getByRole("button", { name: "Groups" }).click();
    await page.locator("[data-connect-list]").getByRole("button", { name: "Create group" }).click();
    await page.locator("[data-connect-list]").getByLabel("Group name").fill("Evening Park Walk");
    await page.locator("[data-connect-list] form button[type='submit']").click();
    await expect(page.locator("[data-connect-detail]")).toBeVisible();
    await expect(page.getByText("Evening Park Walk")).toBeVisible();

    await page.getByPlaceholder("Write a message...").fill("Hello everyone!");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText("Hello everyone!")).toBeVisible();

    for (const width of [320, 360, 390, 430]) {
      await page.setViewportSize({ width, height: 740 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      expect(overflow).toBe(false);
    }
  });
});
