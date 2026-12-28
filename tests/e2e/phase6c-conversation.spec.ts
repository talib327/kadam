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

test.describe("Phase 6C — Multi-turn Conversational Kadam Saathi (zero credits)", () => {
  test.use({ timezoneId: "Asia/Kolkata" });

  test("completes all 4 multi-turn journeys: Exercise, Groups, Activity duration, Plant + Back", async ({ page }) => {
    const blocked = await isolateAndSeed(page, "en");
    await page.clock.setFixedTime(new Date("2026-12-27T06:00:00Z"));
    let nextVoice: Record<string, unknown> = { intent: "navigate", target: "exercise" };
    await page.route("**/api/voice", (route) => route.fulfill({ json: nextVoice }));
    await page.route("**/api/speak", (route) => route.fulfill({ status: 503 }));

    await page.goto("/");

    // Journey 1: Exercise multi-turn + End conversation visible
    await speak(page);
    await expect(page.getByRole("heading", { name: "Learn", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "End conversation" })).toBeVisible();

    nextVoice = { intent: "exercise_discover", category: "beginner_yoga" };
    await speak(page);
    nextVoice = { intent: "exercise_select", position: 1 };
    await speak(page);
    await expect(page.locator("[data-exercise-confirm]")).toBeVisible();
    nextVoice = { intent: "exercise_confirm", decision: "yes" };
    await speak(page);
    await expect(page.getByRole("heading", { name: "Beginner yoga introduction (demo)" })).toBeVisible();

    // Journey 2: Groups multi-turn
    nextVoice = { intent: "find_group", activity: null };
    await speak(page);
    await expect(page.getByRole("heading", { name: "Better together." })).toBeVisible();
    await expect(page.getByRole("button", { name: "End conversation" })).toBeVisible();
    nextVoice = { intent: "find_group", activity: "walk" };
    await speak(page);
    await expect(page.getByRole("button", { name: "Walking", exact: true })).toHaveAttribute("aria-pressed", "true");

    // Journey 3: Activity logging with missing duration clarification
    nextVoice = { intent: "log", entries: [{ activity: "walk", day: "today", minutes: null }] };
    await speak(page);
    await expect(page.getByText(/For how many minutes\?/i)).toBeVisible();
    nextVoice = { intent: "provide_duration", minutes: 20 };
    await speak(page);
    await expect(page.getByText("You walked for 20 minutes today. Is that correct?")).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Yes, save" }).click();
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("kadam.v1")!).logs.length)).toBe(1);

    // Journey 4: Plant + Back
    nextVoice = { intent: "navigate", target: "plant" };
    await speak(page);
    await expect(page.getByRole("heading", { level: 1, name: "My plant", exact: true })).toBeVisible();
    nextVoice = { intent: "back" };
    await speak(page);
    await expect(page.getByRole("heading", { name: "Hello, Asha" })).toBeVisible();

    expect(blocked).toEqual([]);
  });

  test("rejects delayed Yes when confirmation was replaced by a different exercise", async ({ page }) => {
    const blocked = await isolateAndSeed(page, "en");
    let releaseDelayedYes!: () => void;
    let mode: "selectA" | "delayYes" = "selectA";

    await page.route("**/api/voice", async (route) => {
      if (mode === "selectA") {
        await route.fulfill({ json: { intent: "exercise_select", position: 1 } });
      } else {
        await new Promise<void>((resolve) => { releaseDelayedYes = resolve; });
        await route.fulfill({ json: { intent: "exercise_confirm", decision: "yes" } }).catch(() => {});
      }
    });
    await page.route("**/api/speak", (route) => route.fulfill({ status: 503 }));

    await page.goto("/");
    await page.getByRole("button", { name: "Learn", exact: true }).click();

    // Select Exercise #1 -> pending confirmation for Exercise #1
    await speak(page);
    await expect(page.locator("[data-exercise-confirm]")).toBeVisible();

    // Begin speaking (captures snapshot for Exercise #1) and pause /api/voice
    mode = "delayYes";
    await speak(page);
    await expect(page.getByText(/Understanding your request/i)).toBeVisible();

    // Replace confirmation by manually filtering/clearing (invalidating Exercise #1 snapshot)
    await page.evaluate(() => {
      (document.querySelector("[data-exercise-confirm] button.secondary, [data-exercise-confirm] button:last-child") as HTMLButtonElement | null)?.click();
    });

    // Release delayed Yes -> MUST NOT open Exercise #1 or any exercise!
    releaseDelayedYes();
    await page.waitForTimeout(300);
    await expect(page.getByRole("heading", { name: "Learn", exact: true })).toBeVisible();
    expect(blocked).toEqual([]);
  });

  test("End conversation clears active state and keeps zero overflow across 320–430px", async ({ page }) => {
    const blocked = await isolateAndSeed(page, "en");
    await page.route("**/api/voice", (route) => route.fulfill({ json: { intent: "navigate", target: "exercise" } }));
    await page.route("**/api/speak", (route) => route.fulfill({ status: 503 }));

    await page.goto("/");
    await speak(page);
    await expect(page.getByRole("button", { name: "End conversation" })).toBeVisible();

    for (const width of [320, 360, 390, 430]) {
      await page.setViewportSize({ width, height: 740 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `overflow@${width}`).toBeLessThanOrEqual(width);
    }

    await page.getByRole("button", { name: "End conversation" }).click();
    await expect(page.getByRole("button", { name: "End conversation" })).toBeHidden();
    await expect(page.getByText("Conversation ended.")).toBeVisible();
    expect(blocked).toEqual([]);
  });
});
