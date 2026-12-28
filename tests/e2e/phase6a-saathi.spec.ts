import { expect, test, type Page } from "@playwright/test";
import { SUPPORTED_LANGS } from "../../lib/i18n/languages";
import { messages } from "../../messages";
import { rooted } from "../../messages/rooted";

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

async function isolateAndSeed(page: Page, lang = "en") {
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
    if (!localStorage.getItem("kadam.v1")) {
      localStorage.setItem(
        "kadam.v1",
        JSON.stringify({
          lang: initialLang,
          name: "Asha",
          activities: ["walk", "yoga", "badminton"],
          goals: [],
          logs: [{ activity: "walk", date: "2026-12-26", minutes: 20, at: 1700000000000 }],
        }),
      );
    }
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }),
      },
    });
    Object.defineProperty(window, "MediaRecorder", {
      configurable: true,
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
    if (window.speechSynthesis) window.speechSynthesis.getVoices = () => [];
  }, lang);

  return blocked;
}

async function speakCommand(page: Page, label = "Speak", stopLabel = "Stop") {
  await page.getByRole("button", { name: label, exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: stopLabel }).click();
}

test.describe("Phase 6A — Kadam Saathi voice navigation (zero credits)", () => {
  test.use({ timezoneId: "Asia/Kolkata" });

  test("server API endpoints fail closed with 503 when unmocked", async ({ request }) => {
    const voice = await request.post("/api/voice", {
      headers: { "sec-fetch-site": "same-origin" },
      multipart: {
        lang: "en",
        audio: { name: "sample", mimeType: "audio/webm", buffer: Buffer.from("sample") },
      },
    });
    expect(voice.status()).toBe(503);

    const speak = await request.post("/api/speak", {
      headers: { "sec-fetch-site": "same-origin" },
      data: { type: "navigation_ack", lang: "en", ack: "opening_home" },
    });
    expect(speak.status()).toBe(503);
  });

  test("navigates across all allowed destinations, works on Settings, handles consecutive Back, and preserves TTS failure fallback", async ({ page }) => {
    const blocked = await isolateAndSeed(page, "en");
    await page.clock.setFixedTime(new Date("2026-12-27T06:00:00Z"));
    let nextVoice: Record<string, unknown> = { intent: "navigate", target: "groups", activity: "walk" };

    await page.route("**/api/voice", (route) => route.fulfill({ json: nextVoice }));
    // Simulate Bulbul unavailable (503) — navigation must STILL succeed!
    await page.route("**/api/speak", (route) => route.fulfill({ status: 503 }));

    await page.goto("/");

    // 1. Groups with walking filter
    await speakCommand(page);
    await expect(page.getByRole("heading", { name: "Better together." })).toBeVisible();
    await expect(page.getByRole("button", { name: "Walking", exact: true })).toHaveAttribute("aria-pressed", "true");

    // 2. Exercise Companion (no auto-playback!)
    nextVoice = { intent: "navigate", target: "exercise", activity: "yoga" };
    await speakCommand(page);
    await expect(page.getByRole("heading", { name: "Learn", exact: true })).toBeVisible();
    await expect(page.locator("[data-section=\"demo-catalog\"]")).toBeVisible();

    // 3. Language Settings (microphone stays available!)
    nextVoice = { intent: "navigate", target: "language_settings" };
    await speakCommand(page);
    await expect(page.getByRole("heading", { name: "Settings", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Speak", exact: true })).toBeVisible();

    // Check mic button does not overlap Save button at 360px
    const saveBox = await page.getByRole("button", { name: "Save" }).boundingBox();
    const micBox = await page.getByRole("button", { name: "Speak", exact: true }).boundingBox();
    if (saveBox && micBox) {
      await page.getByRole("button", { name: "Save" }).scrollIntoViewIfNeeded();
      const scrolledSave = await page.getByRole("button", { name: "Save" }).boundingBox();
      const scrolledMic = await page.getByRole("button", { name: "Speak", exact: true }).boundingBox();
      if (scrolledSave && scrolledMic) {
        const overlaps =
          scrolledSave.x < scrolledMic.x + scrolledMic.width &&
          scrolledSave.x + scrolledSave.width > scrolledMic.x &&
          scrolledSave.y < scrolledMic.y + scrolledMic.height &&
          scrolledSave.y + scrolledSave.height > scrolledMic.y;
        expect(overlaps, "mic button overlaps Save on Settings").toBe(false);
      }
    }

    // 4. Spoken Cancel MUST stay on the current screen and MUST NOT consume history or trigger TTS!
    nextVoice = { intent: "cancel" };
    await speakCommand(page);
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page.getByRole("heading", { name: "Settings", exact: true })).toBeVisible();

    // 5. Consecutive Back commands prove history was NOT consumed by Cancel:
    //    Settings -> Exercise -> Groups -> Today
    nextVoice = { intent: "back" };
    await speakCommand(page);
    await expect(page.getByRole("heading", { name: "Learn", exact: true })).toBeVisible();

    // Spoken Cancel on Exercise keeps user on Exercise AND preserves history
    nextVoice = { intent: "cancel" };
    await speakCommand(page);
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page.getByRole("heading", { name: "Learn", exact: true })).toBeVisible();

    nextVoice = { intent: "back" };
    await speakCommand(page);
    await expect(page.getByRole("heading", { name: "Better together." })).toBeVisible();

    // Spoken Cancel on Groups keeps user on Groups AND preserves history
    nextVoice = { intent: "cancel" };
    await speakCommand(page);
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page.getByRole("heading", { name: "Better together." })).toBeVisible();

    nextVoice = { intent: "back" };
    await speakCommand(page);
    await expect(page.getByRole("heading", { name: "Hello, Asha" })).toBeVisible();

    // Spoken Cancel on Today keeps user on Today without logging
    nextVoice = { intent: "cancel" };
    await speakCommand(page);
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page.getByRole("heading", { name: "Hello, Asha" })).toBeVisible();

    // 5. Plant screen
    nextVoice = { intent: "navigate", target: "plant" };
    await speakCommand(page);
    await expect(page.getByRole("heading", { level: 1, name: "My plant", exact: true })).toBeVisible();

    // 6. Home
    nextVoice = { intent: "navigate", target: "home" };
    await speakCommand(page);
    await expect(page.getByRole("heading", { name: "Hello, Asha" })).toBeVisible();

    // 7. Help command sheet + Cancel stays on Today without logging
    const logsBefore = await page.evaluate(() => JSON.parse(localStorage.getItem("kadam.v1")!).logs.length);
    nextVoice = { intent: "help" };
    await speakCommand(page);
    await expect(page.getByRole("heading", { name: "What you can say" })).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
    await expect(page.getByRole("heading", { name: "Hello, Asha" })).toBeVisible();

    // 8. Clarify prompt on ambiguous phrase
    nextVoice = { intent: "clarify" };
    await speakCommand(page);
    await expect(page.getByText(/was not sure what you wanted/i)).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByRole("heading", { name: "Hello, Asha" })).toBeVisible();

    // Zero accidental logs created by any navigation command.
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("kadam.v1")!).logs.length)).toBe(logsBefore);
    // Still exactly 3 permanent mobile nav tabs.
    await expect(page.locator(".root-nav button")).toHaveCount(3);
    expect(blocked).toEqual([]);
  });

  test("caches navigation_ack audio, avoids duplicate /api/speak calls, and keeps zero overflow across 320–430px", async ({ page }) => {
    const blocked = await isolateAndSeed(page, "en");
    let speakCalls = 0;
    await page.route("**/api/voice", (route) => route.fulfill({ json: { intent: "navigate", target: "plant" } }));
    await page.route("**/api/speak", (route) => {
      speakCalls += 1;
      return route.fulfill({ status: 200, contentType: "audio/wav", body: makeSyntheticWav() });
    });

    await page.goto("/");
    await speakCommand(page);
    await expect(page.getByRole("heading", { level: 1, name: "My plant", exact: true })).toBeVisible();
    await expect.poll(() => speakCalls).toBe(1);

    // Return home via Back link and repeat Plant command -> cached, zero extra /api/speak call!
    await page.getByRole("link", { name: /Back to Today/ }).click();
    await page.waitForTimeout(1100);
    await speakCommand(page);
    await expect(page.getByRole("heading", { level: 1, name: "My plant", exact: true })).toBeVisible();
    expect(speakCalls).toBe(1);

    // Verify all 11 languages have zero horizontal overflow with mic visible.
    await page.getByRole("link", { name: "Back to Today" }).click();
    for (const width of [320, 360, 390, 430]) {
      await page.setViewportSize({ width, height: 740 });
      for (const lang of ["en", "hi", "kn", "bn", "ta", "te", "mr", "gu", "ml", "pa", "or"] as const) {
        if (!SUPPORTED_LANGS.includes(lang)) continue;
        await page.locator(".language select").selectOption(lang);
        await expect(page.locator("html")).toHaveAttribute("lang", lang);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
          `overflow for ${lang}@${width}`,
        ).toBeLessThanOrEqual(width);
        await expect(page.getByRole("button", { name: rooted[lang].speak, exact: true })).toBeVisible();
      }
    }

    // Also check Hindi Settings screen at 320px
    await page.setViewportSize({ width: 320, height: 740 });
    await page.locator(".language select").selectOption("hi");
    await expect(page.locator("html")).toHaveAttribute("lang", "hi");
    await page.getByRole("button", { name: messages.hi.settings }).click();
    await expect(page.getByRole("button", { name: rooted.hi.speak, exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

    expect(blocked).toEqual([]);
  });
});
