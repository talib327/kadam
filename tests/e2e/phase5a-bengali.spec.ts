import { expect, test, type Page } from "@playwright/test";
import { messages } from "../../messages";
import { rooted } from "../../messages/rooted";
import { learnMessages } from "../../messages/learn";

function makeSyntheticWav(dataBytes = 128): Buffer {
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write("RIFF", 0, "ascii");
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write("WAVE", 8, "ascii");
  buf.write("fmt ", 12, "ascii");
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(16000, 24);
  buf.writeUInt32LE(32000, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36, "ascii");
  buf.writeUInt32LE(dataBytes, 40);
  return buf;
}

async function isolateExternalRequests(page: Page) {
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
  return blocked;
}

test.describe("Phase 5A — Bengali integration & 4-language compatibility (zero credits)", () => {
  test.use({ timezoneId: "Asia/Kolkata" });

  test("completes Bengali onboarding, activity logging, timer, undo, yesterday, and reload persistence", async ({ page }) => {
    const blocked = await isolateExternalRequests(page);
    await page.clock.setFixedTime(new Date("2026-12-27T06:00:00Z"));
    await page.goto("/");

    const bn = messages.bn;
    const rb = rooted.bn;

    await expect(page.getByRole("button", { name: "বাংলা", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "বাংলা", exact: true }).tap();
    await expect(page.locator("html")).toHaveAttribute("lang", "bn");

    await page.getByLabel(bn.nameTitle).fill("অনন্যা");
    await page.getByRole("button", { name: bn.next }).tap();
    await page.getByRole("button", { name: bn.activity.walk }).tap();
    await page.getByRole("button", { name: bn.activity.yoga }).tap();
    await page.getByRole("button", { name: bn.next }).tap();
    await page.getByLabel(bn.adult).check();
    await page.getByRole("button", { name: bn.start }).tap();

    await expect(page.getByRole("heading", { name: bn.greeting("অনন্যা") })).toBeVisible();
    await expect(page.getByRole("navigation", { name: bn.navLabel }).getByRole("button")).toHaveCount(3);

    // Quick log & undo (advance fixed clock past the 800 ms accidental double-tap guard)
    await page.getByRole("button", { name: bn.activity.walk }).tap();
    await expect(page.locator(".diary .entry")).toHaveCount(1);
    await page.clock.setFixedTime(new Date("2026-12-27T06:00:05Z"));
    await page.getByRole("button", { name: /হাঁটা.*ফিরিয়ে নিন/ }).tap();
    await expect(page.locator(".diary .entry")).toHaveCount(0);

    // Timer start -> pause -> finish
    await page.locator(".activity-row").filter({ hasText: bn.activity.yoga }).getByRole("button", { name: rb.start }).tap();
    await page.getByRole("button", { name: bn.exercise.pause }).tap();
    await page.getByRole("button", { name: rb.finish }).tap();
    await expect(page.locator(".diary .entry")).toHaveCount(1);

    // Yesterday logging
    await page.getByRole("button", { name: bn.forgot }).tap();
    await page.getByRole("button", { name: bn.activity.walk }).tap();
    await page.getByRole("button", { name: bn.save }).tap();

    // Reload persistence
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "bn");
    await expect(page.getByRole("heading", { name: bn.greeting("অনন্যা") })).toBeVisible();
    await expect(page.locator(".diary .entry")).toHaveCount(1);
    expect(blocked).toEqual([]);
  });

  test("switches cleanly between en, hi, kn, and bn preserving existing data and layout at 320–430px", async ({ page }) => {
    const blocked = await isolateExternalRequests(page);
    await page.clock.setFixedTime(new Date("2026-12-27T06:00:00Z"));
    const saved = {
      lang: "hi",
      name: "Savitri",
      plantName: "Hope",
      activities: ["walk", "yoga"],
      goals: [{ weekStart: "2026-12-21", days: 4 }],
      logs: [
        { activity: "walk", date: "2026-12-25", minutes: 15 },
        { activity: "yoga", date: "2026-12-26", minutes: 10 },
      ],
    };
    await page.addInitScript((state) => {
      if (!localStorage.getItem("kadam.v1")) localStorage.setItem("kadam.v1", JSON.stringify(state));
    }, saved);
    await page.goto("/");

    for (const width of [320, 360, 390, 430]) {
      await page.setViewportSize({ width, height: 740 });
      for (const lang of ["bn", "hi", "kn", "en"] as const) {
        await page.locator(".language select").selectOption(lang);
        await expect(page.locator("html")).toHaveAttribute("lang", lang);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
          `${lang}@${width}`,
        ).toBeLessThanOrEqual(width);
      }
    }

    // Settings preserves existing logs/plantName when switching to bn
    await page.getByRole("button", { name: messages.en.settings }).tap();
    await page.getByRole("button", { name: "বাংলা", exact: true }).tap();
    await page.getByRole("button", { name: messages.bn.save }).tap();
    await page.reload();
    const after = await page.evaluate(() => JSON.parse(localStorage.getItem("kadam.v1") || "{}"));
    expect(after).toEqual({ ...saved, lang: "bn" });
    expect(blocked).toEqual([]);
  });

  test("handles mocked Bengali voice logging, confirmation audio, Groups, and Learn missing-narration fallback", async ({ page }) => {
    const blocked = await isolateExternalRequests(page);
    await page.clock.setFixedTime(new Date("2026-12-27T06:00:00Z"));
    await page.route("**/api/voice", (route) =>
      route.fulfill({
        json: {
          intent: "log",
          entries: [{ activity: "walk", day: "today", minutes: 30 }],
          activity: null,
          query: null,
        },
      }),
    );
    await page.route("**/api/speak", (route) =>
      route.fulfill({
        status: 200,
        contentType: "audio/wav",
        body: makeSyntheticWav(),
      }),
    );
    await page.addInitScript(() => {
      localStorage.setItem(
        "kadam.v1",
        JSON.stringify({
          lang: "bn",
          name: "অনন্যা",
          activities: ["walk", "yoga"],
          goals: [],
          logs: [],
        }),
      );
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
        value: async () => ({ getTracks: () => [{ stop() {} }] }),
      });
      Object.defineProperty(window, "MediaRecorder", {
        value: class {
          state = "inactive";
          mimeType = "audio/webm";
          ondataavailable: ((e: { data: Blob }) => void) | null = null;
          onstop: (() => void) | null = null;
          start() {
            this.state = "recording";
            this.ondataavailable?.({ data: new Blob(["synthetic"], { type: "audio/webm" }) });
          }
          stop() {
            this.state = "inactive";
            this.onstop?.();
          }
        },
      });
    });

    await page.goto("/");
    const bn = messages.bn;
    const rb = rooted.bn;

    // Mocked Bengali voice logging + written confirmation + explicit Yes
    await page.getByRole("button", { name: rb.speak, exact: true }).tap();
    await page.getByRole("dialog").getByRole("button", { name: bn.exercise.stop }).tap();
    await expect(page.getByText("আপনি আজ ৩০ মিনিট হেঁটেছেন। এটা কি ঠিক?")).toBeVisible();
    await expect(page.locator(".diary .entry")).toHaveCount(0);
    await page.getByRole("dialog").getByRole("button", { name: rb.yes }).tap();
    await expect(page.locator(".diary .entry")).toHaveCount(1);

    // Groups in Bengali + translation unavailable notice on Hindi announcement
    await page.getByRole("button", { name: bn.navCommunity, exact: true }).tap();
    await expect(page.getByRole("heading", { name: bn.community.title })).toBeVisible();
    await page.getByRole("article").filter({ hasText: "সকালের হাঁটা" }).getByRole("button", { name: bn.community.details }).tap();
    await page.getByRole("button", { name: bn.community.join, exact: true }).tap();
    await expect(page.getByText(rb.announcements.translationUnavailable)).toBeVisible();

    // Learn in Bengali + missing Bengali narration fallback (no cross-language playback)
    await page.getByRole("button", { name: bn.navExercise, exact: true }).tap();
    await expect(page.getByRole("heading", { name: learnMessages.bn.sectionTitle })).toBeVisible();
    await page.locator('[data-section="demo-catalog"] .exercise-start-btn').first().tap();
    await expect(page.getByRole("button", { name: bn.exercise.speaker })).toBeDisabled();
    await page.getByRole("button", { name: bn.exercise.beginStep }).tap();
    await page.getByRole("button", { name: bn.exercise.speaker }).tap();
    await expect(page.getByText(bn.exercise.narrationUnavailable)).toBeVisible();

    expect(blocked).toEqual([]);
  });
});
