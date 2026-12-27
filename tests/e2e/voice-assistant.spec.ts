import { expect, test, type Page } from "@playwright/test";

function makeSyntheticWav(): Buffer {
  const dataBytes = 128;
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

const SYNTHETIC_WAV = makeSyntheticWav();

async function blockExternalAndSeed(page: Page, lang: "en" | "hi" | "kn" = "en") {
  const externalBlocked: string[] = [];
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === "127.0.0.1" || url.hostname === "localhost" || url.protocol === "blob:" || url.protocol === "data:") {
      return route.continue();
    }
    externalBlocked.push(route.request().url());
    return route.abort();
  });

  await page.addInitScript((initialLang) => {
    if (!localStorage.getItem("kadam.v1")) {
      localStorage.setItem(
        "kadam.v1",
        JSON.stringify({
          lang: initialLang,
          name: "Mira",
          activities: ["walk", "yoga", "badminton"],
          goals: [],
          logs: [
            { activity: "walk", date: "2026-12-24", minutes: 15, at: 1700000000000 },
            { activity: "yoga", date: "2026-12-25", minutes: 10, at: 1700000001000 },
            { activity: "walk", date: "2026-12-26", minutes: 20, at: 1700000002000 },
          ],
        }),
      );
    }

    // Track synthetic audio/mic/context metrics on window for assertions.
    const w = window as unknown as Record<string, unknown>;
    w.__plays = 0;
    w.__pauses = 0;
    w.__tracksStopped = 0;
    w.__ctxClosed = 0;
    w.__rms = 0.005;

    const fakeTrack = { stop: () => { w.__tracksStopped = Number(w.__tracksStopped) + 1; } };
    const fakeStream = { getTracks: () => [fakeTrack] };

    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: async () => {
          if (w.__denyMic) {
            throw new DOMException("Permission denied", "NotAllowedError");
          }
          return fakeStream;
        },
      },
    });

    Object.defineProperty(window, "MediaRecorder", {
      configurable: true,
      value: class {
        state = "inactive";
        mimeType = "audio/webm";
        ondataavailable: ((e: { data: Blob }) => void) | null = null;
        onstop: (() => void) | null = null;
        onerror: (() => void) | null = null;
        start() {
          this.state = "recording";
        }
        stop() {
          if (this.state === "inactive") return;
          this.state = "inactive";
          this.ondataavailable?.({ data: new Blob(["synthetic"], { type: "audio/webm" }) });
          this.onstop?.();
        }
      },
    });

    Object.defineProperty(window, "AudioContext", {
      configurable: true,
      value: class {
        state = "running";
        createMediaStreamSource() {
          return { connect() {}, disconnect() {} };
        }
        createAnalyser() {
          return {
            fftSize: 256,
            disconnect() {},
            getByteTimeDomainData(buf: Uint8Array) {
              const offset = Math.round(Number(w.__rms) * 128);
              for (let i = 0; i < buf.length; i++) {
                buf[i] = i % 2 === 0 ? 128 + offset : 128 - offset;
              }
            },
          };
        }
        resume = async () => {};
        close = async () => {
          this.state = "closed";
          w.__ctxClosed = Number(w.__ctxClosed) + 1;
        };
      },
    });

    const NativeAudio = window.Audio;
    Object.defineProperty(window, "Audio", {
      configurable: true,
      value: class extends NativeAudio {
        override play() {
          w.__plays = Number(w.__plays) + 1;
          return Promise.resolve();
        }
        override pause() {
          w.__pauses = Number(w.__pauses) + 1;
        }
      },
    });
  }, lang);

  return externalBlocked;
}

test.describe("Phase 1 & 2 Voice Assistant (isolated zero-credit)", () => {
  test.use({ timezoneId: "Asia/Kolkata" });

  test("unmocked /api/speak and /api/voice fail closed with 503", async ({ request }) => {
    const speakRes = await request.post("/api/speak", {
      headers: { "sec-fetch-site": "same-origin" },
      data: {
        type: "activity_confirmation",
        lang: "en",
        entries: [{ activity: "walk", day: "today", minutes: 10 }],
      },
    });
    expect(speakRes.status()).toBe(503);

    const voiceRes = await request.post("/api/voice", {
      headers: { "sec-fetch-site": "same-origin" },
      multipart: {
        lang: "en",
        audio: { name: "sample", mimeType: "audio/webm", buffer: Buffer.from("sample") },
      },
    });
    expect(voiceRes.status()).toBe(503);
  });

  test("a failed voice save keeps the proposal available for one retry", async ({ page }) => {
    const blocked = await blockExternalAndSeed(page, "en");
    await page.route("**/api/voice", route => route.fulfill({json: {
      intent: "log", entries: [{activity:"walk",day:"today",minutes:30}],
    }}));
    await page.route("**/api/speak", route => route.fulfill({status:503}));
    await page.goto("/");
    const count = () => page.evaluate(() => JSON.parse(localStorage.getItem("kadam.v1")!).logs.length);
    const before = await count();
    const button = (name:string) => page.getByRole("button",{name, exact:true});
    await button("Speak").click();
    await button("Stop").click();
    await expect(button("Yes, save")).toBeVisible();
    await page.evaluate(() => {
      const original = Storage.prototype.setItem;
      Storage.prototype.setItem = function () {
        Storage.prototype.setItem = original;
        throw new DOMException("Full","QuotaExceededError");
      };
    });
    await button("Yes, save").click();
    await page.getByRole("dialog",{name:/Not saved/}).getByRole("button",{name:"Back"}).click();
    expect(await count()).toBe(before);
    await button("Yes, save").click();
    await expect(page.getByRole("dialog")).toBeHidden();
    expect(await count()).toBe(before+1);
    expect(blocked).toEqual([]);
  });

  test("auto-stops after speech+silence, plays confirmation, replays without extra fetch, saves once", async ({ page }) => {
    const blocked = await blockExternalAndSeed(page, "en");
    let speakCalls = 0;

    await page.route("**/api/voice", (route) =>
      route.fulfill({
        json: {
          intent: "log",
          entries: [{ activity: "walk", day: "today", minutes: 30, note: "" }],
          activity: null,
          query: null,
          period: "today",
        },
      }),
    );
    await page.route("**/api/speak", (route) => {
      speakCalls += 1;
      return route.fulfill({
        status: 200,
        contentType: "audio/wav",
        body: SYNTHETIC_WAV,
      });
    });

    await page.goto("/");
    await page.getByRole("button", { name: "Speak", exact: true }).click();
    await expect(page.getByText("Listening…")).toBeVisible();

    // Simulate calibration -> speech -> silence
    await page.evaluate(() => { (window as unknown as Record<string, unknown>).__rms = 0.005; });
    await page.waitForTimeout(500);
    await page.evaluate(() => { (window as unknown as Record<string, unknown>).__rms = 0.16; });
    await page.waitForTimeout(500);
    await expect(page.getByText("Speech detected…")).toBeVisible();
    await page.evaluate(() => { (window as unknown as Record<string, unknown>).__rms = 0.003; });

    await expect(page.getByText("You walked for 30 minutes today. Is that correct?")).toBeVisible({ timeout: 5000 });
    await expect.poll(() => speakCalls).toBe(1);
    await expect.poll(() => page.evaluate(() => Number((window as unknown as Record<string, unknown>).__tracksStopped))).toBeGreaterThanOrEqual(1);
    await expect.poll(() => page.evaluate(() => Number((window as unknown as Record<string, unknown>).__ctxClosed))).toBeGreaterThanOrEqual(1);

    // Stop audio, then Replay -> ZERO extra /api/speak calls
    await page.getByRole("button", { name: "Stop audio" }).click();
    await page.getByRole("button", { name: "Replay" }).click();
    expect(speakCalls).toBe(1);
    expect(await page.evaluate(() => Number((window as unknown as Record<string, unknown>).__plays))).toBeGreaterThanOrEqual(2);

    // Save once; double-click must not duplicate or click through to Undo behind the dialog
    const beforeCount = await page.evaluate(() => JSON.parse(localStorage.getItem("kadam.v1")!).logs.length);
    await page.getByRole("button", { name: "Yes, save" }).dblclick();
    await expect(page.getByRole("dialog")).toBeHidden();
    const afterCount = await page.evaluate(() => JSON.parse(localStorage.getItem("kadam.v1")!).logs.length);
    expect(afterCount).toBe(beforeCount + 1);
    expect(await page.evaluate(() => Number((window as unknown as Record<string, unknown>).__pauses))).toBeGreaterThanOrEqual(1);
    expect(blocked).toEqual([]);
  });

  test("navigates to Learn, filtered Groups, progress panel, and health safety fallback", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-26T06:00:00Z"));
    const blocked = await blockExternalAndSeed(page, "en");
    let nextResponse: Record<string, unknown> = {
      intent: "find_guide",
      entries: [],
      activity: "yoga",
      query: null,
      period: "today",
    };

    await page.route("**/api/voice", (route) => route.fulfill({ json: nextResponse }));
    await page.goto("/");

    // 1. Learn navigation
    await page.getByRole("button", { name: "Speak", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Stop" }).click();
    await expect(page.getByRole("heading", { name: "Move with confidence." })).toBeVisible();

    // 2. Filtered Groups navigation
    nextResponse = { intent: "find_group", entries: [], activity: "badminton", query: null, period: "today" };
    await page.getByRole("button", { name: "Speak", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Stop" }).click();
    await expect(page.getByRole("heading", { name: "Better together." })).toBeVisible();
    await expect(page.getByRole("button", { name: "Badminton", exact: true })).toHaveAttribute("aria-pressed", "true");

    // 3. Progress panel (NO Progress tab recreated!)
    nextResponse = { intent: "progress", entries: [], activity: null, query: "active_days_this_week", period: "today" };
    await page.getByRole("button", { name: "Speak", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Stop" }).click();
    await expect(page.getByText("You have been active 3 days this week.")).toBeVisible();
    await expect(page.locator(".root-nav button")).toHaveCount(3);
    await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();

    // 4. Health safety fallback (approved text only, zero logs added)
    const beforeCount = await page.evaluate(() => JSON.parse(localStorage.getItem("kadam.v1")!).logs.length);
    nextResponse = { intent: "health", entries: [], activity: null, query: null, period: "today" };
    await page.getByRole("button", { name: "Speak", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Stop" }).click();
    await expect(page.getByText(/chest pain, dizziness or difficulty breathing/i)).toBeVisible();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("kadam.v1")!).logs.length)).toBe(beforeCount);
    expect(blocked).toEqual([]);
  });

  test("handles audio failure, mic denial, and mobile widths 320/360/390/430 across en/hi/kn", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-26T06:00:00Z"));
    const blocked = await blockExternalAndSeed(page, "en");

    await page.route("**/api/voice", (route) =>
      route.fulfill({
        json: { intent: "log", entries: [{ activity: "yoga", day: "yesterday", minutes: null }] },
      }),
    );
    await page.route("**/api/speak", (route) => route.fulfill({ status: 503 }));

    await page.goto("/");
    // Audio failure keeps visual confirmation + No discards
    await page.getByRole("button", { name: "Speak", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Stop" }).click();
    await expect(page.getByText("You did yoga yesterday. Is that correct?")).toBeVisible();
    await expect(page.getByText(/Voice confirmation unavailable/i)).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "No" }).click();

    // Mic denial provides manual navigation buttons
    await page.evaluate(() => { (window as unknown as Record<string, unknown>).__denyMic = true; });
    await page.getByRole("button", { name: "Speak", exact: true }).click();
    await expect(page.getByText(/Microphone access was blocked/i)).toBeVisible();
    await expect(page.getByRole("dialog").getByRole("button", { name: "Learn" })).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();

    // Responsive check across all requested widths and languages
    await page.evaluate(() => { (window as unknown as Record<string, unknown>).__denyMic = false; });
    for (const width of [320, 360, 390, 430]) {
      await page.setViewportSize({ width, height: 740 });
      for (const lang of ["en", "hi", "kn"]) {
        await page.locator(".language select").selectOption(lang);
        expect(await page.evaluate(() => document.documentElement.scrollWidth), `${lang}@${width}`).toBeLessThanOrEqual(width);
      }
    }
    expect(blocked).toEqual([]);
  });
});
