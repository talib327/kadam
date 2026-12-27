import { expect, test, type Page } from "@playwright/test";
import { SUPPORTED_LANGS } from "../../lib/i18n/languages";
import { buildConfirmationText } from "../../lib/voice/confirmation";
import { languageNames, messages } from "../../messages";
import { learnMessages } from "../../messages/learn";
import { rooted } from "../../messages/rooted";

const NEW_LANGS = ["ta", "te", "mr", "gu", "ml", "pa", "or"] as const;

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

async function installVoiceMocks(page: Page) {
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
    route.fulfill({ status: 200, contentType: "audio/wav", body: makeSyntheticWav() }),
  );
  await page.route("**/api/welcome**", (route) =>
    route.fulfill({ status: 200, contentType: "audio/wav", body: makeSyntheticWav() }),
  );
  await page.addInitScript(() => {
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
    // Simulate no installed voices so read-aloud gracefully falls back without silent cross-language speech.
    if (window.speechSynthesis) {
      window.speechSynthesis.getVoices = () => [];
    }
  });
}

test.describe("Phase 5B & 5C — 11-language multilingual suite (zero credits)", () => {
  test.use({ timezoneId: "Asia/Kolkata" });

  test("smoke tests all 11 languages for switching, persistence, and zero horizontal overflow at 320–430px", async ({ page }) => {
    const blocked = await isolateExternalRequests(page);
    await page.clock.setFixedTime(new Date("2026-12-27T06:00:00Z"));
    const saved = {
      lang: "en",
      name: "Asha",
      plantName: "Tulsi",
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

    // Every single one of the 11 languages is selectable via the toolbar selector.
    await expect(page.locator(".language select option")).toHaveCount(11);

    for (const width of [320, 360, 390, 430]) {
      await page.setViewportSize({ width, height: 740 });
      for (const lang of SUPPORTED_LANGS) {
        await page.locator(".language select").selectOption(lang);
        await expect(page.locator("html")).toHaveAttribute("lang", lang);
        await expect(page.getByRole("heading", { name: messages[lang].greeting("Asha") })).toBeVisible();
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
          `horizontal overflow for ${lang}@${width}`,
        ).toBeLessThanOrEqual(width);
      }
    }

    // Existing saved data remains intact after cycling through all 11 languages and reloading.
    await page.reload();
    const after = await page.evaluate(() => JSON.parse(localStorage.getItem("kadam.v1") || "{}"));
    expect(after).toEqual({ ...saved, lang: "or" });
    expect(blocked).toEqual([]);
  });

  test("onboarding displays all 11 native names cleanly without overflow at 320px", async ({ page }) => {
    const blocked = await isolateExternalRequests(page);
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto("/");

    for (const lang of SUPPORTED_LANGS) {
      await expect(page.getByRole("button", { name: languageNames[lang], exact: true })).toBeVisible();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    expect(blocked).toEqual([]);
  });

  for (const lang of NEW_LANGS) {
    test(`full journey for ${lang} (${languageNames[lang]})`, async ({ page }) => {
      const blocked = await isolateExternalRequests(page);
      await installVoiceMocks(page);
      await page.clock.setFixedTime(new Date("2026-12-27T06:00:00Z"));
      await page.goto("/");

      const t = messages[lang];
      const r = rooted[lang];
      const lt = learnMessages[lang];

      // 1. Onboarding
      await page.getByRole("button", { name: languageNames[lang], exact: true }).tap();
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      await page.getByLabel(t.nameTitle).fill("Ravi");
      await page.getByRole("button", { name: t.next }).tap();
      await page.getByRole("button", { name: t.activity.walk }).tap();
      await page.getByRole("button", { name: t.activity.yoga }).tap();
      await page.getByRole("button", { name: t.next }).tap();
      await page.getByLabel(t.adult).check();
      await page.getByRole("button", { name: t.start }).tap();

      await expect(page.getByRole("heading", { name: t.greeting("Ravi") })).toBeVisible();
      await expect(page.getByRole("navigation", { name: t.navLabel }).getByRole("button")).toHaveCount(3);

      // 2. Log walk & Undo (advance fixed clock past DOUBLE_TAP_MS guard)
      await page.getByRole("button", { name: t.activity.walk }).tap();
      await expect(page.locator(".diary .entry")).toHaveCount(1);
      await page.clock.setFixedTime(new Date("2026-12-27T06:00:05Z"));
      await page.getByRole("button", { name: new RegExp(`${t.activity.walk}.*${t.undo}`) }).tap();
      await expect(page.locator(".diary .entry")).toHaveCount(0);

      // 3. Timer start -> pause -> finish
      await page.locator(".activity-row").filter({ hasText: t.activity.yoga }).getByRole("button", { name: r.start }).tap();
      await page.getByRole("button", { name: t.exercise.pause }).tap();
      await page.getByRole("button", { name: r.finish }).tap();
      await expect(page.locator(".diary .entry")).toHaveCount(1);

      // 4. Yesterday logging
      await page.getByRole("button", { name: t.forgot }).tap();
      await page.getByRole("button", { name: t.activity.walk }).tap();
      await page.getByRole("button", { name: t.save }).tap();

      // 5. Mocked voice logging + confirmation text + explicit Yes
      await page.getByRole("button", { name: r.speak, exact: true }).tap();
      await page.getByRole("dialog").getByRole("button", { name: t.exercise.stop }).tap();
      const expectedConfirm = buildConfirmationText(lang, [{ activity: "walk", day: "today", minutes: 30 }]);
      await expect(page.getByText(expectedConfirm)).toBeVisible();
      await page.getByRole("dialog").getByRole("button", { name: r.yes }).tap();
      await expect(page.locator(".diary .entry")).toHaveCount(2);

      // 6. Groups interface
      await page.getByRole("button", { name: t.navCommunity, exact: true }).tap();
      await expect(page.getByRole("heading", { name: t.community.title })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

      // 7. Learn interface + missing narration fallback
      await page.getByRole("button", { name: t.navExercise, exact: true }).tap();
      await expect(page.getByRole("heading", { name: lt.sectionTitle })).toBeVisible();
      await page.locator('[data-section="demo-catalog"] .exercise-start-btn').first().tap();
      await expect(page.getByRole("button", { name: t.exercise.speaker })).toBeDisabled();
      await page.getByRole("button", { name: t.exercise.beginStep }).tap();
      await page.getByRole("button", { name: t.exercise.speaker }).tap();
      await expect(page.getByText(t.exercise.narrationUnavailable)).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

      // 8. Reload persistence
      await page.reload();
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      await expect(page.getByRole("heading", { name: t.greeting("Ravi") })).toBeVisible();
      await expect(page.locator(".diary .entry")).toHaveCount(2);

      expect(blocked).toEqual([]);
    });
  }
});
