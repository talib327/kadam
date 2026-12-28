import { expect, test, type Page } from "@playwright/test";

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
          activities: ["walk", "yoga"],
          goals: [],
          logs: [],
        }),
      );
    }
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) },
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

async function speak(page: Page) {
  await page.getByRole("button", { name: "Speak", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Stop" }).click();
}

test.describe("Phase 6B — Voice-Controlled Exercise Companion (zero credits)", () => {
  test.use({ timezoneId: "Asia/Kolkata" });

  test("discovers, selects by position, confirms start, controls playback safely, and adds zero demo logs", async ({ page }) => {
    const blocked = await isolateAndSeed(page, "en");
    let nextVoice: Record<string, unknown> = { intent: "navigate", target: "exercise" };
    await page.route("**/api/voice", (route) => route.fulfill({ json: nextVoice }));
    await page.route("**/api/speak", (route) => route.fulfill({ status: 503 }));

    await page.goto("/");

    // 1. Open Exercise Companion
    await speak(page);
    await expect(page.getByRole("heading", { name: "Learn", exact: true })).toBeVisible();

    // 2. Discover yoga category (never auto-starts!)
    nextVoice = { intent: "exercise_discover", category: "beginner_yoga" };
    await speak(page);
    await expect(page.getByRole("heading", { name: "Beginner yoga introduction (demo)" })).toBeVisible();

    // 3. Select first displayed exercise -> shows 30s confirmation
    nextVoice = { intent: "exercise_select", position: 1 };
    await speak(page);
    await expect(page.locator("[data-exercise-confirm]")).toBeVisible();

    // 4. Spoken Cancel clears confirmation WITHOUT navigating away
    nextVoice = { intent: "cancel" };
    await speak(page);
    await expect(page.locator("[data-exercise-confirm]")).toBeHidden();
    await expect(page.getByRole("heading", { name: "Learn", exact: true })).toBeVisible();

    // 5. Re-select and confirm with spoken Yes -> opens ExercisePlayer (single mic remains mounted!)
    nextVoice = { intent: "exercise_select", position: 1 };
    await speak(page);
    await expect(page.locator("[data-exercise-confirm]")).toBeVisible();
    nextVoice = { intent: "exercise_confirm", decision: "yes" };
    await speak(page);
    await expect(page.getByRole("heading", { name: "Beginner yoga introduction (demo)" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Speak", exact: true })).toBeVisible();

    // 6. Start, Slower twice (must stay ON!), Pause twice (must stay PAUSED!), Resume twice
    nextVoice = { intent: "exercise_control", action: "start" };
    await speak(page);
    nextVoice = { intent: "exercise_control", action: "slower" };
    await speak(page);
    await expect(page.getByRole("main").getByText("Slow voice mode is on")).toBeVisible();
    await page.waitForTimeout(500);
    await speak(page);
    await expect(page.getByRole("main").getByText("Slow voice mode is on")).toBeVisible();

    nextVoice = { intent: "exercise_control", action: "pause" };
    await speak(page);
    await expect(page.getByText("Session paused")).toBeVisible();
    await speak(page);
    await expect(page.getByText("Session paused")).toBeVisible();

    nextVoice = { intent: "exercise_control", action: "resume" };
    await speak(page);
    await expect(page.getByText("Session paused")).toBeHidden();

    // 7. Next step and Previous boundary
    nextVoice = { intent: "exercise_control", action: "next" };
    await speak(page);
    await expect(page.getByText("Step 2 of 3")).toBeVisible();
    await page.waitForTimeout(500);
    nextVoice = { intent: "exercise_control", action: "previous" };
    await speak(page);
    await expect(page.getByText("Step 1 of 3")).toBeVisible();

    // 8. Check floating mic does not overlap Stop button at 320px/360px/390px/430px
    for (const width of [320, 360, 390, 430]) {
      await page.setViewportSize({ width, height: 740 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `overflow@${width}`).toBeLessThanOrEqual(width);
      const stopBox = await page.getByRole("button", { name: "Stop", exact: true }).boundingBox();
      const micBox = await page.getByRole("button", { name: "Speak", exact: true }).boundingBox();
      if (stopBox && micBox) {
        const overlaps =
          stopBox.x < micBox.x + micBox.width &&
          stopBox.x + stopBox.width > micBox.x &&
          stopBox.y < micBox.y + micBox.height &&
          stopBox.y + stopBox.height > micBox.y;
        expect(overlaps, `mic overlaps Stop @${width}`).toBe(false);
      }
    }

    // 9. Immediate spoken Stop exits cleanly without logging demo credit
    nextVoice = { intent: "exercise_control", action: "stop" };
    await speak(page);
    await expect(page.getByText("You stopped the session")).toBeVisible();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("kadam.v1")!).logs.length)).toBe(0);
    expect(blocked).toEqual([]);
  });

  test("rejects unknown exercise and shows multi-match list cleanly", async ({ page }) => {
    const blocked = await isolateAndSeed(page, "en");
    let nextVoice: Record<string, unknown> = { intent: "exercise_discover", query: "handstand" };
    await page.route("**/api/voice", (route) => route.fulfill({ json: nextVoice }));
    await page.route("**/api/speak", (route) => route.fulfill({ status: 503 }));

    await page.goto("/");
    await page.getByRole("button", { name: "Learn", exact: true }).click();

    await speak(page);
    await expect(page.getByRole("main").getByText(/could not find that exercise/i)).toBeVisible();

    nextVoice = { intent: "exercise_discover", activity: "yoga" };
    await speak(page);
    await expect(page.locator("[data-exercise-matches]")).toBeVisible();
    expect(blocked).toEqual([]);
  });

  test("cancels pending recognition cleanly when manual Stop is pressed", async ({ page }) => {
    const blocked = await isolateAndSeed(page, "en");
    let releaseVoice!: () => void;
    await page.route("**/api/voice", async (route) => {
      await new Promise<void>((resolve) => { releaseVoice = resolve; });
      await route.fulfill({ json: { intent: "exercise_control", action: "next" } }).catch(() => {});
    });

    await page.goto("/");
    await page.getByRole("button", { name: "Learn", exact: true }).click();
    await page.locator('[data-section="demo-catalog"] .exercise-start-btn').first().click();

    // Start listening and stop recording -> /api/voice is now pending
    await page.getByRole("button", { name: "Speak", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Stop" }).click();
    await expect(page.getByText(/Understanding your request/i)).toBeVisible();

    // Press manual Stop on ExercisePlayer (force-click escapes backdrop if needed) -> closes cleanly
    await page.evaluate(() => {
      (document.querySelector(".stop-btn") as HTMLButtonElement | null)?.click();
    });
    await expect(page.getByText("You stopped the session")).toBeVisible();
    releaseVoice?.();
    expect(blocked).toEqual([]);
  });
});
