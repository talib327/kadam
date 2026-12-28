import { expect, test, type Page } from "@playwright/test";

const SUPA_BASE = "http://127.0.0.1:54321";
const USER_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const GROUP_ID = "11111111-1111-4111-8111-111111111111";
const MSG_ID = "22222222-2222-4222-8222-222222222222";

async function seedDiary(page: Page) {
  await page.addInitScript(() => {
    window.localStorage.setItem(
      "kadam.v1",
      JSON.stringify({
        lang: "en",
        name: "Mira",
        activities: ["walk", "yoga"],
        goals: [],
        logs: [{ activity: "walk", date: "2026-12-28", minutes: 20, at: 1000 }],
        autoWelcome: false,
      }),
    );
  });
}

test.describe("Batch 5 — Connected mode UI integration (mocked Supabase HTTP, zero credits)", () => {
  test("authenticates anonymously, syncs minimal profile only, loads Supabase groups, sends message with idempotent retry, and calls authenticated translate route", async ({ page }) => {
    let signupCalls = 0;
    let profilePayload: Record<string, unknown> | null = null;
    const sentClientMsgIds: string[] = [];
    let failFirstSend = true;
    let translateRequestBody: Record<string, unknown> | null = null;
    const storedMessages: Array<Record<string, unknown>> = [
      {
        id: MSG_ID,
        client_msg_id: "initial-client-msg",
        group_id: GROUP_ID,
        sender_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        original_text: "कल सुबह मिलते हैं।",
        source_lang: "hi",
        deleted_at: null,
        deleted_by: null,
        created_at: "2026-12-28T05:00:00.000Z",
      },
    ];

    // Mock Supabase Auth + PostgREST strictly on synthetic loopback host.
    await page.route(`${SUPA_BASE}/**`, async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const method = req.method();

      if (url.pathname === "/auth/v1/signup") {
        signupCalls += 1;
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            access_token: "synthetic-jwt",
            token_type: "bearer",
            expires_in: 3600,
            refresh_token: "synthetic-refresh",
            user: {
              id: USER_ID,
              aud: "authenticated",
              role: "authenticated",
              is_anonymous: true,
              created_at: "2026-12-28T05:00:00.000Z",
            },
          }),
        });
      }
      if (url.pathname === "/auth/v1/user") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ id: USER_ID, is_anonymous: true, aud: "authenticated", role: "authenticated" }),
        });
      }
      if (url.pathname === "/rest/v1/profiles") {
        profilePayload = JSON.parse(req.postData() || "{}");
        return route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify([profilePayload]) });
      }
      if (url.pathname === "/rest/v1/groups") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify([
            {
              id: GROUP_ID,
              owner_id: USER_ID,
              name: "Connected River Walk",
              description: "Real backend mock group",
              activity: "walk",
              locality: "Gandhi Nagar",
              preferred_lang: "en",
              is_demo: false,
              created_at: "2026-12-28T05:00:00.000Z",
            },
          ]),
        });
      }
      if (url.pathname === "/rest/v1/group_members") {
        const accept = req.headers()["accept"] || "";
        const row = { group_id: GROUP_ID, user_id: USER_ID, role: "owner", status: "active", joined_at: "2026-12-28T05:00:00.000Z" };
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(accept.includes("vnd.pgrst.object") ? row : [row]),
        });
      }
      if (url.pathname === "/rest/v1/group_join_requests") {
        const accept = req.headers()["accept"] || "";
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(accept.includes("vnd.pgrst.object") ? null : []),
        });
      }
      if (url.pathname === "/rest/v1/user_blocks") {
        return route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
      }
      if (url.pathname === "/rest/v1/group_places") {
        return route.fulfill({ status: 200, contentType: "application/json", body: "null" });
      }
      if (url.pathname === "/rest/v1/group_leaderboard_opt_ins") {
        return route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
      }
      if (url.pathname === "/rest/v1/group_message_translations") {
        return route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
      }
      if (url.pathname === "/rest/v1/rpc/get_group_member_names") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify([
            { user_id: USER_ID, display_name: "Mira", role: "owner", status: "active" },
            { user_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", display_name: "Ramesh", role: "member", status: "active" },
          ]),
        });
      }
      if (url.pathname === "/rest/v1/group_messages") {
        if (method === "GET") {
          return route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify([...storedMessages].reverse()),
          });
        }
        if (method === "POST") {
          const payload = JSON.parse(req.postData() || "{}");
          sentClientMsgIds.push(String(payload.client_msg_id));
          if (failFirstSend) {
            failFirstSend = false;
            return route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ message: "server error" }) });
          }
          const created = {
            id: "33333333-3333-4333-8333-333333333333",
            client_msg_id: payload.client_msg_id,
            group_id: GROUP_ID,
            sender_id: USER_ID,
            original_text: payload.original_text,
            source_lang: payload.source_lang,
            deleted_at: null,
            deleted_by: null,
            created_at: "2026-12-28T05:10:00.000Z",
          };
          storedMessages.push(created);
          return route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify(created) });
        }
      }
      return route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    });

    // Mock /api/community/translate to verify connected UI sends authenticated groupId+messageId+targetLang.
    await page.route("**/api/community/translate", async (route) => {
      translateRequestBody = JSON.parse(route.request().postData() || "{}");
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ translatedText: "See you tomorrow morning.", model: "mayura:v1", isPivot: false, fromCache: false }),
      });
    });

    await seedDiary(page);
    await page.goto("/");
    // Opening Today MUST NOT trigger anonymous signup (only intentional Groups entry does).
    await page.waitForTimeout(200);
    expect(signupCalls).toBe(0);

    await page.getByRole("button", { name: "Groups" }).click();
    await expect(page.locator("[data-connect-status='connected']")).toBeVisible();
    await expect(page.getByText("Connected River Walk")).toBeVisible();
    // Must NEVER display local demo group when in connected mode.
    await expect(page.getByText("Gandhi Nagar Morning Walk (Demo)")).toHaveCount(0);
    expect(signupCalls).toBe(1);

    // Minimal profile only — zero diary logs uploaded!
    expect(profilePayload).toBeTruthy();
    expect(Object.keys(profilePayload!).sort()).toEqual(["display_name", "id", "preferred_lang", "updated_at"]);

    // Open group -> lands directly on Discussion for active member
    await page.getByRole("button", { name: "Open group" }).click();
    await expect(page.getByText("कल सुबह मिलते हैं।")).toBeVisible();

    // Translate uses /api/community/translate with { groupId, messageId, targetLang }
    await page.getByRole("button", { name: "Translate" }).click();
    await expect(page.getByText("See you tomorrow morning.")).toBeVisible();
    expect(translateRequestBody).toEqual({ groupId: GROUP_ID, messageId: MSG_ID, targetLang: "en" });

    // First send fails -> shows retry, NEVER falls back to kadam.connect.v1!
    await page.getByPlaceholder("Write a message...").fill("Good morning team");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText("Message not sent. Tap Retry to try again.")).toBeVisible();
    const demoKey = await page.evaluate(() => window.localStorage.getItem("kadam.connect.v1"));
    expect(demoKey).toBeNull();

    // Retry reuses the EXACT SAME client_msg_id and succeeds!
    await page.getByRole("button", { name: "Retry" }).click();
    await expect(page.getByText("Good morning team")).toBeVisible();
    expect(sentClientMsgIds).toHaveLength(2);
    expect(sentClientMsgIds[0]).toBe(sentClientMsgIds[1]);
  });

  test("shows Sign-in required on auth failure with zero fallback to demo groups", async ({ page }) => {
    await page.route(`${SUPA_BASE}/auth/v1/signup`, (route) =>
      route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({ error: "anonymous_provider_disabled", msg: "disabled" }),
      }),
    );

    await seedDiary(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Groups" }).click();

    await expect(page.locator("[data-connect-status='auth_required']")).toBeVisible();
    await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
    await expect(page.getByText("Gandhi Nagar Morning Walk (Demo)")).toHaveCount(0);
  });
});
