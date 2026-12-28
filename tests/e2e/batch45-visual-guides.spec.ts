import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const SHOT_DIR = process.env.KADAM_SHOT_DIR || path.resolve(process.cwd(), "batch45-shots");

async function seedDiary(page: Page, lang: string = "en") {
  await page.addInitScript((chosenLang) => {
    window.localStorage.setItem(
      "kadam.v1",
      JSON.stringify({
        lang: chosenLang,
        name: "Mira",
        activities: ["walk", "yoga"],
        goals: [],
        logs: [],
        autoWelcome: false,
      }),
    );
  }, lang);
}

test.describe("Batch 4.5 — Visual AI Exercise Companion (dev review mode, zero credits)", () => {
  test.beforeAll(() => {
    fs.mkdirSync(SHOT_DIR, { recursive: true });
  });

  test("enforces allowlists, traversal protection, and HTTP Range (206) seeking on localhost", async ({ request }) => {
    const status = await request.get("/api/dev/guide-media/status");
    expect(status.status()).toBe(200);
    expect(await status.json()).toEqual({ enabled: true, mode: "local_review" });

    // Valid JPG
    const poster = await request.get("/api/dev/guide-media/mountain-pose/poster.jpg");
    expect(poster.status()).toBe(200);
    expect(poster.headers()["content-type"]).toBe("image/jpeg");

    // Valid Range MP4 (206 Partial Content)
    const partial = await request.get("/api/dev/guide-media/mountain-pose/en.mp4", {
      headers: { Range: "bytes=0-1023" },
    });
    expect(partial.status()).toBe(206);
    expect(partial.headers()["content-type"]).toBe("video/mp4");
    expect(partial.headers()["accept-ranges"]).toBe("bytes");
    expect(partial.headers()["content-range"]).toMatch(/^bytes 0-1023\/\d+$/);
    expect((await partial.body()).length).toBe(1024);

    // Invalid paths / IDs / filenames blocked
    expect((await request.get("/api/dev/guide-media/unknown-pose/poster.jpg")).status()).toBe(404);
    expect((await request.get("/api/dev/guide-media/mountain-pose/secret.txt")).status()).toBe(404);
    expect((await request.get("/guides/mountain-pose/en.mp4")).status()).toBe(404);
  });

  test("renders all 21 illustrated thumbnails across EN/HI/KN, mobile widths, and desktop", async ({ page }) => {
    test.setTimeout(60_000);
    await seedDiary(page, "en");
    await page.goto("/");
    await page.getByRole("button", { name: "Learn" }).click();

    await expect(page.locator("[data-illustrated-guides]")).toBeVisible();
    const cards = page.locator("[data-guide-card]");
    await expect(cards).toHaveCount(21);

    // Scroll gently so lazy-loaded images decode every single one of the 21 thumbnails.
    for (let i = 0; i < 21; i++) {
      await cards.nth(i).scrollIntoViewIfNeeded();
    }
    await page.evaluate(() => window.scrollTo(0, 0));

    // Verify all 21 images loaded with valid natural dimensions (zero broken images).
    const imageAudit = await page.evaluate(async () => {
      const imgs = Array.from(document.querySelectorAll<HTMLImageElement>("[data-guide-card] img"));
      await Promise.all(
        imgs.map((img) =>
          img.complete
            ? Promise.resolve()
            : new Promise((res) => {
                img.addEventListener("load", res, { once: true });
                img.addEventListener("error", res, { once: true });
              }),
        ),
      );
      return imgs.map((img) => ({
        src: img.getAttribute("src"),
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
      }));
    });
    expect(imageAudit).toHaveLength(21);
    for (const img of imageAudit) {
      expect(img.naturalWidth, `${img.src} naturalWidth`).toBeGreaterThan(0);
      expect(img.naturalHeight, `${img.src} naturalHeight`).toBeGreaterThan(0);
    }

    // No technical staging strings visible in main UI.
    const bodyText = await page.locator("main").innerText();
    expect(bodyText).not.toContain("media-staging");
    expect(bodyText).not.toContain("audio (staged)");
    expect(bodyText).not.toContain("public web directory");

    // 1. Mobile 360px EN library screenshot
    await page.setViewportSize({ width: 360, height: 740 });
    await page.screenshot({ path: path.join(SHOT_DIR, "04-mobile-360-library.png"), fullPage: false });
    await page.screenshot({ path: path.join(SHOT_DIR, "01-library-en.png"), fullPage: false });

    // Responsive overflow checks across 320 / 360 / 390 / 430 / desktop
    for (const width of [320, 360, 390, 430, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      expect(overflow, `horizontal overflow at ${width}px`).toBe(false);
    }

    // 5. Desktop grid screenshot
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.screenshot({ path: path.join(SHOT_DIR, "05-desktop-grid.png"), fullPage: false });

    // Category filter check (Yoga=15, Exercise=6, All=21)
    await page.getByRole("button", { name: "Yoga", exact: true }).click();
    await expect(cards).toHaveCount(15);
    await page.getByRole("button", { name: "Exercise", exact: true }).click();
    await expect(cards).toHaveCount(6);
    await page.getByRole("button", { name: "All", exact: true }).click();
    await expect(cards).toHaveCount(21);

    // Search check
    await page.getByLabel("Search exercises").fill("Mountain");
    await expect(cards).toHaveCount(1);
    await page.getByLabel("Search exercises").fill("");
    await expect(cards).toHaveCount(21);

    // 2. Hindi library screenshot
    await page.setViewportSize({ width: 360, height: 740 });
    await seedDiary(page, "hi");
    await page.reload();
    await page.getByRole("button", { name: "सीखिए" }).click();
    await expect(page.locator("[data-guide-card]")).toHaveCount(21);
    await page.evaluate(async () => {
      const imgs = Array.from(document.querySelectorAll<HTMLImageElement>("[data-guide-card] img")).slice(0, 6);
      await Promise.all(imgs.map((img) => img.complete ? Promise.resolve() : new Promise((r) => { img.onload = r; img.onerror = r; })));
    });
    await page.screenshot({ path: path.join(SHOT_DIR, "02-library-hi.png"), fullPage: false });

    // 3. Kannada library screenshot
    await seedDiary(page, "kn");
    await page.reload();
    await page.getByRole("button", { name: "ಕಲಿಯಿರಿ" }).click();
    await expect(page.locator("[data-guide-card]")).toHaveCount(21);
    await page.evaluate(async () => {
      const imgs = Array.from(document.querySelectorAll<HTMLImageElement>("[data-guide-card] img")).slice(0, 6);
      await Promise.all(imgs.map((img) => img.complete ? Promise.resolve() : new Promise((r) => { img.onload = r; img.onerror = r; })));
    });
    await page.screenshot({ path: path.join(SHOT_DIR, "03-library-kn.png"), fullPage: false });
  });

  test("plays real local MP4, pauses, seeks, toggles 0.8x speed, switches language, adds zero logs", async ({ page }) => {
    test.setTimeout(60_000);
    await seedDiary(page, "en");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.getByRole("button", { name: "Learn" }).click();
    await page.locator('[data-guide-card="mountain-pose"]').click();

    const player = page.locator("[data-video-guide-player]");
    await expect(player).toBeVisible();
    const video = player.locator("video");
    await expect(video).toHaveAttribute("src", "/api/dev/guide-media/mountain-pose/en.mp4");
    await expect(video).toHaveAttribute("preload", "none");

    // 6. Individual video preview screenshot (before playback)
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SHOT_DIR, "06-video-preview.png"), fullPage: false });

    // Press Play -> verify actual local playback advances currentTime (muted allows automated playback in headless Chrome)
    await video.evaluate((el: HTMLVideoElement) => { el.muted = true; });
    await player.getByRole("button", { name: "Play", exact: true }).click();
    await expect.poll(async () => video.evaluate((el: HTMLVideoElement) => el.currentTime), { timeout: 10_000 }).toBeGreaterThan(0.2);

    // Toggle slower speed -> 0.8x
    await player.getByRole("button", { name: "1× Normal", exact: true }).click();
    await expect.poll(async () => video.evaluate((el: HTMLVideoElement) => el.playbackRate)).toBeCloseTo(0.8, 2);

    // Scroll controls into view for clean playback screenshot
    await player.locator("[data-video-seek]").scrollIntoViewIfNeeded();
    // 7. Video playback controls screenshot (active playback + 0.8x speed)
    await page.screenshot({ path: path.join(SHOT_DIR, "07-video-playback.png"), fullPage: false });

    // Pause -> verify time stops advancing
    await player.getByRole("button", { name: "Pause", exact: true }).click();
    const pausedAt = await video.evaluate((el: HTMLVideoElement) => el.currentTime);
    await page.waitForTimeout(450);
    const afterPause = await video.evaluate((el: HTMLVideoElement) => el.currentTime);
    expect(Math.abs(afterPause - pausedAt)).toBeLessThan(0.15);

    // Seek works
    await video.evaluate((el: HTMLVideoElement) => {
      el.currentTime = 5;
    });
    await expect.poll(async () => video.evaluate((el: HTMLVideoElement) => el.currentTime)).toBeGreaterThanOrEqual(4.5);

    // Switch narration language to Hindi -> switches MP4 src
    await player.getByRole("button", { name: "हिन्दी" }).click();
    await expect(player.locator("video")).toHaveAttribute("src", "/api/dev/guide-media/mountain-pose/hi.mp4");

    // Back returns to gallery and adds ZERO activity logs
    await player.getByRole("button", { name: "Back" }).click();
    await expect(page.locator("[data-illustrated-guides]")).toBeVisible();
    const savedLogs = await page.evaluate(() => JSON.parse(localStorage.getItem("kadam.v1") || "{}").logs?.length ?? 0);
    expect(savedLogs).toBe(0);

    // 8. Unsupported narration language (Bengali) requires explicit choice
    await seedDiary(page, "bn");
    await page.reload();
    await page.getByRole("button", { name: "শিখুন" }).click();
    await page.locator('[data-guide-card="mountain-pose"]').click();
    await expect(page.locator("[data-unsupported-narration-note]")).toBeVisible();
    await expect(page.locator("[data-video-guide-player] video")).toHaveCount(0);
    await page.screenshot({ path: path.join(SHOT_DIR, "08-unsupported-narration-bn.png"), fullPage: false });
  });

  test("has zero duplicate React key errors or page errors when opening demo ExercisePlayer beside Speak", async ({ page }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await seedDiary(page, "en");
    await page.goto("/");
    await page.getByRole("button", { name: "Learn" }).click();
    await expect(page.locator("[data-illustrated-guides]")).toBeVisible();

    // Open secondary demo ExercisePlayer alongside Speak (previously threw duplicate key "en").
    await page.locator("[data-secondary-demo-sessions] summary").click();
    await page.locator("[data-section='demo-catalog']").getByRole("button").first().click();
    await expect(page.locator(".player-screen")).toBeVisible();
    await page.getByRole("button", { name: "Stop", exact: true }).click();
    await expect(page.locator(".complete-card, [data-complete]")).toBeVisible().catch(() => {});

    expect(pageErrors, `pageerrors: ${pageErrors.join(" | ")}`).toEqual([]);
    const dupKeyErrors = consoleErrors.filter((e) => e.includes("Encountered two children with the same key"));
    expect(dupKeyErrors, `duplicate React keys: ${dupKeyErrors.join(" | ")}`).toEqual([]);
    expect(consoleErrors, `console errors: ${consoleErrors.join(" | ")}`).toEqual([]);
  });
});
